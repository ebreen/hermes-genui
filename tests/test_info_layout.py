# Real-browser layout checks for details (the ⓘ, its anchored panel and its inline peek).
#
# jsdom has no layout, so every claim about WHERE details sit is measured here in headless Chrome. Nothing is
# hand-drawn: the test bundles the plugin's own <Blocks> and readBlocks with esbuild (web/node_modules, the tool
# web/build.mjs uses; the bundle goes to a temp dir, never to desktop/plugin.js) over the real stylesheet
# (styles/index.ts), draws each board at a chosen width, taps the real ⓘ and measures what the code did. That way
# the test cannot drift from the components it checks. Skipped (not failed) when Chrome or esbuild is missing.
#
# Claims (spec: board width < 560px peeks, >= 560px anchors a panel; coordinates below are board-relative):
#
# (1) PANEL, 600px and 900px boards — the open panel lies inside the board's own rect, 8px clear of its edges, and
#     every element of the board keeps its rect when it opens (the panel floats over the board, it never pushes it).
# (2) PEEK, 320px and 360px boards — the peek is in the flow under its item, no wider than the board, nothing
#     overflows sideways, and the board grows by exactly the peek's own box (its height plus the margins and the
#     row gap around it).
# (3) A SHORT BOARD on a wide screen — a lone callout whose panel could not fit falls back to the peek.
# (4) NOT-SHIPPED CONTROL — the same panel with position: static joins the flow and grows the board, so the
#     checks in (1) can tell the difference.
# (5) NOTCHES — the peek's notch points at the ⓘ it belongs to (list row, timeline stop, block corner), and the
#     panel's notch points at the ⓘ along the panel's edge.
# (6) A chart point's long details scroll inside their card, which stays within the window.
# (7) A STRUCTURED TABLE wider than a phone scrolls sideways inside its card (nothing cut off), its first column
#     stays put, and a row's open details are as wide as the part in view, wherever the table is scrolled.
#
# --force-prefers-reduced-motion settles every appear animation, so the frames read resting geometry.
from __future__ import annotations

import html
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "web" / "src"
ESBUILD = ROOT / "web" / "node_modules" / ".bin" / "esbuild"


def _find_chrome() -> str | None:
    env = os.environ.get("HB_CHROME")
    if env and Path(env).exists():
        return env
    for c in [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
        "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
    ]:
        if Path(c).exists():
            return c
    return None


CHROME = _find_chrome()

WINDOW_W, WINDOW_H = 1600, 1200
INSET = 8.0  # the panel keeps this far from the board's edges (place.ts)
PHOTO = "https://photos.invalid/{}.jpg"  # never loads (reserved TLD); the collage has a fixed height either way


def text(t: str) -> dict:
    return {"type": "text", "text": t}


def kempty_info() -> list[dict]:
    """What a Kempty Falls stop carries: photos, a line, a facts table and a link (collage, facts, action row)."""
    return [
        {"type": "images", "images": [{"url": PHOTO.format(n), "caption": f"Falls {n}"} for n in "abc"]},
        text("Cascades over three tiers. Go early: the car park fills by ten and the lower pool gets crowded."),
        {"type": "table", "columns": ["", ""], "rows": [["Entry", "Free · ropeway ₹150"], ["Hours", "08:00–17:00"],
                                                         ["Best", "Oct to Mar"]]},
        {"type": "link", "text": "Open in maps", "url": "https://maps.example/kempty"},
    ]


def trip_board() -> list[dict]:
    """A timeline whose first stop carries details, a list whose second row does, and plain blocks around them."""
    return [
        {"type": "timeline", "title": "Day 1", "groups": [{"label": "Sat", "items": [
            {"time": "10:00", "title": "Kempty Falls", "place": "Kempty Falls Road", "note": "Go early",
             "icon": "pin", "info": kempty_info()},
            {"time": "13:00", "title": "Lunch at the Doon cafe", "place": "Rajpur Road"},
            {"time": "15:30", "title": "Sahastradhara caves", "note": "Wear shoes that can get wet"},
            {"time": "18:00", "title": "Back to the hotel"},
        ]}]},
        {"type": "list", "title": "Eat", "items": [
            {"title": "Kalsang cafe", "subtitle": "Momos and thukpa", "value": "₹250"},
            {"title": "Sagar Ratna", "subtitle": "South Indian", "value": "₹300", "info": [
                text("Opens at 8. Try the filter coffee and the masala dosa; queues build after 9."),
                {"type": "table", "columns": ["", ""], "rows": [["Hours", "08:00–22:30"], ["Phone", "0135 000 000"]]},
            ]},
            {"title": "Black Pepper", "subtitle": "Continental", "value": "₹900"},
            {"title": "Café Tessera", "subtitle": "Coffee", "value": "₹350", "info": [
                text("Small roastery by the clock tower. Cash and UPI. Closes early on Sundays, so go before four."),
                {"type": "table", "columns": ["", ""],
                 "rows": [["Hours", "09:00–18:00"], ["Seats", "14"], ["Wi-Fi", "Yes"]]},
            ]},
        ]},
        {"type": "callout", "tone": "info", "text": "Rain closes the lower pool; the upper falls stay open."},
        {"type": "text", "text": "Everything here is within an hour of the hotel."},
    ]


def short_board() -> list[dict]:
    """One callout with details in its corner: far shorter than any panel."""
    return [{"type": "callout", "tone": "info", "text": "Carry cash for the ropeway.", "info_title": "Ropeway",
             "info": [text("The ropeway takes cash only. Tickets are ₹150 return; the last car down leaves at 16:30."),
                      {"type": "table", "columns": ["", ""], "rows": [["Fare", "₹150"], ["Last down", "16:30"]]}]}]


def ranked_board() -> list[dict]:
    """A ranked list with icons, bars, values and details on every row: the shape of a "top 5 stocks" board."""
    rows = [("BSE Ltd", "BSE", 49.1), ("Apollo Hospitals", "APOLLOHOSP", 28.9),
            ("Adani Ports & SEZ", "ADANIPORTS", 27.3), ("Eternal (Zomato)", "ETERNAL", 25.6),
            ("Kotak Mahindra Bank", "KOTAKBANK", 24.1)]
    return [{"type": "list", "title": "Top 5 by 1-year return", "ranked": True, "items": [
        {"title": t, "subtitle": sym, "icon": "chart", "bar": v, "value": f"+{v}%",
         "info": [text(f"{t} rose {v}% over the year.")]} for t, sym, v in rows]}]


def sector_table() -> list[dict]:
    """The 4-column table of sectoral indices the Webapp drew on 6 Dec (its columns and kinds), each row's details a
    1-year chart and a line: wider than a phone."""
    rows = [("Nifty Financial Services", 25340.55, 1.21, 14.82), ("Nifty IT", 38210.05, -0.83, -13.1),
            ("Nifty Pharma", 29840.55, -0.17, 31.32)]
    months = ["Dec 25", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec 26"]
    return [{"type": "table", "caption": "Nifty sectoral indices", "columns": [
        {"id": "idx", "label": "Index"}, {"id": "close", "label": "Last close", "kind": "number", "align": "right"},
        {"id": "d1", "label": "1-day %", "kind": "percent", "align": "right"},
        {"id": "y1", "label": "1-year %", "kind": "percent", "align": "right"}],
        "rows": [{"cells": {"idx": {"text": n}, "close": {"value": c},
                            "d1": {"value": d, "tone": "positive" if d > 0 else "negative"},
                            "y1": {"value": y, "tone": "positive" if y > 0 else "negative"}},
                  "info": [{"type": "chart", "kind": "line", "title": f"{n} · monthly closes", "x": months,
                            "series": [{"name": "Close", "data": [c * (0.8 + k / 60) for k in range(13)]}]},
                           text(f"{n} closed at {c}, {y}% over the year.")]}
                 for n, c, d, y in rows]}]


def narrow_table() -> list[dict]:
    """A 2-column structured table far narrower than a phone, its rows' details a chart: the details get the board."""
    t = sector_table()[0]
    t["columns"] = t["columns"][:1] + t["columns"][3:]
    return [t]


def cafe_tiles() -> list[dict]:
    """Three tiles with details, two to a row on a phone: the shape of a "cafes to try" board."""
    names = ["Third Wave Coffee", "Koshy's", "Vidyarthi Bhavan"]
    return [{"type": "tiles", "items": [
        {"title": n, "subtitle": "Worth the detour", "info": [text(f"{n}: order the filter coffee."), *kempty_info()]}
        for n in names]}]


def day_calendar() -> list[dict]:
    """A day's calendar whose events carry details, with a week strip: its middle column is narrow on a phone."""
    return [{"type": "calendar", "date": "2026-12-07", "events": [
        {"title": "Land at KIA", "start": "09:30", "info": kempty_info()},
        {"title": "Lunch and desk reset", "start": "13:00", "end": "14:30", "place": "Third Wave, Koramangala",
         "info": kempty_info()},
        {"title": "Cubbon Park loop", "start": "18:30", "info": kempty_info()}],
        "week": [{"date": f"2026-12-{d:02d}", "count": 1} for d in range(7, 14)]}]


def card_wall() -> list[dict]:
    """Cards with a long title, a status chip and tags, details on each: a narrow card's head row wraps (#111)."""
    return [{"type": "cards", "items": [
        {"title": f"Catalogue migration for the {n} storefront", "status": "At risk", "tags": ["ops", "q1"],
         "info": kempty_info()} for n in ("Bengaluru", "Lisbon")]}]


def chart_board() -> list[dict]:
    """A bar chart whose Q1 point carries far more details than a window can show."""
    long_rows = [[f"Region {n}", f"₹{n * 137:,}"] for n in range(1, 41)]
    return [{"type": "chart", "kind": "bar", "title": "Revenue", "x": ["Q1", "Q2", "Q3"],
             "series": [{"name": "Sales", "data": [10, 20, 30]}],
             "point_info": {"Q1": [
                 {"type": "table", "columns": ["Region", "Sales"], "rows": long_rows},
                 *[text(("A long note about the launch quarter. " * 12) + str(n)) for n in range(4)]]}}]


# One scenario = one board drawn at a width, with one ⓘ tapped (by its accessible name). `css` is injected after the
# real stylesheet (only the not-shipped control uses it); `chart` taps a chart column instead of an ⓘ.
SCENARIOS: list[dict] = []
for w in (600, 900):
    SCENARIOS.append({"id": f"panel-timeline-{w}", "width": w, "blocks": trip_board(), "mark": "Details: Kempty Falls"})
    SCENARIOS.append({"id": f"panel-list-{w}", "width": w, "blocks": trip_board(), "mark": "Details: Sagar Ratna"})
    # the last row sits low on the board: the panel is pushed up against the board's bottom edge
    SCENARIOS.append({"id": f"panel-edge-{w}", "width": w, "blocks": trip_board(), "mark": "Details: Café Tessera"})
for w in (320, 360):
    SCENARIOS.append({"id": f"peek-timeline-{w}", "width": w, "blocks": trip_board(), "mark": "Details: Kempty Falls"})
    SCENARIOS.append({"id": f"peek-list-{w}", "width": w, "blocks": trip_board(), "mark": "Details: Sagar Ratna"})
SCENARIOS += [
    {"id": "short-900", "width": 900, "blocks": short_board(), "mark": "Details: Ropeway"},
    {"id": "short-320", "width": 320, "blocks": short_board(), "mark": "Details: Ropeway"},
    {"id": "static-panel-900", "width": 900, "blocks": trip_board(), "mark": "Details: Kempty Falls",
     "css": ".hb-info-panel { position: static !important; }"},
    {"id": "chart-detail", "width": 600, "blocks": chart_board(), "chart": "Q1"},
    # A ranked list with bars and an ⓘ on every row, as narrow as a phone: the names keep their room.
    {"id": "ranked-320", "width": 320, "blocks": ranked_board(), "mark": "Details: Apollo Hospitals"},
    {"id": "ranked-360", "width": 360, "blocks": ranked_board(), "mark": "Details: Apollo Hospitals"},
    {"id": "ranked-900", "width": 900, "blocks": ranked_board(), "mark": "Details: Apollo Hospitals"},
    # A structured table wider than a phone, a row's details open (measured on 6 Dec in the Webapp: a 402px table in a
    # 324px card lost its last column, and the details were cut on the right).
    {"id": "table-320", "width": 320, "blocks": sector_table(), "mark": "Details: Nifty IT"},
    {"id": "table-360", "width": 360, "blocks": sector_table(), "mark": "Details: Nifty IT"},
    {"id": "table-narrow-360", "width": 360, "blocks": narrow_table(), "mark": "Details: Nifty IT"},
    # A grid that wraps, an item of its first row tapped (measured on 7 Dec in the Webapp: a tile's details opened after
    # the whole grid, under the next row, behind the composer).
    {"id": "tiles-360", "width": 360, "blocks": cafe_tiles(), "mark": "Details: Third Wave Coffee",
     "cells": ".hb-tiles > .hb-tile-cell"},
    # A card wall on a phone: the head row may wrap (#111), the ⓘ must stay at its end, beside the title.
    {"id": "cards-320", "width": 320, "blocks": card_wall(),
     "mark": "Details: Catalogue migration for the Lisbon storefront",
     "cells": ".hb-card-head .hb-card-title, .hb-card-head > .hb-info-mark"},
    # A calendar on a phone (measured on 7 Dec: the details opened in the 167px middle column, their place chip cut).
    {"id": "calendar-360", "width": 360, "blocks": day_calendar(), "mark": "Details: Land at KIA",
     "cells": ".hb-cal > .hb-cal-mid, .hb-cal > .hb-cal-week, .hb-cal"},
    # The chat around a board styles bare elements (Hermes's message prose gives a dt a top margin): measured in the
    # Webapp on 6 Dec, the facts' labels sat a margin below their values. These rules lose to any class rule.
    {"id": "host-prose-900", "width": 900, "blocks": trip_board(), "mark": "Details: Kempty Falls",
     "css": "dl dt { margin: 11.875px 0 0; } dl dd { margin: 0; padding-left: 19.5px; }"},
    {"id": "host-prose-320", "width": 320, "blocks": trip_board(), "mark": "Details: Kempty Falls",
     "css": "dl dt { margin: 11.875px 0 0; } dl dd { margin: 0; padding-left: 19.5px; }"},
]

HARNESS = r"""
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Blocks } from "@SRC@/core/Blocks";
import { readBlocks } from "@SRC@/core/readBlocks";
import css from "@SRC@/styles/index";

const SCENARIOS: any[] = @SCENARIOS@;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sheet = document.createElement("style");
sheet.textContent = css;
document.head.append(sheet);

type R = { l: number; t: number; w: number; h: number };
const rel = (el: Element, o: DOMRect): R => {
  const r = el.getBoundingClientRect();
  return { l: r.left - o.left, t: r.top - o.top, w: r.width, h: r.height };
};
const mid = (r: R) => ({ x: r.l + r.w / 2, y: r.t + r.h / 2 });

/** Every element of the board except what the details themselves draw, as board-relative rects, in DOM order. */
function snap(board: HTMLElement) {
  const o = board.getBoundingClientRect();
  const els = [...board.querySelectorAll("*")].filter((e) => !e.closest(".hb-info-panel, .hb-info-peek"));
  return { board: rel(board, o), els: els.map((e) => rel(e, o)) };
}

async function run(s: any) {
  const extra = document.createElement("style");
  extra.textContent = s.css ?? "";
  document.head.append(extra);
  const host = document.createElement("div");
  host.style.width = `${s.width}px`;
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(<Blocks blocks={readBlocks(s.blocks)} />));
  await sleep(300);
  const board = host.querySelector(".hb-blocks") as HTMLElement;
  const out: any = { id: s.id, view: { w: innerWidth, h: innerHeight } };
  out.before = snap(board);
  out.rows = [...board.querySelectorAll(".hb-list-row")].map((row) => {
    const part = (sel: string) => (row.querySelector(sel) as HTMLElement | null)?.getBoundingClientRect().width ?? null;
    const title = row.querySelector(".hb-list-title") as HTMLElement | null;
    return { body: part(".hb-list-body"), bar: part(".hb-list-bar"), value: part(".hb-list-value"),
      titleLines: title ? Math.round(title.getBoundingClientRect().height / 20) : 0,
      valueClipped: (() => { const v = row.querySelector(".hb-list-value") as HTMLElement | null;
        return v ? v.scrollWidth > v.clientWidth + 0.5 : false; })(),
      spill: row.scrollWidth > row.clientWidth + 0.5 };
  });
  if (s.chart) {
    const svg = board.querySelector("svg.hb-chart-svg") as SVGSVGElement;
    const label = [...svg.querySelectorAll("text.hb-chart-axis")].find((t) => t.textContent === s.chart)!;
    const a = label.getBoundingClientRect();
    const at = { bubbles: true, clientX: a.left + a.width / 2, clientY: svg.getBoundingClientRect().top + 60 };
    svg.dispatchEvent(new PointerEvent("pointerdown", at));
    await sleep(50);  // the pick (state) lands before the click reads it
    svg.dispatchEvent(new MouseEvent("click", at));
    await sleep(300);
    const dialog = document.querySelector(".hb-chart-detail") as HTMLElement | null;
    const card = dialog?.querySelector(".hb-chart-detail-card") as HTMLElement | undefined;
    out.detail = dialog && card ? {
      dialog: dialog.getBoundingClientRect().toJSON(), card: card.getBoundingClientRect().toJSON(),
      scrollH: card.scrollHeight, clientH: card.clientHeight, overflowY: getComputedStyle(card).overflowY,
    } : null;
  } else {
    const mark = [...board.querySelectorAll("button.hb-info-mark")]
      .find((b) => b.getAttribute("aria-label") === s.mark) as HTMLElement | undefined;
    out.marks = [...board.querySelectorAll("button.hb-info-mark")].map((b) => b.getAttribute("aria-label"));
    if (mark) {
      const o0 = board.getBoundingClientRect();
      out.mark = rel(mark, o0);
      mark.click();
      await sleep(300);
      const o = board.getBoundingClientRect();
      out.after = snap(board);
      out.markAfter = rel(mark, o);
      out.expanded = mark.getAttribute("aria-expanded");
      const panel = board.querySelector(".hb-info-panel") as HTMLElement | null;
      if (panel) {
        const notch = panel.querySelector(".hb-info-panel-notch") as HTMLElement;
        out.panel = { ...rel(panel, o), side: panel.dataset.side ?? null, position: getComputedStyle(panel).position,
          notch: rel(notch, o), scrollH: panel.scrollHeight, clientH: panel.clientHeight };
      }
      const peek = board.querySelector(".hb-info-peek") as HTMLElement | null;
      if (peek) {
        const cs = getComputedStyle(peek);
        const pr = peek.getBoundingClientRect();
        const spill = [...peek.querySelectorAll("*")].filter((e) => {
          const r = e.getBoundingClientRect();
          if (!r.width && !r.height) return false;  // display: contents draws no box of its own
          return r.right > pr.right + 0.5 || r.left < pr.left - 0.5;
        }).map((e) => `${e.tagName}.${(e as HTMLElement).className}`);
        // The column the peek joins: a flex or grid column adds its row gap between the peek and its neighbour.
        const pcs = getComputedStyle(peek.parentElement!);
        const stacked = /flex|grid/.test(pcs.display) && peek.parentElement!.children.length > 1;
        out.gap = stacked ? parseFloat(pcs.rowGap) || 0 : 0;
        out.peek = { ...rel(peek, o), position: cs.position, marginTop: parseFloat(cs.marginTop),
          marginBottom: parseFloat(cs.marginBottom), notch: rel(peek.querySelector(".hb-info-peek-notch")!, o), spill };
      }
      if (s.cells) out.cells = [...board.querySelectorAll(s.cells)].map((e) => rel(e, o));
      const open = (panel ?? peek) as HTMLElement | null;
      out.facts = open ? [...open.querySelectorAll(".hb-info-fact")].map((f) => {
        const dt = f.querySelector("dt")!.getBoundingClientRect();
        const dd = f.querySelector("dd")!.getBoundingClientRect();
        return { dt: dt.top, dd: dd.top, ddPad: getComputedStyle(f.querySelector("dd")!).paddingLeft };
      }) : [];
      const x = board.querySelector(".hb-table-x") as HTMLElement | null;
      if (x && peek) {
        const inView = () => {
          const v = x.getBoundingClientRect();
          const p = peek.getBoundingClientRect();
          const first = x.querySelector("tbody td.hb-table-sticky-first")!.getBoundingClientRect();
          return { peekL: p.left - v.left, peekR: v.right - p.right, firstL: first.left - v.left };
        };
        const card = x.closest(".hb-table-card")!.getBoundingClientRect();
        const table = x.querySelector("table")!.getBoundingClientRect();
        out.table = { card: card.width, table: table.width, client: x.clientWidth, scroll: x.scrollWidth,
          start: inView() } as any;
        x.scrollLeft = x.scrollWidth;
        await sleep(100);
        out.table.scrolled = x.scrollLeft;
        out.table.end = inView();
        const lastHead = [...x.querySelectorAll("thead th")].pop()!.getBoundingClientRect();
        out.table.lastHeadR = x.getBoundingClientRect().right - lastHead.right;
      }
      out.overflow = { boardScroll: board.scrollWidth, boardClient: board.clientWidth,
        pageScroll: document.documentElement.scrollWidth, view: innerWidth };
    }
  }
  root.unmount();
  host.remove();
  extra.remove();
  return out;
}

(async () => {
  const results: any[] = [];
  for (const s of SCENARIOS) {
    try { results.push(await run(s)); } catch (e) { results.push({ id: s.id, error: String(e) }); }
  }
  document.getElementById("out")!.textContent = JSON.stringify(results);
})();
"""


def _bundle(work: Path) -> str:
    entry = HARNESS.replace("@SRC@", str(SRC)).replace("@SCENARIOS@", json.dumps(SCENARIOS))
    proc = subprocess.run(
        [str(ESBUILD), "--bundle", "--format=iife", "--jsx=automatic", "--target=es2022", "--loader:.css=text",
         "--define:process.env.NODE_ENV=\"production\"", "--sourcefile=harness.tsx",
         "--loader=tsx", f"--outfile={work / 'harness.js'}", "--log-level=error"],
        input=entry, cwd=ROOT / "web", capture_output=True, text=True, timeout=120,
    )
    assert proc.returncode == 0, f"esbuild failed: {proc.stderr[-1500:]}"
    return (work / "harness.js").read_text()


@pytest.fixture(scope="module")
def runs() -> dict[str, dict]:
    if CHROME is None:
        pytest.skip("no Chrome/Chromium binary on this machine")
    if not ESBUILD.exists():
        pytest.skip("web/node_modules is not installed (esbuild missing)")
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        script = _bundle(work).replace("</script", "<\\/script")
        page = work / "probe.html"
        page.write_text(
            "<!doctype html><html><head><meta charset='utf-8'></head><body style='margin:0'>"
            f"<pre id='out' style='display:none'></pre><script>{script}</script></body></html>")
        profile = work / "profile"
        profile.mkdir()
        cmd = [
            CHROME, "--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars",
            "--force-device-scale-factor=1", "--force-prefers-reduced-motion",
            f"--window-size={WINDOW_W},{WINDOW_H}", f"--user-data-dir={profile}",
            "--virtual-time-budget=60000", "--dump-dom", f"file://{page}",
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
        m = re.search(r"<pre id=\"out\"[^>]*>(.*?)</pre>", proc.stdout, re.S)
        assert m and m.group(1).strip(), f"probe never reported; chrome said: {proc.stderr[-600:]}"
        results = json.loads(html.unescape(m.group(1)))
    out = {r["id"]: r for r in results}
    for r in results:
        assert "error" not in r, (r["id"], r["error"])
    return out


def near(a: float, b: float, tol: float = 0.5) -> bool:
    return abs(a - b) <= tol


def opened(r: dict) -> dict:
    assert r.get("mark") and r.get("expanded") == "true", (
        f"{r['id']}: the ⓘ was not found or did not open ({r.get('marks')})")
    return r


def moved(r: dict) -> list[int]:
    """Indexes of board elements whose rect differs between closed and open."""
    return [i for i, (a, b) in enumerate(zip(r["before"]["els"], r["after"]["els"], strict=True))
            if any(not near(a[k], b[k], 0.01) for k in ("l", "t", "w", "h"))]


PANELS = [f"panel-{kind}-{w}" for kind in ("timeline", "list", "edge") for w in (600, 900)]
PEEKS = [f"peek-{kind}-{w}" for kind in ("timeline", "list") for w in (320, 360)]


class TestFactsInTheHostChat:
    """Each fact's label sits on its value's line, even when the chat's own styles give a bare dt a margin."""

    @pytest.mark.parametrize("sid", ["host-prose-900", "host-prose-320"])
    def test_each_label_sits_level_with_its_value(self, runs, sid):
        r = opened(runs[sid])
        assert r["facts"], f"{sid}: the details drew no facts"
        off = [(round(f["dt"], 1), round(f["dd"], 1)) for f in r["facts"] if not near(f["dt"], f["dd"])]
        assert not off, f"{sid}: labels off their values (dt top, dd top): {off}"
        assert {f["ddPad"] for f in r["facts"]} == {"0px"}, f"{sid}: the chat's dd indent reached the values"


class TestPanelOnWideBoards:
    """At 600px and 900px, details float inside the board and nothing on the board moves."""

    @pytest.mark.parametrize("sid", PANELS)
    def test_the_panel_lies_inside_the_board(self, runs, sid):
        r = opened(runs[sid])
        p, b = r["panel"], r["after"]["board"]
        assert p["position"] == "absolute", p
        assert p["l"] >= INSET - 0.5 and p["t"] >= INSET - 0.5, p
        assert p["l"] + p["w"] <= b["w"] - INSET + 0.5, (p, b)
        assert p["t"] + p["h"] <= b["h"] - INSET + 0.5, (p, b)  # the edge boards push it against the foot: 8px clear
        assert p["w"] in (340.0, 480.0), p  # the shipped panel widths

    @pytest.mark.parametrize("sid", PANELS)
    def test_nothing_on_the_board_moves_when_it_opens(self, runs, sid):
        r = opened(runs[sid])
        assert len(r["before"]["els"]) == len(r["after"]["els"]) > 30  # a real board, compared element for element
        assert moved(r) == [], [(i, r["before"]["els"][i], r["after"]["els"][i]) for i in moved(r)][:3]
        assert r["after"]["board"] == pytest.approx(r["before"]["board"], abs=0.01)

    @pytest.mark.parametrize("sid", PANELS)
    def test_it_points_at_its_mark(self, runs, sid):
        r = opened(runs[sid])
        p, side, mk = r["panel"], r["panel"]["side"], r["markAfter"]
        n, (mx, my) = p["notch"], (mk["l"] + mk["w"] / 2, mk["t"] + mk["h"] / 2)
        assert side in ("right", "left"), side  # both boards are tall enough for a side placement
        assert near(n["t"] + n["h"] / 2, my, 4.0), (n, my)  # the notch sits level with the mark (along the edge)
        edge = p["l"] if side == "right" else p["l"] + p["w"]
        assert near(n["l"] + n["w"] / 2, edge, 1.5), (n, edge)  # and on the edge that faces it
        assert (p["l"] > mx) if side == "right" else (p["l"] + p["w"] < mx), (p, mx)

    def test_the_edge_margin_is_reported(self, runs):
        # The panel keeps 8px from the board's edges: where the board's edge pushes it back (the edge boards) it
        # sits exactly 8px clear; this prints what the gaps are.
        lines = []
        for sid in PANELS:
            p, b = runs[sid]["panel"], runs[sid]["after"]["board"]
            lines.append(f"{sid}: side={p['side']} left={p['l']:.1f} top={p['t']:.1f} "
                         f"right-gap={b['w'] - p['l'] - p['w']:.1f} bottom-gap={b['h'] - p['t'] - p['h']:.1f} "
                         f"size={p['w']:.0f}x{p['h']:.0f} board={b['w']:.0f}x{b['h']:.0f}")
        print("\n" + "\n".join(lines))
        for sid in ("panel-edge-600", "panel-edge-900"):
            p, b = runs[sid]["panel"], runs[sid]["after"]["board"]
            assert near(b["h"] - p["t"] - p["h"], INSET, 0.5), (sid, p, b)  # pushed against the foot, 8px clear


class TestPeekOnNarrowBoards:
    """At 320px and 360px, details open in the flow under their item and the board simply grows."""

    @pytest.mark.parametrize("sid", PEEKS)
    def test_it_is_a_peek_in_the_flow_and_no_panel(self, runs, sid):
        r = opened(runs[sid])
        assert "panel" not in r
        assert r["peek"]["position"] == "relative", r["peek"]
        assert r["peek"]["t"] > r["mark"]["t"], (r["peek"], r["mark"])  # under its item, not floating over it

    @pytest.mark.parametrize("sid", PEEKS)
    def test_it_fits_the_board_with_nothing_overflowing_sideways(self, runs, sid):
        r = opened(runs[sid])
        pk, b = r["peek"], r["after"]["board"]
        assert pk["w"] <= b["w"] + 0.5, (pk, b)
        assert pk["l"] >= -0.5 and pk["l"] + pk["w"] <= b["w"] + 0.5, (pk, b)
        assert pk["spill"] == [], pk["spill"]  # nothing inside the peek leaves it sideways
        o = r["overflow"]
        assert o["boardScroll"] <= o["boardClient"], o
        assert o["pageScroll"] <= o["view"], o

    @pytest.mark.parametrize("sid", PEEKS)
    def test_the_board_grows_by_exactly_the_peek(self, runs, sid):
        r = opened(runs[sid])
        pk = r["peek"]
        grown = r["after"]["board"]["h"] - r["before"]["board"]["h"]
        # Its whole box: its height and the gaps it keeps around itself (each item's own sheet sets them: a stop's
        # peek keeps 14px below it, a row's 4px above and 10px below, a block corner's 10px above), plus the one
        # row gap a flex column (a list card's 8px) puts between its children when it gains one.
        assert near(grown, pk["h"] + pk["marginTop"] + pk["marginBottom"] + r["gap"], 0.5), (grown, pk, r["gap"])
        assert near(r["after"]["board"]["w"], r["before"]["board"]["w"], 0.01)

    @pytest.mark.parametrize("sid", PEEKS)
    def test_blocks_above_the_item_stay_put(self, runs, sid):
        r = opened(runs[sid])
        edge = r["mark"]["t"]
        for i, (a, b) in enumerate(zip(r["before"]["els"], r["after"]["els"], strict=True)):
            if a["t"] + a["h"] <= edge:  # wholly above the ⓘ
                assert all(near(a[k], b[k], 0.01) for k in ("l", "t", "w", "h")), (i, a, b)


class TestShortBoardFallsBackToPeek:
    def test_a_lone_callout_on_a_wide_board_peeks(self, runs):
        r = opened(runs["short-900"])
        assert r["after"]["board"]["w"] == pytest.approx(900.0, abs=0.01)
        assert "panel" not in r, r.get("panel")  # no room for a panel on a board this short
        pk, b = r["peek"], r["after"]["board"]
        assert pk["position"] == "relative"
        assert pk["l"] >= -0.5 and pk["l"] + pk["w"] <= b["w"] + 0.5, (pk, b)
        grown = b["h"] - r["before"]["board"]["h"]
        assert near(grown, pk["h"] + pk["marginTop"] + pk["marginBottom"] + r["gap"], 0.5), (grown, pk, r["gap"])
        assert r["overflow"]["boardScroll"] <= r["overflow"]["boardClient"]
        assert r["overflow"]["pageScroll"] <= r["overflow"]["view"]


class TestNotShippedControl:
    """A panel that forgot to leave the flow shifts the board; the shipped one does not, so checks tell them apart."""

    def test_a_static_panel_grows_the_board(self, runs):
        r = opened(runs["static-panel-900"])
        assert r["panel"]["position"] == "static", r.get("panel")
        grown = r["after"]["board"]["h"] - r["before"]["board"]["h"]
        assert grown > 150.0, grown  # the panel's whole height joined the column
        # Nothing above it moved, so "nothing on the board moves" alone can't tell it from the shipped panel: the
        # growth above is the check that does.
        assert moved(r) == [], moved(r)
        shipped = opened(runs["panel-timeline-900"])
        assert near(shipped["after"]["board"]["h"], shipped["before"]["board"]["h"], 0.01)  # the shipped one: zero

    def test_the_static_panel_fails_the_inside_check(self, runs):
        r = opened(runs["static-panel-900"])
        p = r["panel"]
        # It is no longer where the placement put it: it sits at the foot of the column, so the board's own
        # height now includes it (the shipped check, "inside the board", could not tell without the growth above).
        assert p["t"] > r["before"]["board"]["h"] - 1.0, (p, r["before"]["board"])


class TestStructuredTableOnAPhone:
    """(7) A table wider than a phone scrolls sideways in its card; a row's details stay as wide as the part in view."""

    @pytest.mark.parametrize("sid", ["table-320", "table-360"])
    def test_the_table_scrolls_sideways_and_its_last_column_can_be_reached(self, runs, sid):
        t = runs[sid]["table"]
        assert t["table"] > t["client"] + 1, t  # wider than the card: it must scroll, not shrink
        assert t["scroll"] > t["client"] and t["scrolled"] > 0, t
        assert -0.5 <= t["lastHeadR"] <= 0.5 + 1, t  # scrolled to the end, the last column sits at the right edge

    @pytest.mark.parametrize("sid", ["table-320", "table-360"])
    @pytest.mark.parametrize("at", ["start", "end"])
    def test_the_open_details_fit_the_part_in_view(self, runs, sid, at):
        v = runs[sid]["table"][at]
        assert near(v["peekL"], 8.0, 1.0) and near(v["peekR"], 8.0, 1.0), (at, v)
        assert near(v["firstL"], 0.0, 0.5), (at, v)  # the first column (with the ⓘ) stays at the left edge
        assert runs[sid]["peek"]["spill"] == [], runs[sid]["peek"]["spill"]

    def test_a_narrow_tables_details_take_the_boards_width(self, runs):
        r = runs["table-narrow-360"]
        t = r["table"]
        assert t["scroll"] <= t["client"], t  # it fits: no sideways scroll
        assert r["peek"]["w"] >= r["after"]["board"]["w"] - 2 * 8 - 2 * 8 - 1, (r["peek"], r["after"]["board"])

    @pytest.mark.parametrize("sid", ["table-320", "table-360", "table-narrow-360"])
    def test_nothing_spills_out_of_the_board(self, runs, sid):
        o = runs[sid]["overflow"]
        assert o["boardScroll"] <= o["boardClient"] + 0.5, o


class TestRankedListOnAPhone:
    """A ranked list with bars and an ⓘ per row: in a narrow list the bars go and the value takes its natural width, so
    the names keep their room (measured on 6 Dec in the Webapp: a 390px phone left "Apollo Hospitals" 0px, one letter
    a line)."""

    @pytest.mark.parametrize("sid", ["ranked-320", "ranked-360"])
    def test_the_names_keep_their_room(self, runs, sid):
        rows = runs[sid]["rows"]
        assert len(rows) == 5, rows
        for r in rows:
            assert r["body"] >= 95.5, (sid, r)
            assert r["titleLines"] <= 2, (sid, r)  # "Kotak Mahindra Bank" wraps once at most
            assert not r["spill"], (sid, r)

    @pytest.mark.parametrize("sid", ["ranked-320", "ranked-360"])
    def test_the_value_still_reads_in_full(self, runs, sid):
        assert not any(r["valueClipped"] for r in runs[sid]["rows"]), runs[sid]["rows"]

    def test_a_wide_list_keeps_its_bars_and_value_column(self, runs):
        rows = runs["ranked-900"]["rows"]
        assert {round(r["bar"]) for r in rows} == {64}, rows
        assert {round(r["value"]) for r in rows} == {104}, rows  # 6.5rem: every track starts at the same x


class TestGridAndCalendarDetailsOnAPhone:
    """An item's details in a grid that wraps open as a row right after the item's own row, not after the whole grid;
    a calendar's take a full-width row of the card, not its narrow middle column."""

    def test_a_tiles_details_follow_its_row(self, runs):
        r = opened(runs["tiles-360"])
        first, second, third = r["cells"]
        p = r["peek"]
        assert near(first["t"], second["t"]) and second["l"] > first["l"], r["cells"]  # the tapped row stays whole
        assert p["t"] >= first["t"] + first["h"] and p["t"] - (first["t"] + first["h"]) <= 12.5, (p, first)
        assert third["t"] >= p["t"] + p["h"], (p, third)  # the next row goes under the details
        assert near(p["l"], first["l"]) and near(p["l"] + p["w"], second["l"] + second["w"]), (p, r["cells"])
        assert not p["spill"], p["spill"]

    def test_a_calendars_details_take_the_cards_width(self, runs):
        r = opened(runs["calendar-360"])
        card, middle, week = r["cells"]
        p = r["peek"]
        assert p["w"] > middle["w"] + 40, (p, middle)
        assert p["l"] < middle["l"] and p["l"] + p["w"] <= card["l"] + card["w"], (p, card)
        assert p["t"] >= middle["t"] + middle["h"], (p, middle)
        assert not p["spill"], p["spill"]

    def test_a_narrow_cards_mark_stays_beside_its_title(self, runs):
        r = opened(runs["cards-320"])
        title, mark = r["cells"][2], r["cells"][3]  # the second card, whose details are open
        assert mark["t"] < title["t"] + title["h"] and mark["t"] + mark["h"] > title["t"], (title, mark)
        assert mark["l"] >= title["l"] + title["w"] - 0.5, (title, mark)
        assert not r["peek"]["spill"], r["peek"]["spill"]

    @pytest.mark.parametrize("sid", ["tiles-360", "calendar-360", "cards-320"])
    def test_the_notch_sits_under_the_mark(self, runs, sid):
        r = opened(runs[sid])
        n, mk = r["peek"]["notch"], r["markAfter"]
        assert near(n["l"] + n["w"] / 2, mk["l"] + mk["w"] / 2, 2.0), (sid, n, mk)


class TestNotches:
    """The peek's notch is measured against the ⓘ it points at, for the three places a peek opens from."""

    @pytest.mark.parametrize("sid", [*PEEKS, "short-320"])
    def test_the_peeks_notch_sits_under_its_mark(self, runs, sid):
        r = opened(runs[sid])
        n, mk = r["peek"]["notch"], r["markAfter"]
        assert near(n["l"] + n["w"] / 2, mk["l"] + mk["w"] / 2, 2.0), (sid, n, mk)


class TestChartDetailScrolls:
    def test_long_point_details_scroll_inside_a_card_that_fits_the_window(self, runs):
        r = runs["chart-detail"]
        d = r["detail"]
        assert d, "the chart column did not open its detail"
        vh = r["view"]["h"]
        assert d["dialog"]["height"] == pytest.approx(vh, abs=1.0)
        assert d["card"]["height"] <= vh + 0.5, (d["card"], vh)
        assert d["card"]["top"] >= -0.5 and d["card"]["bottom"] <= vh + 0.5, (d["card"], vh)
        assert d["overflowY"] == "auto"
        assert d["scrollH"] > d["clientH"] + 100, d  # there really was more than a window of details
