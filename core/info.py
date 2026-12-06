"""Details ("info"): the blocks an item, a block or a chart point opens behind its ⓘ. This is the Python check for them;
the web reader (web/src/core/info/) is lenient where this one is strict, and the two keep the same type lists.

    info_items(block)  → the objects inside a block that carry `info` (its items), each with its path inside the block
    info_lists(block)  → every list of details in one block, each with its path inside the block
    check_info(block, path, check_child) → problems as "<path>: <why>" strings
    count_info(block)  → how many lists of details one block holds (for the per-board cap)

`check_child(child, path)` checks one block inside details; core/check.py passes it in (it holds the other half of
the walk), which is why this file never imports core/check.py.
"""

from collections.abc import Callable

from ..blocks.table import is_structured

# The block types that may sit inside details (the same list as web/src/core/info/types.ts). `include` is not one: a
# board's includes are filled in later, and details can't hold them.
INFO_TYPES = frozenset({
    "images", "image", "text", "heading", "table", "chart", "kpis", "stat", "list", "link", "button", "actions",
    "badge", "callout", "source", "divider", "row", "section", "calendar_add", "person", "quote",
})
# The block types that never carry details of their own (an item inside one still can).
NO_OWN_INFO = frozenset({"row", "section", "grid", "columns", "tabs", "heading", "text", "divider", "badge", "include"})

MAX_INFO_BLOCKS = 6       # blocks in one list of details
MAX_INFO_PER_BLOCK = 12   # items of one block that carry details
MAX_INFO_PER_BOARD = 24   # lists of details on a board: block-level, item-level and each point_info label
MAX_POINT_INFO = 6        # x labels of one chart that carry details
INFO_TITLE_MAX = 60

# A block's own keys that hold no items: its own details, and the blocks a container or tabs hold (each of those is
# walked as a block of its own, core/check.py child_lists).
_NOT_ITEMS = frozenset({"info", "point_info", "children", "tabs"})


def info_items(block: dict) -> list[tuple[str, dict]]:
    """Each object inside a block that carries `info` (an item: a stop, a row, a card, an event, a task...), with its
    path inside the block. Found under any key, at any depth, so every item list the web reader accepts (calendar
    `items`, a timeline group's `stops`, a checklist's `sections`/`tasks`, cards' `cards`...) is checked alike. The
    walk does not go into the details it finds (they are checked as details), nor into the block's own details or the
    blocks a container holds. Only a structured table's rows ({cells, sources}) take info, not a plain table's, and
    not when one of its columns is named "info" (a row's `info` is then that column's cell).

    timeline with groups [{"stops": [a, b]}] (b has info)  → [("groups.0.stops.1", b)]
    calendar {"items": [{"title": "Run", "info": [c]}]}     → [("items.0", {...})]
    table with plain (string) rows                          → []   (only structured rows, {cells, sources}, take info)
    """
    if block.get("type") == "table" and (not is_structured(block) or _info_is_a_column(block)):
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


def _info_is_a_column(table: dict) -> bool:
    """Whether a structured table names one of its columns "info".

    {"columns": [{"id": "shop", "label": "Shop"}, {"id": "info", "label": "Info"}], ...} → True
    """
    columns = table.get("columns")
    return isinstance(columns, list) and any(isinstance(c, dict) and c.get("id") == "info" for c in columns)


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
    """A chart's point_info: {"<x label>": [blocks]} for at most 6 of the chart's own x labels (compared as text).

    x ["Q1", "Q2"], point_info {"Q3": [a]} at "0" → ['0.point_info.Q3: no x label "Q3" in this chart']
    """
    point_info = block["point_info"]
    if not isinstance(point_info, dict):
        return [f"{path}.point_info: write an object of x label → list of blocks"]
    if len(point_info) > MAX_POINT_INFO:
        return [f"{path}.point_info: details for at most {MAX_POINT_INFO} points"]
    labels = {str(x) for x in _x_labels(block)}
    problems: list[str] = []
    for label, blocks in point_info.items():
        if label not in labels:
            problems.append(f'{path}.point_info.{label}: no x label "{label}" in this chart')
        else:
            problems += _check_list(blocks, f"{path}.point_info.{label}", check_child)
    return problems


def _x_labels(chart: dict) -> list:
    """The labels along a chart's x axis: `x`, or for a chart written as points (a waterfall, a range) their labels.

    {"x": ["Q1", "Q2"]} → ["Q1", "Q2"];  {"points": [{"label": "Start", "value": 5}]} → ["Start"]
    """
    if isinstance(chart.get("x"), list):
        return chart["x"]
    series = chart.get("series")
    first = series[0] if isinstance(series, list) and series and isinstance(series[0], dict) else {}
    points = first.get("points") if isinstance(first.get("points"), list) else chart.get("points")
    if not isinstance(points, list):
        return []
    return [p.get("label", p.get("x")) for p in points if isinstance(p, dict)]


def _carries_info(node: object) -> bool:
    """Whether a block holds `info` or `point_info` at any depth. Walked with a list, not recursion, so a deeply nested
    block gives an answer, not a crash.

    {"type": "section", "children": [{"type": "list", "items": [{"title": "a", "info": [b]}]}]} → True
    """
    stack = [node]
    while stack:
        here = stack.pop()
        if isinstance(here, dict):
            if "info" in here or "point_info" in here:
                return True
            stack += here.values()
        elif isinstance(here, list):
            stack += here
    return False
