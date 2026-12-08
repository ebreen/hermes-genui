"""Details ("info"): the blocks an item, a block or a chart point opens behind its ⓘ. This is the Python check for them;
the web reader (web/src/core/info/) is lenient where this one is strict, and the two keep the same type lists.

    info_items(block)  → the objects inside a block that carry `info` (its items), each with its path inside the block
    info_lists(block)  → every list of details in one block, each with its path inside the block
    check_info(block, path, check_child) → problems as "<path>: <why>" strings
    count_info(block)  → how many lists of details one block holds (for the per-board cap)

`check_child(child, path)` checks one block inside details; core/check.py passes it in (it holds the other half of
the walk), which is why this file never imports core/check.py.
"""

import math
import re
from collections.abc import Callable
from decimal import Decimal

from ..blocks.chart import chart_kind
from ..blocks.table import info_is_a_column, is_structured

# The block types that may sit inside details (the same list as web/src/core/info/types.ts). `include` is not one: a
# board's includes are filled in later, and details can't hold them.
INFO_TYPES = frozenset({
    "images", "image", "text", "heading", "table", "chart", "kpis", "stat", "list", "link", "button", "actions",
    "badge", "callout", "source", "divider", "row", "section", "calendar_add", "person", "quote", "weather",
})
# The block types that never carry details of their own (an item inside one still can).
NO_OWN_INFO = frozenset({"row", "section", "grid", "columns", "tabs", "heading", "text", "divider", "badge", "include"})

MAX_INFO_BLOCKS = 6       # blocks in one list of details
MAX_INFO_PER_BLOCK = 12   # items of one block that carry details
MAX_INFO_PER_BOARD = 24   # lists of details on a board: block-level, item-level and each point_info label
MAX_POINT_INFO = 12       # x labels of one chart that carry details: every tile of a 12-sector treemap
INFO_TITLE_MAX = 60
SCATTER_POINTS = 200      # points of a scatter series the drawing reads (web/src/blocks/chart/read.ts)
MAX_BOX_GROUPS = 8        # groups a box plot draws (web/src/blocks/chart/chartData.ts maxSeries)
MAX_PIE_SLICES = 8        # slices a pie draws before the smallest merge into "Other" (chartData.ts MAX_SLICES)
BUBBLE_LABEL_MAX = 40     # a bubble's label as drawn (web/src/blocks/chart/read.ts readNames)
POINT_LABEL_MAX = 40      # a scatter or waterfall point label as drawn (read.ts readScatterPoint, readWaterfallPoint)
# The text the web's Number() reads as a number: a decimal (with an exponent), or a 0x / 0o / 0b whole number.
JS_DECIMAL = re.compile(r"[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?")  # ASCII digits only, as JS
JS_RADIX = re.compile(r"0[xX][0-9a-fA-F]+|0[oO][0-7]+|0[bB][01]+")

# The block types that have items, the only ones walked for items' details (the web reads readItemInfo in these). Any
# other block keeps a field named "info" as its own data (a widget's data, a simulation's values, a chart series).
ITEM_TYPES = frozenset({"timeline", "list", "table", "upnext", "calendar", "tiles", "cards", "tasks", "checklist",
                        "kpis", "images"})
# A block's own keys that hold no items: its own details, and the blocks a container or tabs hold (each of those is
# walked as a block of its own, core/check.py child_lists).
_NOT_ITEMS = frozenset({"info", "point_info", "children", "tabs"})


def info_items(block: dict) -> list[tuple[str, dict]]:
    """Each object inside a block of a type that has items (ITEM_TYPES) that carries `info` (an item: a stop, a row,
    a card, an event, a task...), with its path inside the block. Found under any key, at any depth, so every item
    list the web reader accepts (calendar `items`, a timeline group's `stops`, a checklist's `sections`/`tasks`,
    cards' `cards`...) is checked alike. The walk does not go into the details it finds (they are checked as details),
    nor into the block's own details or the blocks a container holds. Only a structured table's rows ({cells,
    sources}) take info, not a plain table's, and not when one of its columns is named "info" (a row's `info` is then
    that column's cell). Any other block type has no items: a widget's {"data": {"info": "Open late"}} is its data.

    timeline with groups [{"stops": [a, b]}] (b has info)  → [("groups.0.stops.1", b)]
    calendar {"items": [{"title": "Run", "info": [c]}]}     → [("items.0", {...})]
    table with plain (string) rows                          → []   (only structured rows, {cells, sources}, take info)
    """
    kind = block.get("type")
    if kind not in ITEM_TYPES or (kind == "table" and (not is_structured(block) or info_is_a_column(block))):
        return []
    found: list[tuple[str, dict]] = []
    stack: list[tuple[str, object]] = [(key, value) for key, value in reversed(block.items())
                                       if key not in _NOT_ITEMS]
    while stack:
        where, here = stack.pop()
        if isinstance(here, dict):
            if "info" in here:
                found.append((where, here))
            stack += [(f"{where}.{key}", value) for key, value in reversed(here.items()) if key != "info"]
        elif isinstance(here, list):
            stack += [(f"{where}.{i}", value) for i, value in reversed(list(enumerate(here)))]
    return found


def info_lists(block: dict) -> list[tuple[str, list]]:
    """Every list of details in one block (not the blocks inside them), each with its path inside the block: the
    block's own, each item's, and each of a chart's point_info labels.

    {"type": "list", "info": [a], "items": [{"title": "x", "info": [b]}]} → [("info", [a]), ("items.0.info", [b])]
    {"type": "chart", "point_info": {"Q1": [c]}}                           → [("point_info.Q1", [c])]
    """
    found = [("info", block["info"])] if isinstance(block.get("info"), list) else []
    found += [(f"{where}.info", item["info"]) for where, item in info_items(block)
              if isinstance(item.get("info"), list)]
    point_info = block.get("point_info") if block.get("type") == "chart" else None
    if isinstance(point_info, dict):
        found += [(f"point_info.{label}", blocks) for label, blocks in point_info.items() if isinstance(blocks, list)]
    return found


def count_info(block: dict) -> int:
    """How many lists of details one block holds (block-level, item-level and each point_info label); the board's
    cap is on the sum of these over all its blocks.

    {"type": "chart", "info": [a], "point_info": {"Q1": [b], "Q2": [c]}} → 3
    """
    return len(info_lists(block))


def check_info(block: dict, path: str, check_child: Callable[[object, str], list[str]]) -> list[str]:
    """The problems in the details of one block: its own `info`, each item's `info` and a chart's `point_info`. Each
    list is 1-6 blocks, each checked by `check_child` (which also refuses types that can't go in details); `info`
    inside details is refused whole; a block of a type in NO_OWN_INFO takes none of its own; a block takes details on
    at most 12 items, and info_title is at most 60 characters.

    {"type": "heading", "text": "Hi", "info": [a]} at "0"
      → ["0.info: a heading block has no details of its own; put info on an item or a block inside it"]
    a table with 13 structured rows that have info at "0" → ["0: too many items with details (max 12 per block)"]
    point_info {"Zz": [a]} on a chart with x ["Q1"] at "0" → ['0.point_info.Zz: no x label "Zz" in this chart']
    """
    problems: list[str] = []
    kind = block.get("type")
    if block.get("info") is not None:
        if kind in NO_OWN_INFO:
            problems.append(f"{path}.info: a {kind} block has no details of its own; put info on an item or a block "
                            "inside it")
        else:
            problems += _check_details(block, path, check_child)
    items = [(where, item) for where, item in info_items(block) if item.get("info") is not None]
    if len(items) > MAX_INFO_PER_BLOCK:
        problems.append(f"{path}: too many items with details (max {MAX_INFO_PER_BLOCK} per block)")
    else:
        for where, item in items:
            problems += _check_details(item, f"{path}.{where}", check_child)
    if kind == "chart" and block.get("point_info") is not None:
        problems += _check_point_info(block, path, check_child)
    return problems


def _check_details(owner: dict, path: str, check_child: Callable[[object, str], list[str]]) -> list[str]:
    """One item's (or block's) `info` and `info_title`; `path` is the owner's.

    {"title": "Falls", "info": [], "info_title": "x" * 61} at "0.items.2"
      → ["0.items.2.info: details are 1-6 blocks", "0.items.2.info_title: up to 60 characters"]
    """
    problems = _check_list(owner["info"], f"{path}.info", check_child)
    title = owner.get("info_title")
    if isinstance(title, str) and len(title.strip()) > INFO_TITLE_MAX:
        problems.append(f"{path}.info_title: up to {INFO_TITLE_MAX} characters")
    return problems


def _check_list(blocks: object, path: str, check_child: Callable[[object, str], list[str]]) -> list[str]:
    """One list of details (`path` names it): 1-6 blocks, none with details of its own (at any depth)."""
    if not isinstance(blocks, list) or not 1 <= len(blocks) <= MAX_INFO_BLOCKS:
        return [f"{path}: details are 1-{MAX_INFO_BLOCKS} blocks"]
    problems: list[str] = []
    for j, child in enumerate(blocks):
        if _carries_info(child):
            problems.append(f"{path}.{j}: details can't hold their own details")
        problems += check_child(child, f"{path}.{j}")
    return problems


def _check_point_info(block: dict, path: str, check_child: Callable[[object, str], list[str]]) -> list[str]:
    """A chart's point_info: {"<x label>": [blocks]} for at most 12 of the chart's own x labels (compared as text).

    x ["Q1", "Q2"], point_info {"Q3": [a]} at "0" → ['0.point_info.Q3: no x label "Q3" in this chart']
    """
    point_info = block["point_info"]
    if not isinstance(point_info, dict):
        return [f"{path}.point_info: write an object of x label → list of blocks"]
    if len(point_info) > MAX_POINT_INFO:
        return [f"{path}.point_info: details for at most {MAX_POINT_INFO} points"]
    labels = {_js_text(x) for x in _x_labels(block)}
    problems: list[str] = []
    for label, blocks in point_info.items():
        if label not in labels:
            problems.append(f'{path}.point_info.{label}: no x label "{label}" in this chart')
        else:
            problems += _check_list(blocks, f"{path}.point_info.{label}", check_child)
    return problems


def _x_labels(chart: dict) -> list:
    """The names the drawing gives a chart's points, which point_info is keyed by (web/src/blocks/chart/read.ts):
    `x` for most kinds; for a kind drawn from points, the same names the drawing uses.

    {"x": ["Q1", "Q2"]}                                                      → ["Q1", "Q2"]
    scatter: the labelled points of the first series that have a number along the bottom (x is not read)
      {"kind": "scatter", "series": [{"points": [{"x": 1, "y": 2, "label": "Peak"}, {"x": 3, "y": 4}]}]} → ["Peak"]
    waterfall: each point's label, else "Step N" (or "Total N" for a total) by its place
      {"kind": "waterfall", "points": [{"label": "Start", "value": 5}, {"value": -2}]} → ["Start", "Step 2"]
    (a scatter's or a waterfall's label is kept to 40 UTF-16 units, as drawn: _point_label)
    range without x: each point's label (or x), else "Point N";  box: x, else the series' name, else "Group N"
    bubble: each bubble's label, else its x when the x labels are words, else "Point N"
      {"kind": "bubble", "x": [1, 5], "labels": ["Alpha"]} → ["Alpha", "Point 2"]
    pie, donut: the slices drawn (_pie_names): past 8, the 7 biggest and "Other"
    gauge: none (it has no points to tap)
    """
    kind = chart_kind(chart.get("kind"))
    if kind == "gauge":
        return []
    if kind in ("pie", "donut"):
        return _pie_names(chart)
    if kind == "scatter":
        return [label for p in _points(chart)[:SCATTER_POINTS] if isinstance(p, dict) and _is_number(p.get("x"))
                and (label := _point_label(p.get("label")))]
    if kind == "waterfall":
        points = [p for p in _points(chart) if isinstance(p, dict)]
        return [_point_label(p.get("label")) or (f"Total {i}" if p.get("total") is True else f"Step {i}")
                for i, p in enumerate(points, start=1)]
    if kind == "box":
        return _box_labels(chart)
    if kind == "bubble":
        return _bubble_names(chart)
    if isinstance(chart.get("x"), list) and chart["x"]:
        return chart["x"]
    if kind != "range":
        return []
    names = [(p.get("label") if p.get("label") is not None else p.get("x")) if isinstance(p, dict) else None
             for p in _points(chart)]
    return [f"Point {i}" if name is None else name for i, name in enumerate(names, start=1)]


def _pie_names(chart: dict) -> list:
    """A pie's slice names, as the drawing gives them (web/src/blocks/chart/chartData.ts pieSlices, on the first series
    holding a `data` list): only an x label whose value is a positive number has a slice, and past 8 slices the 7
    biggest stay, in their order (equal ones in the order written), and the rest become one "Other" at the end.

    {"x": ["Rent", "Food", "Fun"], "series": [{"data": [30, 12, 0]}]} → ["Rent", "Food"]
    10 slices of 10, 9, 8 … 1 → the x labels of 10 … 4, then "Other"
    """
    x = chart.get("x") if isinstance(chart.get("x"), list) else []
    series = chart.get("series") if isinstance(chart.get("series"), list) else []
    data = next((s["data"] for s in series if isinstance(s, dict) and isinstance(s.get("data"), list)), [])
    slices = [(x[i], v) for i, v in enumerate(data) if _is_number(v) and v > 0 and i < len(x)]
    if len(slices) <= MAX_PIE_SLICES:
        return [label for label, _ in slices]
    kept = set(sorted(range(len(slices)), key=lambda k: -slices[k][1])[:MAX_PIE_SLICES - 1])
    return [label for k, (label, _) in enumerate(slices) if k in kept] + ["Other"]


def _points(chart: dict) -> list:
    """The points a chart drawn from points is read from: its first series' `points`, else the chart's own."""
    series = chart.get("series")
    first = series[0] if isinstance(series, list) and series and isinstance(series[0], dict) else {}
    points = first.get("points") if isinstance(first.get("points"), list) else chart.get("points")
    return points if isinstance(points, list) else []


def _box_labels(chart: dict) -> list:
    """A box plot's group names, as the drawing gives them: the x label of the group's series, else the series' name,
    else "Group N" (N counts the groups drawn: series holding at least one number, up to 8).

    {"series": [{"name": "North", "data": [1, 2]}, {"data": []}, {"data": [3]}]} → ["North", "Group 2"]
    """
    x = chart.get("x") if isinstance(chart.get("x"), list) else []
    series = chart.get("series") if isinstance(chart.get("series"), list) else []
    groups = [s for s in series if isinstance(s, dict) and isinstance(s.get("data"), list)]
    named = [(x[k] if k < len(x) else None, s.get("name") if isinstance(s.get("name"), str) else None)
             for k, s in enumerate(groups) if any(_is_number(v) for v in s["data"])][:MAX_BOX_GROUPS]
    return [label if label is not None else name if name is not None else f"Group {k}"
            for k, (label, name) in enumerate(named, start=1)]


def _bubble_names(chart: dict) -> list[str]:
    """A bubble chart's names, as the drawing gives them (web/src/blocks/chart/chartData.ts bubbleNames): the bubble's
    label (cut at 40 characters with "…", as drawn), else its x when the x labels are not all numbers (numbers place a
    bubble, they don't name it), else "Point N". The label's length and its cut count UTF-16 units, as JS does, and a
    cut inside an emoji drops its lone half, as the drawing's does (_js_slice).

    {"x": [1, 5], "labels": ["Alpha", "Beta"]} → ["Alpha", "Beta"];  {"x": ["Acme", "Beta"], "labels": [None, "B"]}
      → ["Acme", "B"];  {"x": [1, 5]} → ["Point 1", "Point 2"]
    """
    x = [_js_text(v) for v in chart["x"]] if isinstance(chart.get("x"), list) else []
    labels = chart.get("labels") if isinstance(chart.get("labels"), list) else []
    words = not all(_numeric_text(v) for v in x)
    names = []
    for i, value in enumerate(x):
        label = _label(labels[i]) if i < len(labels) else None
        if label and _js_length(label) > BUBBLE_LABEL_MAX:
            label = _js_slice(label, BUBBLE_LABEL_MAX - 1).rstrip() + "…"
        names.append(label or (value if words and value else f"Point {i + 1}"))
    return names


def _js_length(text: str) -> int:
    """Text's length as JS counts it, in UTF-16 units: "abc" → 3;  "😀" → 2"""
    return len(text.encode("utf-16-le", "surrogatepass")) // 2


def _js_slice(text: str, units: int) -> str:
    """The first `units` UTF-16 units of text, as JS's slice keeps them, but a cut inside an emoji drops its lone high
    half, as the web's sliceWhole does (a lone half can't be stored as UTF-8):
    ("abc", 2) → "ab";  ("😀😀", 3) → "😀";  ("😀😀", 4) → "😀😀"
    """
    cut = text.encode("utf-16-le", "surrogatepass")[:2 * units]
    if len(cut) >= 2 and 0xD800 <= int.from_bytes(cut[-2:], "little") <= 0xDBFF:
        cut = cut[:-2]
    return cut.decode("utf-16-le", "surrogatepass")


def _js_text(value: object) -> str:
    """A value as text the way the web's String() writes it, so a key matches the label the drawing shows:
    1.0 → "1";  2.5 → "2.5";  True → "true";  None → "null";  "Q1" → "Q1";  1e21 → "1e+21";  1e-7 → "1e-7"
    """
    if isinstance(value, bool):
        return "true" if value else "false"
    if value is None:
        return "null"
    if isinstance(value, int | float):
        return _js_number(value)
    return str(value)


def _js_number(value: int | float) -> str:
    """A number as JS writes it (Number::toString): first made a double, as JSON.parse reads it (an integer past
    2^53 becomes the nearest one, past the largest Infinity), then written in its shortest digits (Python's repr has
    the same ones): plain from 1e-7 up to 1e21, else with an exponent ("d.ddde+N", "de-N").
    9007199254740993 → "9007199254740992";  1e20 → "100000000000000000000";  1.5e-7 → "1.5e-7";  -0.0 → "0"
    """
    try:
        x = float(value)
    except OverflowError:
        x = math.inf if value > 0 else -math.inf
    if math.isnan(x):
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    _, digits, exponent = Decimal(repr(abs(x))).normalize().as_tuple()
    d = "".join(map(str, digits))
    k, n = len(d), len(d) + int(exponent)  # the value is 0.d × 10^n
    if k <= n <= 21:
        return sign + d + "0" * (n - k)
    if 0 < n <= 21:
        return f"{sign}{d[:n]}.{d[n:]}"
    if -6 < n <= 0:
        return f"{sign}0.{'0' * -n}{d}"
    e = f"e{'+' if n > 0 else '-'}{abs(n - 1)}"
    return f"{sign}{d}{e}" if k == 1 else f"{sign}{d[0]}.{d[1:]}{e}"


def _numeric_text(text: str) -> bool:
    """Whether text reads as a finite number to the web's Number() (chartData.ts isNumeric):
    "12" → yes;  " 1e3 " → yes;  "0x1F" → yes;  "" → no;  "Q1" → no;  "1e999" → no (Infinity)"""
    text = text.strip()
    if JS_RADIX.fullmatch(text):
        return True
    return bool(JS_DECIMAL.fullmatch(text)) and math.isfinite(float(text))


def _label(value: object) -> str | None:
    """A point's written label as the web reads it: trimmed text, or None when absent or blank."""
    return (value.strip() or None) if isinstance(value, str) else None


def _point_label(value: object) -> str | None:
    """A scatter's or a waterfall's point label as the web reads it (read.ts str(label, 40)): trimmed, then kept to
    its first 40 UTF-16 units with no "…" (_js_slice), or None when absent or blank.
    "x" * 41 → "x" * 40;  " Peak " → "Peak";  " " → None
    """
    label = _label(value)
    return _js_slice(label, POINT_LABEL_MAX) if label else None


def _is_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def _carries_info(node: object) -> bool:
    """Whether a block, or a block a container holds at any depth, has details: its own `info` or `point_info`, or an
    item with `info` (info_items, so a table cell under a column named "info" is a cell). Only a container's children
    are walked, with a list, not recursion, so a deeply nested block gives an answer, not a crash.

    {"type": "section", "children": [{"type": "list", "items": [{"title": "a", "info": [b]}]}]} → True
    {"type": "table", "columns": [{"id": "info"}], "rows": [{"info": "Open late"}]}             → False
    """
    stack = [node]
    while stack:
        here = stack.pop()
        if isinstance(here, dict):
            if "info" in here or "point_info" in here or info_items(here):
                return True
            stack += here["children"] if isinstance(here.get("children"), list) else []
    return False
