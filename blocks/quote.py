"""quote: a short line someone else wrote (a review, a reader's words), always with where it came from."""

from .common import fmt_num, has_text, is_https, is_number, md_link, safe_text, safe_url, short_text

TEXT_MAX, SOURCE_MAX, AUTHOR_MAX = 300, 60, 60


def check_quote(block: dict, path: str) -> list[tuple[str, str]]:
    text = block.get("text")
    if not has_text(text):
        return [(path, "quote needs text")]
    if not has_text(block.get("source")):
        return [(path, "quote needs a source: the site or person it came from")]
    problems = []
    if len(text) > TEXT_MAX:
        problems.append((f"{path}.text", f"quote text is at most {TEXT_MAX} characters"))
    if len(block["source"]) > SOURCE_MAX:
        problems.append((f"{path}.source", f"source is at most {SOURCE_MAX} characters"))
    if not short_text(block.get("author"), AUTHOR_MAX):
        problems.append((f"{path}.author", f"author is text of at most {AUTHOR_MAX} characters"))
    rating = block.get("rating")
    if rating is not None and not (is_number(rating) and 0 <= rating <= 5):
        problems.append((f"{path}.rating", "rating is 0 to 5"))
    if block.get("url") is not None and not is_https(block["url"]):
        problems.append((f"{path}.url", "links must be https"))
    return problems


def text_quote(block: dict) -> str:
    """{"text": "Lovely view", "author": "Asha", "source": "Google Maps", "rating": 4} →
    '> "Lovely view" — Asha, Google Maps · ★ 4/5'. A page links the source."""
    text, source = safe_text(block.get("text"), TEXT_MAX), safe_text(block.get("source"), SOURCE_MAX)
    if not text or not source:
        return ""
    by = ", ".join(p for p in (safe_text(block.get("author"), AUTHOR_MAX),
                               md_link(source, safe_url(block.get("url"), https_only=True))) if p)
    line = f'> "{text}" — {by}'
    rating = block.get("rating")
    if is_number(rating) and 0 <= rating <= 5:
        line += f" · ★ {fmt_num(rating)}/5"
    return line
