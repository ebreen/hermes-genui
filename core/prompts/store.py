"""The ✦ button's lists. Recipes (whole-board prompts) ship beside this file in templates.json:
[{"id": "trip", "title": "Trip planner", "glyph": "✈", "blocks": ["upnext", "calendar", ...],
  "fields": {"Mussoorie": "Place", ...}, "text": "Draw a genui board for a [3]-day trip to [Mussoorie]. ..."}]
A [word] in a text is a blank the user changes; "fields" labels it. Saved prompts are plain text, one list per
profile in <plugin store>/../prompts.json: {"mine": ["...", ...]}, newest first, replaced whole on every save (last
write wins).
"""

import json
from pathlib import Path

MAX_PROMPTS = 50
MAX_CHARS = 2000
PLUGIN = "hermes-genui"
SETTING = "prompt_button"  # plugin.yaml's "Show ✦ prompt ideas" switch, on by default


def _file(root: Path) -> Path:
    return root.parent / "prompts.json"


def load_templates() -> list[dict]:
    """The shipped recipes as written in templates.json, minus any entry without a text; [] when it can't be read."""
    try:
        data = json.loads((Path(__file__).resolve().parent / "templates.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    return [t for t in data if isinstance(t, dict) and isinstance(t.get("text"), str)] if isinstance(data, list) else []


def load_mine(root: Path) -> list[str]:
    """The saved prompts, newest first; [] when nothing is saved or the file is unreadable."""
    try:
        data = json.loads(_file(root).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    mine = data.get("mine") if isinstance(data, dict) else None
    return [p for p in mine if isinstance(p, str)] if isinstance(mine, list) else []


def check_mine(value: object) -> tuple[list[str], str | None]:
    """The list as it will be saved (each prompt trimmed), or an error to send back.

    ["  Plan my week "] → (["Plan my week"], None);  ["  "] → ([], "prompt 1 is empty");  "x" → ([], "... a list ...")
    """
    if not isinstance(value, list):
        return [], "body must be {\"mine\": [\"prompt\", ...]}"
    if len(value) > MAX_PROMPTS:
        return [], f"at most {MAX_PROMPTS} saved prompts"
    clean = []
    for n, prompt in enumerate(value, start=1):
        if not isinstance(prompt, str):
            return [], f"prompt {n} is not text"
        prompt = prompt.strip()
        if not prompt:
            return [], f"prompt {n} is empty"
        if len(prompt) > MAX_CHARS:
            return [], f"prompt {n} is over {MAX_CHARS:,} characters"
        clean.append(prompt)
    return clean, None


def save_mine(prompts: list[str], root: Path) -> None:
    """Replace the saved list (written to a temp file first, so a crash never leaves half a file)."""
    path = _file(root)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(json.dumps({"mine": prompts}, ensure_ascii=False), encoding="utf-8")
    tmp.replace(path)


def shown(config: object) -> bool:
    """Whether the "Show ✦ prompt ideas" setting is on, read from a Hermes config (config.yaml as a dict). The setting
    lives at plugins.entries.hermes-genui.settings.prompt_button (older configs: .config.prompt_button). Anything but
    an explicit off counts as on, so a config that can't be read never hides the button.

    {} → True;  {"plugins": {"entries": {"hermes-genui": {"settings": {"prompt_button": False}}}}} → False;
    ... "prompt_button": "false" → False
    """
    entry = config
    for key in ("plugins", "entries", PLUGIN):
        entry = entry.get(key) if isinstance(entry, dict) else None
    if not isinstance(entry, dict):
        return True
    for subtree in ("settings", "config"):
        values = entry.get(subtree)
        if isinstance(values, dict) and SETTING in values:
            value = values[SETTING]
            if isinstance(value, str):
                return value.strip().lower() not in ("0", "false", "no", "off")
            return value is not False
    return True
