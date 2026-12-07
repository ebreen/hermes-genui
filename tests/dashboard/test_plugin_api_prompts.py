"""The ✦ button's routes: GET /prompts (templates and saved prompts) and PUT /prompts/mine (the whole saved list)."""

import importlib.util
import json

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from conftest import ROOT


@pytest.fixture
def client(tmp_path, monkeypatch):
    spec = importlib.util.spec_from_file_location("hb_plugin_api_prompts", ROOT / "dashboard" / "plugin_api.py")
    api = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(api)
    blocks = tmp_path / "plugin-data" / "hermes-genui" / "blocks"
    monkeypatch.setattr(api.store, "default_root", lambda: blocks)
    app = FastAPI()
    app.include_router(api.router)
    http = TestClient(app)
    http.api = api  # for tests that stand in for the Hermes config
    return http, blocks


def test_templates_ship_and_nothing_is_saved_at_first(client):
    http, _ = client
    body = http.get("/prompts").json()
    assert body["mine"] == []
    assert len(body["templates"]) == 7
    assert body["templates"][0] == {
        "text": "Plan a [3]-day trip to [Lisbon] as a day-by-day timeline with a map and details behind each stop",
        "kind": "timeline",
    }
    assert all(t["text"].count("[") >= 1 and t["kind"] for t in body["templates"])


def test_saved_prompts_come_back_trimmed_and_sit_beside_the_blocks(client):
    http, blocks = client
    response = http.put("/prompts/mine", json={"mine": ["  Plan my week ", "Turn [notes] into cards"]})
    assert response.status_code == 200
    assert response.json() == {"mine": ["Plan my week", "Turn [notes] into cards"]}
    assert http.get("/prompts").json()["mine"] == ["Plan my week", "Turn [notes] into cards"]
    saved = blocks.parent / "prompts.json"
    assert json.loads(saved.read_text(encoding="utf-8")) == {"mine": ["Plan my week", "Turn [notes] into cards"]}


def test_last_write_wins_and_an_empty_list_clears(client):
    http, _ = client
    http.put("/prompts/mine", json={"mine": ["a", "b"]})
    http.put("/prompts/mine", json={"mine": ["b"]})
    assert http.get("/prompts").json()["mine"] == ["b"]
    assert http.put("/prompts/mine", json={"mine": []}).status_code == 200
    assert http.get("/prompts").json()["mine"] == []


@pytest.mark.parametrize(("body", "error"), [
    ({"mine": "Plan my week"}, "body must be {\"mine\": [\"prompt\", ...]}"),
    ({"prompts": ["x"]}, "body must be {\"mine\": [\"prompt\", ...]}"),
    (["x"], "body must be {\"mine\": [\"prompt\", ...]}"),
    ({"mine": ["ok", 3]}, "prompt 2 is not text"),
    ({"mine": ["ok", "   "]}, "prompt 2 is empty"),
    ({"mine": ["x" * 2001]}, "prompt 1 is over 2,000 characters"),
    ({"mine": ["x"] * 51}, "at most 50 saved prompts"),
])
def test_a_bad_list_is_refused_with_a_reason_and_nothing_changes(client, body, error):
    http, _ = client
    http.put("/prompts/mine", json={"mine": ["kept"]})
    response = http.put("/prompts/mine", json=body)
    assert response.status_code == 400
    assert response.json() == {"error": error}
    assert http.get("/prompts").json()["mine"] == ["kept"]


def test_not_json_is_refused(client):
    http, _ = client
    response = http.put("/prompts/mine", content=b"not json", headers={"content-type": "application/json"})
    assert response.status_code == 400


def test_the_longest_allowed_list_fits_and_a_huge_body_is_refused_unread(client):
    http, _ = client
    full = ["€" * 2000] * 50
    assert http.put("/prompts/mine", json={"mine": full}).status_code == 200
    assert http.get("/prompts").json()["mine"] == full
    response = http.put("/prompts/mine", content=b"x", headers={"content-length": str(10 * 1024 * 1024)})
    assert response.status_code == 413


def test_an_unreadable_file_reads_as_nothing_saved(client):
    http, blocks = client
    blocks.parent.mkdir(parents=True)
    (blocks.parent / "prompts.json").write_text("{broken", encoding="utf-8")
    assert http.get("/prompts").json()["mine"] == []


def test_the_button_shows_unless_the_setting_turns_it_off(client, monkeypatch):
    http, _ = client
    off = {"plugins": {"enabled": ["hermes-genui"],
                       "entries": {"hermes-genui": {"settings": {"prompt_button": False}}}}}
    monkeypatch.setattr(http.api, "_hermes_config", lambda: {})
    assert http.get("/prompts").json()["shown"] is True
    monkeypatch.setattr(http.api, "_hermes_config", lambda: off)
    assert http.get("/prompts").json()["shown"] is False


@pytest.mark.parametrize(("config", "shown"), [
    ({}, True),
    ({"plugins": ["hermes-genui"]}, True),
    ({"plugins": {"entries": {"hermes-genui": {"settings": {"advanced_rendering": "on"}}}}}, True),
    ({"plugins": {"entries": {"hermes-genui": {"settings": {"prompt_button": True}}}}}, True),
    ({"plugins": {"entries": {"hermes-genui": {"settings": {"prompt_button": False}}}}}, False),
    ({"plugins": {"entries": {"hermes-genui": {"settings": {"prompt_button": "false"}}}}}, False),
    ({"plugins": {"entries": {"hermes-genui": {"config": {"prompt_button": False}}}}}, False),
    ({"plugins": {"entries": {"other": {"settings": {"prompt_button": False}}}}}, True),
])
def test_setting_reader(config, shown):
    spec = importlib.util.spec_from_file_location("hb_prompts_store_t", ROOT / "core" / "prompts" / "store.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    assert mod.shown(config) is shown


def test_the_setting_sits_with_the_plugins_other_settings():
    text = (ROOT / "plugin.yaml").read_text(encoding="utf-8")
    block = text.split("config_schema:", 1)[1]
    assert "  prompt_button:\n    type: bool\n    default: true\n" in block
