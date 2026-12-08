"""The details check: `info` on blocks and items, with its caps and the no-nesting rule (core/info.py)."""

import importlib

import pytest

from conftest import load_plugin_package

load_plugin_package()
check_blocks = importlib.import_module("hermes_genui.core.check").check_blocks
info_mod = importlib.import_module("hermes_genui.core.info")

TEXT = {"type": "text", "text": "Calmer before noon."}


def structured_table(rows: int, with_info: int | None = None) -> dict:
    """A structured table of `rows` rows; the first `with_info` of them carry details."""
    with_info = rows if with_info is None else with_info
    return {"type": "table", "columns": [{"id": "a", "label": "A"}],
            "rows": [{"cells": {"a": {"value": f"r{i}"}}, **({"info": [TEXT]} if i < with_info else {})}
                     for i in range(rows)]}


def list_with_info(n: int) -> dict:
    return {"type": "list", "items": [{"title": f"Item {i}", "info": [TEXT]} for i in range(n)]}


def test_the_kempty_falls_example_is_accepted():
    board = [{"type": "timeline", "groups": [{"label": "Day 1 · Fri 12 Mar", "items": [
        {"time": "10:00", "title": "Kempty Falls", "place": "Kempty Falls Road", "info_title": "Kempty Falls", "info": [
            {"type": "images", "images": [{"url": "https://upload.wikimedia.org/a.jpg", "caption": "Main cascade",
                                           "source": "Wikimedia"}]},
            {"type": "text", "text": "A tiered waterfall into a shallow pool. Calmer before noon."},
            {"type": "table", "columns": ["", ""],
             "rows": [["Entry", "Free · ropeway ₹150"], ["Hours", "08:00–17:00"]]},
            {"type": "link", "text": "Directions", "url": "https://maps.google.com/x"},
            {"type": "button", "label": "Tell me more", "run": "Tell me more about Kempty Falls"},
        ]}]}]}]
    assert check_blocks(board) == []


def test_a_day_s_weather_can_sit_in_an_upnext_item_s_details():
    board = [{"type": "upnext", "items": [{"date": "2026-12-11", "time": "06:00", "title": "Tiger Hill", "info": [
        {"type": "weather", "temp": 14, "place": "Mussoorie", "condition": "Showers", "high": 17, "low": 9},
        TEXT]}]}]
    assert check_blocks(board) == []


def test_a_checklist_inside_details_cannot_go_there():
    board = [{"type": "list", "items": [{"title": "A", "info": [{"type": "checklist", "items": ["x"]}]}]}]
    assert check_blocks(board) == [
        '0.items.0.info.0: "checklist" can\'t go in details (it keeps its own state or holds tabs)']


def test_tabs_and_include_cannot_go_in_details():
    problems = check_blocks([{"type": "callout", "text": "x", "info": [
        {"type": "include", "id": "abc"}, {"type": "grid", "children": [TEXT]}]}])
    assert [p.split(":")[0] for p in problems] == ["0.info.0", "0.info.1"]
    assert all("can't go in details" in p for p in problems)


def test_details_inside_details_are_refused():
    inner = {"type": "callout", "text": "x", "info": [TEXT]}
    board = [{"type": "list", "items": [{"title": "A", "info": [inner]}]}]
    assert check_blocks(board) == ["0.items.0.info.0: details can't hold their own details"]


def test_a_section_in_details_holding_an_item_with_info_is_refused():
    section = {"type": "section", "children": [list_with_info(1)]}
    board = [{"type": "callout", "text": "x", "info": [section]}]
    assert check_blocks(board) == ["0.info.0: details can't hold their own details"]


def test_a_section_in_details_has_its_children_held_to_the_details_types():
    section = {"type": "section", "children": [{"type": "checklist", "items": ["x"]}]}
    board = [{"type": "callout", "text": "x", "info": [section]}]
    assert check_blocks(board) == [
        '0.info.0.children.0: "checklist" can\'t go in details (it keeps its own state or holds tabs)']


def test_point_info_inside_details_is_refused():
    chart = {"type": "chart", "kind": "line", "x": ["a"], "series": [{"name": "s", "data": [1]}],
             "point_info": {"a": [TEXT]}}
    assert check_blocks([{"type": "callout", "text": "x", "info": [chart]}]) == [
        "0.info.0: details can't hold their own details"]


def test_a_table_with_a_column_named_info_inside_details_is_not_details_in_details():
    # Only blocks that own details are asked, and only a container's children are walked: a cell is no detail.
    structured = {"type": "table", "columns": [{"id": "info", "label": "Info"}], "rows": [{"info": "Open late"}]}
    plain = {"type": "table", "columns": ["Shop", "info"], "rows": [{"Shop": "A", "info": "Open late"}]}
    series = {"type": "chart", "kind": "line", "x": ["a"], "series": [{"name": "s", "data": [1], "info": "stray"}]}
    for inner in (structured, plain, series, {"type": "section", "children": [structured]}):
        assert check_blocks([{"type": "list", "items": [{"title": "A", "info": [inner]}]}]) == [], inner


def test_a_section_outside_details_may_hold_items_with_info():
    assert check_blocks([{"type": "section", "children": [list_with_info(2)]}]) == []


def test_info_is_one_to_six_blocks():
    assert check_blocks([{"type": "callout", "text": "x", "info": [TEXT] * 7}]) == ["0.info: details are 1-6 blocks"]
    assert check_blocks([{"type": "callout", "text": "x", "info": []}]) == ["0.info: details are 1-6 blocks"]
    assert check_blocks([{"type": "callout", "text": "x", "info": "hi"}]) == ["0.info: details are 1-6 blocks"]
    assert check_blocks([{"type": "callout", "text": "x", "info": [TEXT] * 6}]) == []


def test_seven_info_blocks_on_an_item_are_refused():
    board = [{"type": "list", "items": [{"title": "A", "info": [TEXT] * 7}]}]
    assert check_blocks(board) == ["0.items.0.info: details are 1-6 blocks"]


def test_info_title_is_up_to_sixty_characters():
    ok = [{"type": "list", "items": [{"title": "A", "info": [TEXT], "info_title": "x" * 60}]}]
    long = [{"type": "list", "items": [{"title": "A", "info": [TEXT], "info_title": "x" * 61}]}]
    assert check_blocks(ok) == []
    assert check_blocks(long) == ["0.items.0.info_title: up to 60 characters"]


def test_thirteen_table_rows_with_info_are_refused_per_block():
    assert check_blocks([structured_table(12)]) == []
    assert check_blocks([structured_table(13)]) == ["0: too many items with details (max 12 per block)"]


def test_three_blocks_of_nine_items_are_refused_per_board_with_that_message_only():
    board = [list_with_info(9), list_with_info(9), list_with_info(9)]
    assert check_blocks(board) == ["blocks: too many details (max 24 per board)"]
    assert check_blocks([list_with_info(9), list_with_info(9), list_with_info(6)]) == []


def test_the_board_count_includes_blocks_inside_containers_and_point_info():
    chart = {"type": "chart", "kind": "line", "x": ["a", "b"], "series": [{"name": "s", "data": [1, 2]}],
             "info": [TEXT], "point_info": {"a": [TEXT], "b": [TEXT]}}
    board = [{"type": "row", "children": [list_with_info(11), chart]}, {"type": "section", "children": [
        list_with_info(11)]}]
    assert check_blocks(board) == ["blocks: too many details (max 24 per board)"]


def test_info_on_a_heading_has_no_details_of_its_own():
    board = [{"type": "heading", "text": "Hi", "info": [TEXT]}]
    assert check_blocks(board) == [
        "0.info: a heading block has no details of its own; put info on an item or a block inside it"]


def test_a_layout_block_has_no_details_of_its_own():
    board = [{"type": "row", "children": [TEXT], "info": [TEXT]}]
    assert check_blocks(board) == [
        "0.info: a row block has no details of its own; put info on an item or a block inside it"]


def test_a_block_with_its_own_info_is_accepted():
    assert check_blocks([{"type": "callout", "text": "x", "info": [TEXT], "info_title": "Why"}]) == []


def test_point_info_labels_are_at_most_twelve_and_must_be_on_the_chart():
    labels = [f"L{i}" for i in range(13)]  # 12: a tile for each Nifty sector in one treemap
    chart = {"type": "chart", "kind": "line", "x": labels, "series": [{"name": "s", "data": list(range(13))}]}
    assert check_blocks([{**chart, "point_info": {label: [TEXT] for label in labels[:12]}}]) == []
    assert check_blocks([{**chart, "point_info": {label: [TEXT] for label in labels}}]) == [
        "0.point_info: details for at most 12 points"]
    assert check_blocks([{**chart, "point_info": {"Zz": [TEXT]}}]) == ['0.point_info.Zz: no x label "Zz" in this chart']


def test_point_info_labels_match_numbers_as_text():
    chart = {"type": "chart", "kind": "line", "x": [2024, 2025], "series": [{"name": "s", "data": [1, 2]}],
             "point_info": {"2025": [TEXT]}}
    assert check_blocks([chart]) == []


def test_point_info_labels_match_x_written_the_way_the_web_writes_it():
    # The web reads x with String(): 1.0 is "1" and true is "true", so those are the keys it keeps.
    chart = {"type": "chart", "kind": "line", "x": [1.0, 2.5, True], "series": [{"name": "s", "data": [1, 2, 3]}]}
    assert point_problems(chart, "1", "2.5", "true") == []
    assert point_problems(chart, "1.0", "True") == [no_label("1.0"), no_label("True")]


# What String() gives in JS (node -e 'console.log(String(v))'): a number is a double, written in its shortest digits,
# in fixed notation from 1e-7 up to 1e21 and with an exponent beyond.
JS_STRINGS = [
    (1.0, "1"), (2.5, "2.5"), (0.1, "0.1"), (-0.0, "0"), (100, "100"), (1e20, "100000000000000000000"),
    (1e21, "1e+21"), (-1e21, "-1e+21"), (1.2345678901234567e21, "1.2345678901234568e+21"), (1.5e300, "1.5e+300"),
    (1.7976931348623157e308, "1.7976931348623157e+308"), (123456789012345680000.0, "123456789012345680000"),
    (123e18, "123000000000000000000"), (0.000001, "0.000001"), (0.0000012345, "0.0000012345"), (1e-7, "1e-7"),
    (1.5e-7, "1.5e-7"), (-3.75e-10, "-3.75e-10"), (5e-324, "5e-324"), (float("nan"), "NaN"),
    (float("inf"), "Infinity"), (float("-inf"), "-Infinity"),
    # An integer past 2^53 is the double nearest it, as JSON.parse reads it; one past the doubles is Infinity.
    (9007199254740993, "9007199254740992"), (12345678901234567890, "12345678901234567000"), (10 ** 400, "Infinity"),
    (True, "true"), (None, "null"), ("Q1", "Q1"),
]


@pytest.mark.parametrize(("value", "js"), JS_STRINGS, ids=[js for _, js in JS_STRINGS])
def test_x_is_written_as_js_string_writes_it(value: object, js: str):
    assert info_mod._js_text(value) == js


def test_point_info_keys_a_far_x_as_the_web_writes_it():
    chart = {"type": "chart", "kind": "line", "x": [1e-7, 1e21], "series": [{"name": "s", "data": [1, 2]}]}
    assert point_problems(chart, "1e-7", "1e+21") == []
    assert point_problems(chart, "1e-07") == [no_label("1e-07")]


def test_only_ascii_digits_read_as_a_number():
    # JS Number("١٢") is NaN: Arabic-Indic digits are words, so such x labels name a bubble.
    assert info_mod._numeric_text("12") is True
    assert info_mod._numeric_text("١٢") is False
    assert info_mod._numeric_text("1e٣") is False


def test_point_info_lists_are_checked_like_any_details():
    chart = {"type": "chart", "kind": "line", "x": ["a"], "series": [{"name": "s", "data": [1]}],
             "point_info": {"a": [{"type": "checklist", "items": ["x"]}]}}
    assert check_blocks([chart]) == [
        '0.point_info.a.0: "checklist" can\'t go in details (it keeps its own state or holds tabs)']


def test_a_legacy_string_row_table_is_unaffected():
    table = {"type": "table", "columns": ["A", "B"], "rows": [["1", "2"], ["3", "4"]]}
    assert check_blocks([table]) == []
    assert info_mod.info_items(table) == []


def test_a_board_of_forty_blocks_plus_details_is_accepted():
    board = [list_with_info(1) if i < 20 else TEXT for i in range(40)]
    assert check_blocks(board) == []


def test_info_nested_too_deep_inside_details_is_a_problem_not_a_crash():
    node: dict = {"type": "text", "text": "leaf"}
    for _ in range(500):
        node = {"type": "row", "children": [node]}
    problems = check_blocks([{"type": "callout", "text": "x", "info": [node]}])
    assert len(problems) == 1
    assert "nested too deep" in problems[0]


def test_info_items_by_block_type():
    i = [TEXT]
    timeline = {"type": "timeline",
                "groups": [{"label": "d", "items": [{"title": "a", "info": i}, "x", {"title": "c"}]},
                           {"items": [{"title": "b", "info": i}]}]}
    assert [w for w, _ in info_mod.info_items(timeline)] == ["groups.0.items.0", "groups.1.items.0"]
    flat = {"type": "timeline", "stops": [{"title": "a", "info": i}]}
    assert [w for w, _ in info_mod.info_items(flat)] == ["stops.0"]
    cards = {"type": "cards", "shelves": [{"label": "A", "items": [{"title": "x", "info": i}]}]}
    assert [w for w, _ in info_mod.info_items(cards)] == ["shelves.0.items.0"]
    checklist = {"type": "checklist", "items": ["plain", {"text": "a", "info": i}]}
    assert [w for w, _ in info_mod.info_items(checklist)] == ["items.1"]
    assert [w for w, _ in info_mod.info_items({"type": "images", "images": [{"url": "u", "info": i}]})] == ["images.0"]
    calendar = {"type": "calendar", "events": [{"title": "e", "info": i}]}
    assert [w for w, _ in info_mod.info_items(calendar)] == ["events.0"]
    assert info_mod.info_items({"type": "text", "text": "hi"}) == []
    assert info_mod.info_items({"type": "callout", "text": "hi", "info": i}) == []  # the block's own, not an item's


def test_info_lists_and_count():
    chart = {"type": "chart", "x": ["a"], "info": [TEXT], "point_info": {"a": [TEXT]}}
    assert [w for w, _ in info_mod.info_lists(chart)] == ["info", "point_info.a"]
    assert info_mod.count_info(chart) == 2
    assert [w for w, _ in info_mod.info_lists(list_with_info(2))] == ["items.0.info", "items.1.info"]


def test_the_type_lists_are_the_ones_the_web_side_keeps():
    assert "include" not in info_mod.INFO_TYPES and "include" in info_mod.NO_OWN_INFO
    assert {"calendar_add", "person", "quote", "section", "row", "weather"} <= info_mod.INFO_TYPES
    assert not {"checklist", "tabs", "grid", "columns"} & info_mod.INFO_TYPES


# The item lists the web readers accept under other keys. Each item's details hold a made-up photo and a checklist,
# so the checker and the photo check must both find them (web: calendar/read.ts, timeline/read.ts, checklist/read.ts,
# cards/read.ts).
MADE_UP = "https://made.up/falls.jpg"
BAD_INFO = [{"type": "image", "url": MADE_UP}, {"type": "checklist", "items": ["x"]}]
ALIASED = [
    ({"type": "calendar", "date": "2026-12-12", "items": [{"title": "Run", "start": "07:30", "info": BAD_INFO}]},
     "items.0"),
    ({"type": "timeline", "groups": [{"label": "Sat", "stops": [{"title": "Falls", "info": BAD_INFO}]}]},
     "groups.0.stops.0"),
    ({"type": "timeline", "groups": [{"label": "Sat", "events": [{"title": "Falls", "info": BAD_INFO}]}]},
     "groups.0.events.0"),
    ({"type": "timeline", "groups": [{"label": "Sat", "steps": [{"title": "Falls", "info": BAD_INFO}]}]},
     "groups.0.steps.0"),
    ({"type": "checklist", "groups": [{"label": "G", "tasks": [{"text": "Pack", "info": BAD_INFO}]}]},
     "groups.0.tasks.0"),
    ({"type": "checklist", "sections": [{"label": "G", "items": [{"text": "Pack", "info": BAD_INFO}]}]},
     "sections.0.items.0"),
    ({"type": "checklist", "tasks": [{"text": "Pack", "info": BAD_INFO}]}, "tasks.0"),
    ({"type": "checklist", "steps": [{"text": "Pack", "info": BAD_INFO}]}, "steps.0"),
    ({"type": "cards", "cards": [{"title": "Atlas", "info": BAD_INFO}]}, "cards.0"),
]


@pytest.mark.parametrize(("block", "where"), ALIASED, ids=[w for _, w in ALIASED])
def test_details_are_found_under_every_item_key_the_web_reads(block, where):
    show_blocks = importlib.import_module("hermes_genui.tools.show_blocks")
    # The block's own checker may refuse the alias as well (Python reads fewer keys than the web); the details
    # problem must be there either way.
    assert f'0.{where}.info.1: "checklist" can\'t go in details (it keeps its own state or holds tabs)' in (
        check_blocks([block]))
    assert show_blocks.unknown_photos([block], set()) == [
        f"0.{where}.info.0.url: use only image URLs that find_photos or image_generate returned"]
    assert [w for w, _ in info_mod.info_lists(block)] == [f"{where}.info"]


def test_items_with_details_under_any_key_count_toward_the_caps():
    cards = {"type": "cards", "cards": [{"title": f"C{i}", "info": [TEXT]} for i in range(13)]}
    assert "0: too many items with details (max 12 per block)" in check_blocks([cards])
    calendars = [{"type": "calendar", "date": "2026-12-12",
                  "items": [{"title": f"E{i}", "start": "07:30", "info": [TEXT]} for i in range(12)]}] * 3
    assert check_blocks(calendars) == ["blocks: too many details (max 24 per board)"]


def test_a_containers_children_are_walked_as_blocks_not_as_items():
    row = {"type": "row", "children": [list_with_info(2)]}
    assert info_mod.info_lists(row) == []
    assert check_blocks([row]) == []


def test_a_structured_table_with_a_column_named_info_has_cells_there_not_details():
    table = {"type": "table", "columns": [{"id": "shop", "label": "Shop"}, {"id": "info", "label": "Info"}],
             "rows": [{"shop": "A", "info": "Open late"},
                      {"cells": {"shop": {"value": "B"}, "info": {"value": "Shut"}}}]}
    assert check_blocks([table]) == []
    assert info_mod.info_items(table) == []
    assert info_mod.count_info({**table, "info": [TEXT]}) == 1  # the table's own details still count


def point_problems(chart: dict, *labels: str) -> list[str]:
    """The point_info problems of a chart given details on these labels (other problems of the chart left out)."""
    board = [{**chart, "point_info": {label: [TEXT] for label in labels}}]
    return [p for p in check_blocks(board) if "point_info" in p]


def no_label(label: str) -> str:
    return f'0.point_info.{label}: no x label "{label}" in this chart'


SCATTER = {"type": "chart", "kind": "scatter", "series": [
    {"name": "Cars", "points": [{"x": 62, "y": 1.2, "label": "Maruti 800"}, {"x": 70, "y": 2.0},
                                {"x": "n/a", "y": 3, "label": "Unplaced"}]},
    {"name": "Bikes", "points": [{"x": 10, "y": 0.5, "label": "Splendor"}]}]}


def test_a_scatter_takes_details_on_labelled_points_of_its_first_series_only():
    assert point_problems(SCATTER, "Maruti 800") == []
    assert point_problems(SCATTER, "70") == [no_label("70")]                # an unlabelled point: the web drops it
    assert point_problems(SCATTER, "Splendor") == [no_label("Splendor")]    # the second series
    assert point_problems(SCATTER, "Unplaced") == [no_label("Unplaced")]    # no number along the bottom: not drawn
    assert point_problems({**SCATTER, "x": ["Maruti 800", "Q1"]}, "Q1") == [no_label("Q1")]  # a scatter's x is unread


@pytest.mark.parametrize("kind, point", [("scatter", {"x": 1, "y": 2}), ("waterfall", {"value": 5})])
def test_a_scatter_or_waterfall_label_is_cut_at_40_like_the_drawing(kind, point):
    # The drawing keeps a point's label to 40 JS units (no "…"), never ending in half an emoji, and names it so.
    def chart(label: str) -> dict:
        return {"type": "chart", "kind": kind, "series": [{"points": [{**point, "label": label}]}]}
    assert point_problems(chart("x" * 41), "x" * 40) == []
    assert point_problems(chart("x" * 41), "x" * 41) == [no_label("x" * 41)]
    assert point_problems(chart("a" + "😀" * 20), "a" + "😀" * 19) == []         # 41 units: the 20th 😀 is halved
    assert point_problems(chart("😀" * 20), "😀" * 20) == []                     # 40 units: not cut
    assert point_problems(chart(" Peak "), "Peak") == []                          # a short label still matches


def test_a_waterfall_names_an_unlabelled_step_or_total_by_its_place():
    chart = {"type": "chart", "kind": "waterfall", "series": [{"points": [
        {"label": "Revenue", "value": 120, "total": True}, {"value": -8}, {"value": 112, "total": True}]}]}
    assert point_problems(chart, "Revenue", "Step 2", "Total 3") == []
    assert point_problems(chart, "None") == [no_label("None")]


def test_a_range_written_as_points_names_an_unlabelled_one_by_its_place():
    chart = {"type": "chart", "kind": "range", "series": [{"points": [
        {"label": "Mon", "low": 18, "high": 34}, {"low": 19, "high": 30},
        {"label": None, "x": "Wed", "low": 1, "high": 2}, "not a point"]}]}
    assert point_problems(chart, "Mon", "Point 2", "Wed", "Point 4") == []
    assert point_problems(chart, "None") == [no_label("None")]


def test_a_bubble_names_its_points_like_the_drawing():
    # A bubble is named by its label, else its x when the x labels are words, else "Point N" (what its tip shows).
    named = {"type": "chart", "kind": "bubble", "x": [1, 5], "labels": ["Alpha", "Beta"],
             "series": [{"name": "Margin", "data": [10, 30]}]}
    assert point_problems(named, "Alpha", "Beta") == []
    assert point_problems(named, "1") == [no_label("1")]                      # numbers place a bubble, never name it
    assert point_problems({**named, "labels": ["Alpha"]}, "Alpha", "Point 2") == []
    assert point_problems({**named, "labels": [" ", "x" * 50]}, "Point 1", "x" * 39 + "…") == []  # cut like the drawing
    words = {**named, "x": ["Acme", "Beta"], "labels": [None, "Bravo"]}
    assert point_problems(words, "Acme", "Bravo") == []
    assert point_problems(words, "Beta") == [no_label("Beta")]


def test_a_bubble_label_is_cut_in_utf16_units_like_the_drawing():
    # JS counts a 😀 as two units: 25 of them (50 units) are cut at 39 units, inside the 20th, whose lone half is
    # dropped on both sides, so the key is one a board can be stored with (UTF-8 has no lone halves).
    named = {"type": "chart", "kind": "bubble", "x": [1], "series": [{"name": "Margin", "data": [10]}]}
    assert point_problems({**named, "labels": ["😀" * 25]}, "😀" * 19 + "…") == []
    assert point_problems({**named, "labels": ["😀" * 25]}, "😀" * 19 + "\ud83d…") == [no_label("😀" * 19 + "\ud83d…")]
    assert all(name.encode("utf-8") for name in info_mod._x_labels({**named, "labels": ["😀" * 25]}))
    assert point_problems({**named, "labels": ["a" + "😀" * 25]}, "a" + "😀" * 19 + "…") == []
    assert point_problems({**named, "labels": ["😀" * 20]}, "😀" * 20) == []                # 40 units: not cut


def test_a_box_plot_without_x_names_its_groups_like_the_drawing():
    chart = {"type": "chart", "kind": "box", "series": [{"name": "North", "data": [1, 2, 3]}, {"data": [4, 5, 6]}]}
    assert point_problems(chart, "North", "Group 2") == []


def pie(values: list, kind: str = "pie") -> dict:
    return {"type": "chart", "kind": kind, "x": [f"s{i}" for i in range(1, len(values) + 1)],
            "series": [{"name": "Share", "data": values}]}


@pytest.mark.parametrize("kind", ["pie", "donut"])
def test_a_pie_of_8_slices_names_each_and_has_no_other(kind):
    eight = pie([8, 7, 6, 5, 4, 3, 2, 1], kind)
    assert point_problems(eight, *[f"s{i}" for i in range(1, 9)]) == []
    assert point_problems(eight, "Other") == [no_label("Other")]


@pytest.mark.parametrize("kind", ["pie", "donut"])
def test_a_pie_past_8_slices_names_the_7_biggest_and_other_like_the_drawing(kind):
    # chartData.ts pieSlices: the 7 biggest stay, in their order, and the rest become one "Other" slice.
    nine = pie([1, 9, 8, 7, 6, 5, 4, 3, 2], kind)  # s1 (1) and s9 (2) are the smallest
    assert point_problems(nine, "s2", "s3", "s4", "s5", "s6", "s7", "s8", "Other") == []
    assert point_problems(nine, "s1") == [no_label("s1")]
    assert point_problems(nine, "s9") == [no_label("s9")]
    assert info_mod._x_labels(nine) == ["s2", "s3", "s4", "s5", "s6", "s7", "s8", "Other"]


def test_a_pie_drops_gaps_and_slices_that_are_not_positive_before_counting():
    # 9 written, but a gap, a zero, a negative, a word and true are no slices: 4 stay and none merge.
    chart = pie([5, None, 0, -3, "4", True, 3, 2, 1])
    assert info_mod._x_labels(chart) == ["s1", "s7", "s8", "s9"]
    assert point_problems(chart, "s2") == [no_label("s2")]
    assert point_problems(chart, "Other") == [no_label("Other")]
    ties = pie([1] * 9)  # equal shares keep the first 7 written, as JS's stable sort does
    assert info_mod._x_labels(ties) == ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "Other"]
    short = {**pie([3, 2, 1]), "x": ["a", "b"]}  # a value past the last x label has no slice
    assert info_mod._x_labels(short) == ["a", "b"]


# Blocks without items keep any field named "info" as their own data: only the blocks that have items are walked.
TRIP = {"type": "widget", "version": 1, "id": "trip", "title": "Trip", "data": {"nightly": 200},
        "state": {"nights": {"type": "number", "label": "Nights", "initial": 4, "min": 1, "max": 10, "step": 1}},
        "computed": {"planned": {"op": "mul", "args": [{"get": "state.nights"}, {"get": "data.nightly"}]}},
        "view": [{"kind": "input", "id": "n", "control": "slider", "state": "nights", "label": "Nights"},
                 {"kind": "number", "id": "p", "label": "Planned", "expr": {"get": "computed.planned"}}]}
SIMULATE = {"type": "simulate", "t": {"name": "y", "to": 30, "unit": "years"},
            "inputs": [{"name": "r", "label": "Rate %", "min": 6, "max": 14, "value": 10}], "values": {"P": 100000},
            "view": {"per": 10000, "piles": [{"name": "Simple", "formula": "P*(1+r/100*y)"}]}, "unit": "₹"}
DATA_NAMED_INFO = [
    {**TRIP, "data": {"nightly": 200, "info": "Open late"}},
    {**TRIP, "data": {"nightly": 200, "rows": [{"name": "A", "info": "Open late"}]}},
    {**TRIP, "data": {"nightly": 200, "info": [{"name": "A"}]}},
    {**SIMULATE, "values": {"P": 100000, "info": 2}},
    {"type": "chart", "kind": "line", "x": ["a"], "series": [{"name": "s", "data": [1], "info": "stray"}]},
]


@pytest.mark.parametrize("block", DATA_NAMED_INFO, ids=["widget-data", "widget-rows", "widget-list", "simulate",
                                                        "chart-series"])
def test_a_field_named_info_in_a_block_without_items_is_its_own_data(block):
    assert check_blocks([block]) == []
    assert info_mod.info_items(block) == []
    assert info_mod.count_info(block) == 0


def test_blocks_without_items_do_not_count_toward_the_board_cap():
    board = [list_with_info(12), list_with_info(12), {**TRIP, "data": {"nightly": 200, "info": [{"name": "A"}]}}]
    assert check_blocks(board) == []


@pytest.mark.parametrize("column_id", ["Info", " info ", "INFO"])
def test_a_column_named_info_matches_however_its_id_is_written(column_id):
    table = {"type": "table", "columns": [{"id": "shop", "label": "Shop"}, {"id": column_id, "label": "Info"}],
             "rows": [{"cells": {"shop": {"value": "A"}, column_id: {"value": "Open late"}}, "info": "Open late"}]}
    assert info_mod.info_items(table) == []
    assert check_blocks([table]) == []
