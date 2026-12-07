"""calendar_add: a button that puts one event in the reader's calendar (title, start, optional end, place, note)."""

import re
from datetime import datetime

from .common import has_text, safe_text, short_text

TITLE_MAX, PLACE_MAX, NOTE_MAX = 80, 80, 300
WHEN_RULE = "a date (2027-03-12) or a date and time (2027-03-12T10:00)"
DATE_ONLY = re.compile(r"\d{4}-\d{2}-\d{2}")
DATE_TIME = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}")


def is_when(value: object) -> bool:
    """A real calendar date, or a real date and time, as the model writes them.

    "2027-03-12" → True;  "2027-03-12T10:00" → True;  "next Friday" → False;  "2027-02-30" → False;  None → False
    """
    if not isinstance(value, str):
        return False
    try:
        if DATE_ONLY.fullmatch(value):
            datetime.strptime(value, "%Y-%m-%d")
        elif DATE_TIME.fullmatch(value):
            datetime.strptime(value, "%Y-%m-%dT%H:%M")
        else:
            return False
    except ValueError:
        return False
    return True


def ends_before(start: str, end: str) -> bool:
    """Whether the end comes before the start. Both are ISO text, so they sort as written; when one has a time and
    the other doesn't, only their days are compared.

    ("2027-03-12T10:00", "2027-03-12T09:00") → True;  ("2027-03-12T10:00", "2027-03-12") → False
    """
    if len(start) != len(end):
        return end[:10] < start[:10]
    return end < start


def check_calendar_add(block: dict, path: str) -> list[tuple[str, str]]:
    problems = []
    title = block.get("title")
    if not has_text(title):
        problems.append((path, "calendar_add needs a title"))
    elif len(title) > TITLE_MAX:
        problems.append((path, f"calendar_add title is at most {TITLE_MAX} characters"))
    if not is_when(block.get("start")):
        problems.append((path, f"start is {WHEN_RULE}"))
    elif block.get("end") is not None:
        if not is_when(block["end"]):
            problems.append((path, f"end is {WHEN_RULE}"))
        elif ends_before(block["start"], block["end"]):
            problems.append((path, "end is before start"))
    if not short_text(block.get("place"), PLACE_MAX):
        problems.append((path, f"place is text of at most {PLACE_MAX} characters"))
    if not short_text(block.get("note"), NOTE_MAX):
        problems.append((path, f"note is text of at most {NOTE_MAX} characters"))
    return problems


def when_text(start: str, end: object) -> str:
    """The time span as a line: ("2027-03-12T10:00", "2027-03-12T11:00") → "2027-03-12 10:00–11:00";
    ("2027-03-12", "2027-03-14") → "2027-03-12–2027-03-14";  ("2027-03-12", None) → "2027-03-12"."""
    first = start.replace("T", " ")
    if not isinstance(end, str) or not is_when(end):
        return first
    last = end.replace("T", " ")
    if start[:10] == end[:10] and "T" in start and "T" in end:
        last = end[11:]
    return f"{first}–{last}"


def text_calendar_add(block: dict) -> str:
    """{"title": "Keynote", "start": "2027-03-12T10:00", "end": "2027-03-12T11:00", "place": "Hall A"} →
    "Keynote · 2027-03-12 10:00–11:00 · Hall A". A block that couldn't be drawn gives ""."""
    title = safe_text(block.get("title"), TITLE_MAX)
    start = block.get("start")
    if not title or not is_when(start):
        return ""
    parts = [title, when_text(start, block.get("end")), safe_text(block.get("place"), PLACE_MAX),
             safe_text(block.get("note"), NOTE_MAX)]
    return " · ".join(p for p in parts if p)
