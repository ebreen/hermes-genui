"""Details in the plain-text version: the blocks behind an item's ⓘ, as one indented line under the item.

    info_line(item)           → "  - <details on one line>", or "" when the item has no `info`
    info_words(item)          → the same details without the bullet (for a renderer that names its own line)
    point_info_lines(chart)   → one "  - <x label>: <details>" line per label of a chart's `point_info`

Each block in the details goes through its own text_<type> (so every string is already safe), is folded to one line,
and the pieces are joined by spaces: whole pieces only, while the line stays within INFO_LINE_MAX characters. Photos
and dividers read as nothing here (a photo has no words; a person's photo is likewise not mentioned).
"""

import re

from .common import MAX_STRING, safe_text
from .layout import CONTAINERS

INFO_LINE_MAX = 280
MAX_PIECES = 6        # the same cap as the checker's: 1-6 blocks in one list of details
MAX_LABELS = 12       # the checker's cap on a chart's point_info labels (core/info.py MAX_POINT_INFO)
MAX_DEPTH = 3         # rows and sections inside details, so a deep tree can't run away
MAX_PAIRS = 8
SKIPPED = frozenset({"images", "image", "divider"})
# A line that already ends a sentence or a label can be followed by a space; any other line gets "; " before the next.
LINE_END = (".", "!", "?", ":", ";")
UNESCAPED_PIPE = re.compile(r"(?<!\\)\|")
LINK = re.compile(r"\[((?:\\.|[^\]\\])*)\]\([^)\s]*\)")  # a link a renderer built: [label](https://…)


def info_line(item: object, indent: str = "  ") -> str:
    """The details of an item (or block) as one bullet line, "" when it has none that read as text.

    {"title": "Kempty Falls", "info": [{"type": "text", "text": "Calmer before noon."},
                                       {"type": "link", "text": "Directions", "url": "https://maps.google.com/x"}]}
      → "  - Calmer before noon. [Directions](https://maps.google.com/x)"
    {"title": "Plain"} → ""
    """
    text = info_words(item)
    return f"{indent}- {text}" if text else ""


def info_words(item: object) -> str:
    """The details of an item as one line of words, "" when it has none that read as text."""
    return _details(item.get("info")) if isinstance(item, dict) else ""


def point_info_lines(block: dict, indent: str = "  ") -> list[str]:
    """One line per label of a chart's `point_info`: {"Q1": [text "Launch quarter"]} → ["  - Q1: Launch quarter"]."""
    point_info = block.get("point_info")
    if not isinstance(point_info, dict):
        return []
    lines = []
    for label, blocks in list(point_info.items())[:MAX_LABELS]:
        text, name = _details(blocks), safe_text(label, 40)
        if text and name:
            lines.append(f"{indent}- {name}: {text}")
    return lines


def _details(blocks: object) -> str:
    """The blocks of one list of details as folded pieces joined by spaces, whole pieces only up to INFO_LINE_MAX. A
    piece that doesn't fit is passed over, so a shorter one after it can still fit. A link is never cut: when its
    piece doesn't fit it shrinks to its label alone (no address). A first piece that is plain text and too long is cut
    at a word and ends in …"""
    if not isinstance(blocks, list):
        return ""
    chosen: list[str] = []
    for piece in _pieces(blocks[:MAX_PIECES], 0):
        if LINK.search(piece):
            piece = LINK.sub(r"\1", piece) if len(" ".join([*chosen, piece])) > INFO_LINE_MAX else piece
        if len(" ".join([*chosen, piece])) <= INFO_LINE_MAX:
            chosen.append(piece)
        elif not chosen:
            cut = piece[:INFO_LINE_MAX - 1]
            chosen.append((cut[:cut.rfind(" ")] if " " in cut else cut).rstrip() + "…")
    return " ".join(chosen)


def _pieces(blocks: list, depth: int) -> list[str]:
    """Each block's folded text, in order (a row or section gives its children's pieces); blocks that fail or say
    nothing give none."""
    out: list[str] = []
    for block in blocks:
        if not isinstance(block, dict) or depth > MAX_DEPTH or not isinstance(block.get("type"), str):
            continue  # a type that isn't text names no block (and can't be looked up)
        kind = block["type"]
        if kind in SKIPPED:
            continue
        try:
            if kind in CONTAINERS:
                children = block.get("children")
                out += _pieces(children, depth + 1) if isinstance(children, list) else []
                continue
            piece = _fold(_text_of(block, kind))
        except Exception:  # one odd block costs its own words only
            continue
        if piece:
            out.append(piece)
    return out


def _text_of(block: dict, kind: object) -> str:
    from . import TYPES  # here, not at the top: every block module imports this file, and TYPES imports them all

    if kind == "table":
        pairs = _pairs(block)
        if pairs:
            return pairs
    entry = TYPES.get(kind) if isinstance(kind, str) else None
    return entry[1](block) if entry else ""


def _pairs(table: dict) -> str:
    """A table of two columns as "key: value" pairs, the way a fact sheet reads:
    columns ["", ""], rows [["Entry", "Free"], ["Hours", "08:00–17:00"]] → "Entry: Free; Hours: 08:00–17:00".
    A table with column names, or any other width, gives "" (its own text is used)."""
    from .table import MAX_TABLE_ROWS, is_structured

    columns, rows = table.get("columns"), table.get("rows")
    if is_structured(table) or not isinstance(columns, list) or len(columns) != 2 or not isinstance(rows, list):
        return ""
    if any(safe_text(c) for c in columns):  # named columns read better as the table itself
        return ""
    pairs = []
    for row in rows[:MAX_TABLE_ROWS][:MAX_PAIRS]:
        cells = [row.get(c) if isinstance(c, str) else None for c in columns] if isinstance(row, dict) else row
        if not isinstance(cells, list) or len(cells) < 2:
            continue
        key, value = (safe_text(cells[0], 60), "–" if cells[1] is None else safe_text(cells[1], MAX_STRING))
        if key and value:
            pairs.append(f"{key}: {value}")
    return "; ".join(pairs)


def _fold(text: str) -> str:
    """A block's text on one line: blockquote and bullet marks dropped, a Markdown table's rows read as cells
    ("| A | B |" → "A · B", its "---" row dropped), lines joined by a space after a full stop or label and by "; "
    otherwise.

    "> **Note**\\n> Book early." → "**Note**; Book early.";  "Label: 12\\nOther: 5" → "Label: 12; Other: 5"
    """
    lines = []
    for raw in text.split("\n"):
        line = re.sub(r"^\s*(?:>\s*|-\s+)", "", raw).strip()
        if line.startswith("|") and line.endswith("|"):
            cells = [cell.strip() for cell in UNESCAPED_PIPE.split(line)[1:-1]]
            line = "" if all(set(cell) <= {"-", ":"} for cell in cells) else " · ".join(c for c in cells if c)
        if line:
            lines.append(line)
    folded = ""
    for line in lines:
        folded += line if not folded else (" " if folded.endswith(LINE_END) else "; ") + line
    return folded
