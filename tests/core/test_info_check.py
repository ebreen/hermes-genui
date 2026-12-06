"""The details check: `info` on blocks and items, with its caps and the no-nesting rule (core/info.py)."""

import importlib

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


def test_point_info_labels_are_at_most_six_and_must_be_on_the_chart():
    labels = [f"L{i}" for i in range(7)]
    chart = {"type": "chart", "kind": "line", "x": labels, "series": [{"name": "s", "data": list(range(7))}]}
    assert check_blocks([{**chart, "point_info": {label: [TEXT] for label in labels[:6]}}]) == []
    assert check_blocks([{**chart, "point_info": {label: [TEXT] for label in labels}}]) == [
        "0.point_info: details for at most 6 points"]
    assert check_blocks([{**chart, "point_info": {"Zz": [TEXT]}}]) == ['0.point_info.Zz: no x label "Zz" in this chart']


def test_point_info_labels_match_numbers_as_text():
    chart = {"type": "chart", "kind": "line", "x": [2024, 2025], "series": [{"name": "s", "data": [1, 2]}],
             "point_info": {"2025": [TEXT]}}
    assert check_blocks([chart]) == []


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
    timeline = {"type": "timeline",
                "groups": [{"label": "d", "items": [{"title": "a"}, "x"]}, {"items": [{"title": "b"}]}]}
    assert [w for w, _ in info_mod.info_items(timeline)] == ["groups.0.items.0", "groups.1.items.0"]
    flat = {"type": "timeline", "stops": [{"title": "a"}]}
    assert [w for w, _ in info_mod.info_items(flat)] == ["stops.0"]
    cards = {"type": "cards", "shelves": [{"label": "A", "items": [{"title": "x"}]}]}
    assert [w for w, _ in info_mod.info_items(cards)] == ["shelves.0.items.0"]
    assert [w for w, _ in info_mod.info_items({"type": "checklist", "items": ["plain", {"text": "a"}]})] == ["items.1"]
    assert [w for w, _ in info_mod.info_items({"type": "images", "images": [{"url": "u"}]})] == ["images.0"]
    assert [w for w, _ in info_mod.info_items({"type": "calendar", "events": [{"title": "e"}]})] == ["events.0"]
    assert info_mod.info_items({"type": "text", "text": "hi"}) == []


def test_info_lists_and_count():
    chart = {"type": "chart", "x": ["a"], "info": [TEXT], "point_info": {"a": [TEXT]}}
    assert [w for w, _ in info_mod.info_lists(chart)] == ["info", "point_info.a"]
    assert info_mod.count_info(chart) == 2
    assert [w for w, _ in info_mod.info_lists(list_with_info(2))] == ["items.0.info", "items.1.info"]


def test_the_type_lists_are_the_ones_the_web_side_keeps():
    assert "include" not in info_mod.INFO_TYPES and "include" in info_mod.NO_OWN_INFO
    assert {"calendar_add", "person", "quote", "section", "row"} <= info_mod.INFO_TYPES
    assert not {"checklist", "tabs", "grid", "columns"} & info_mod.INFO_TYPES
