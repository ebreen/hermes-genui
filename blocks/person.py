"""person: one named person (a speaker, a host, a contact) with a role, a photo and a page."""

from .common import has_text, is_https, md_link, safe_text, safe_url, short_text

NAME_MAX, ROLE_MAX = 60, 80


def check_person(block: dict, path: str) -> list[tuple[str, str]]:
    name = block.get("name")
    if not has_text(name):
        return [(path, "person needs a name")]
    problems = []
    if len(name) > NAME_MAX:
        problems.append((path, f"person name is at most {NAME_MAX} characters"))
    if not short_text(block.get("role"), ROLE_MAX):
        problems.append((f"{path}.role", f"role is text of at most {ROLE_MAX} characters"))
    for field in ("image", "url"):
        if block.get(field) is not None and not is_https(block[field]):
            problems.append((f"{path}.{field}", "links must be https"))
    return problems


def text_person(block: dict) -> str:
    """{"name": "Ada", "role": "Speaker"} → "**Ada** · Speaker". The photo isn't text; a page links the name."""
    name = safe_text(block.get("name"), NAME_MAX)
    if not name:
        return ""
    line = md_link(f"**{name}**", safe_url(block.get("url"), https_only=True))
    role = safe_text(block.get("role"), ROLE_MAX)
    return f"{line} · {role}" if role else line
