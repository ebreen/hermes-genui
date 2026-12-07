"""person: one named person (a speaker, a host, a contact) with a role, a photo and a page."""

from .common import has_text, is_https, md_link, safe_text, safe_url, short_text

NAME_MAX, ROLE_MAX = 60, 80


def _role(block: dict) -> object:
    """The role the web reader takes (person/read.ts firstText): the first of role and subtitle holding text, else
    whichever was given, so a role that isn't text is still refused.

    {"role": " ", "subtitle": "Speaker"} → "Speaker";  {"role": 5} → 5;  {} → None
    """
    return next((block[k] for k in ("role", "subtitle") if has_text(block.get(k))),
                block.get("role") if block.get("role") is not None else block.get("subtitle"))


def check_person(block: dict, path: str) -> list[tuple[str, str]]:
    """A name of at most 60 characters; a role (also `subtitle`) of at most 80; an image (also `photo`) and a url, both
    https. An alias is checked like the field it stands for, and reported under that field's name.

    {"name": "Ada", "subtitle": "x" * 81} at "0" → [("0.role", "role is text of at most 80 characters")]
    """
    name = block.get("name")
    if not has_text(name):
        return [(path, "person needs a name")]
    problems = []
    if len(name) > NAME_MAX:
        problems.append((path, f"person name is at most {NAME_MAX} characters"))
    if not short_text(_role(block), ROLE_MAX):
        problems.append((f"{path}.role", f"role is text of at most {ROLE_MAX} characters"))
    image = block.get("image") if block.get("image") is not None else block.get("photo")  # read.ts: image ?? photo
    for field, link in (("image", image), ("url", block.get("url"))):
        if link is not None and not is_https(link):
            problems.append((f"{path}.{field}", "links must be https"))
    return problems


def text_person(block: dict) -> str:
    """{"name": "Ada", "role": "Speaker"} → "**Ada** · Speaker" (`subtitle` stands for the role, as on the web). The
    photo isn't text; a page links the name."""
    name = safe_text(block.get("name"), NAME_MAX)
    if not name:
        return ""
    line = md_link(f"**{name}**", safe_url(block.get("url"), https_only=True))
    # The field the check and the web read: {"role": 5, "subtitle": "Host"} → "Host", never "5".
    role = safe_text(_role(block), ROLE_MAX)
    return f"{line} · {role}" if role else line
