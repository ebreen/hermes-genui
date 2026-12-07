// Placement of the ⓘ on timeline stops, list rows, structured table rows, Up next cards, tiles, cards, tasks,
// checklist items, kpi tiles, photos, calendar events and block corners (spec section 6).
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Blocks } from "../Blocks";
import { readBlocks } from "../readBlocks";
import { BlockActions, type SendResult } from "../../host/actions";
import upnextCss from "../../blocks/upnext/upnext.css?raw";
import { withStyles } from "../testing";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const text = (t: string) => ({ type: "text", text: t });
const send = vi.fn(async () => "sent" as SendResult);
const fill = vi.fn();
beforeEach(() => { send.mockClear(); fill.mockClear(); });
const draw = (blocks: unknown[]) => render(
  <BlockActions.Provider value={{ send, fill }}><Blocks blocks={readBlocks(blocks)} /></BlockActions.Provider>,
);
const marks = () => screen.queryAllByRole("button", { name: /^Details(: |$)/ });
const regions = () => screen.queryAllByRole("region", { name: /^Details(: |$)/ });
// The markup with React's useId ids ("_r_2_") made one placeholder: the number counts every id drawn before in the
// file, so a snapshot holding it fails when its test runs alone. Ids that point at each other share the placeholder.
const stable = (c: Element) => c.innerHTML.replace(/_r_[0-9a-z]+_/g, "_id_");

describe("items without details draw as before", () => {
  // Captured from the code before placement existed.
  it("timeline", () => {
    expect(draw([{ type: "timeline", title: "Day 1", groups: [{ label: "Sat", items: [
      { time: "10:00", title: "Kempty Falls", place: "Kempty Falls Road", note: "Go early", icon: "pin" },
      { time: "13:00", title: "Lunch" },
    ] }] }]).container.innerHTML).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-card hb-timeline"><div class="hb-card-title">Day 1</div><div class="hb-timeline-group"><span class="hb-chip hb-chip-soft">Sat</span><div class="hb-stop"><span class="hb-stop-time">10:00</span><span class="hb-stop-rail"><span class="hb-stop-dot"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"></path><circle cx="12" cy="10" r="2.2"></circle></svg></span><span class="hb-stop-line"></span></span><div class="hb-stop-body hb-stop-body-gap"><div class="hb-stop-title">Kempty Falls</div><div class="hb-stop-place"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"></path><circle cx="12" cy="10" r="2.2"></circle></svg>Kempty Falls Road</div><div class="hb-stop-note">Go early</div></div></div><div class="hb-stop"><span class="hb-stop-time">13:00</span><span class="hb-stop-rail"><span class="hb-stop-dot"><span class="hb-stop-pip"></span></span></span><div class="hb-stop-body"><div class="hb-stop-title">Lunch</div></div></div></div></div></div></div>"`);
  });

  it("list", () => {
    expect(draw([{ type: "list", ranked: true, items: [
      { title: "Plain", subtitle: "a row", value: "1" },
      { title: "Sends", run: "Tell me more", value: "2" },
      { title: "Links", url: "https://example.com/x", bar: 4 },
    ] }]).container.innerHTML).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-card hb-list hb-list-bars"><div class="hb-list-row"><span class="hb-list-rank">1</span><span class="hb-list-body"><span class="hb-list-title">Plain</span><span class="hb-list-subtitle">a row</span></span><span class="hb-list-tail"><span class="hb-list-value">1</span></span></div><button type="button" class="hb-list-row hb-list-link hb-list-button" title="Tell me more"><span class="hb-list-rank">2</span><span class="hb-list-body"><span class="hb-list-title">Sends</span></span><span class="hb-list-tail"><span class="hb-list-value">2</span></span><svg class="hb-list-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"></path></svg></button><a class="hb-list-row hb-list-link" href="https://example.com/x" target="_blank" rel="noreferrer"><span class="hb-list-rank">3</span><span class="hb-list-body"><span class="hb-list-title">Links</span></span><span class="hb-list-tail"><span class="hb-list-bar" aria-hidden="true"><span class="hb-list-bar-fill" style="width: 100%;"></span></span><span class="hb-list-value">4</span></span><svg class="hb-list-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"></path></svg></a></div></div></div>"`);
  });

  it("structured table, plain and interactive", () => {
    const columns = [{ id: "shop", label: "Shop" }, { id: "spend", label: "Spend", kind: "currency", unit: "$" }];
    const rows = [{ shop: "A", spend: 1200 }, { shop: "B", spend: 1800 }];
    expect(draw([{ type: "table", caption: "Spend", columns, rows }]).container.innerHTML).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-card hb-table-card hb-table hb-table-structured"><div class="hb-table-x"><table class="hb-table-grid"><caption class="hb-table-caption">Spend</caption><thead><tr><th scope="col">Shop</th><th scope="col">Spend</th></tr></thead><tbody><tr><td><span>A</span></td><td><span>$1,200</span></td></tr><tr><td><span>B</span></td><td><span>$1,800</span></td></tr></tbody></table></div></div></div></div>"`);
    cleanup();
    expect(draw([{ type: "table", caption: "Spend", interactive: true, columns, rows }]).container.innerHTML)
      .toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-card hb-table-card hb-table hb-table-structured hb-table-interactive"><div class="hb-table-x"><table class="hb-table-grid"><caption class="hb-table-caption">Spend</caption><thead><tr><th class="hb-pick" scope="col" aria-label="Select"></th><th scope="col">Shop</th><th scope="col">Spend</th></tr></thead><tbody><tr><td class="hb-pick"><input aria-label="Select row A" type="checkbox"></td><td><span>A</span></td><td><span>$1,200</span></td></tr><tr><td class="hb-pick"><input aria-label="Select row B" type="checkbox"></td><td><span>B</span></td><td><span>$1,800</span></td></tr></tbody></table></div><div class="hb-table-tools"><input placeholder="Filter rows" aria-label="Filter rows" type="search" value=""><button type="button" class="hb-pill hb-table-send" title="Tick a row, then send it" aria-label="Select a row to send to the chat" disabled=""><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"></path></svg><span class="hb-pill-label">Select</span></button></div><div class="hb-table-status" role="status" aria-live="polite"></div></div></div></div>"`);
  });
});

// Items without details, captured from the code before the second half of placement existed.
describe("items without details draw as before (second half)", () => {
  it("upnext", () => {
    expect(draw([{ type: "upnext", title: "Soon", items: [
      { date: "2026-12-10", title: "Flight to Pune", kind: "travel", source: "mail", time: "09:30" },
      { date: "2026-12-12", title: "Dentist", state: "soon", stateText: "In 2 days" },
    ] }]).container.innerHTML).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-up"><div class="hb-up-heading">Soon</div><div class="hb-up-row"><button type="button" class="hb-up-card" style="--ka: #d8edff; --kb: #ffe6cc; --kda: #173a63; --kdb: #5b3a24;"><span class="hb-up-top"><span><span class="hb-up-weekday">Thu<span class="hb-up-source" title="From mail"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16v12H4z"></path><path d="m4 7 8 6 8-6"></path></svg></span></span><span class="hb-up-day">10</span></span><svg width="56" height="56" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="r0a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"></stop><stop offset="1" stop-color="#dfe3ee"></stop></linearGradient><linearGradient id="r0teal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fd3c4"></stop><stop offset="1" stop-color="#2a8fb0"></stop></linearGradient><linearGradient id="r0metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f6fa"></stop><stop offset=".5" stop-color="#b9c1cf"></stop><stop offset="1" stop-color="#7f8898"></stop></linearGradient><linearGradient id="r0navy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a6ad8"></stop><stop offset="1" stop-color="#2f3a8f"></stop></linearGradient><linearGradient id="r0pink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb6c8"></stop><stop offset="1" stop-color="#f07a9b"></stop></linearGradient><linearGradient id="r0cream" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6e6"></stop><stop offset="1" stop-color="#f6dcb8"></stop></linearGradient><linearGradient id="r0gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe08a"></stop><stop offset="1" stop-color="#f2a33a"></stop></linearGradient><linearGradient id="r0sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7cc4ff"></stop><stop offset="1" stop-color="#3f7de0"></stop></linearGradient><linearGradient id="r0violet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b7a3ff"></stop><stop offset="1" stop-color="#6f5ae6"></stop></linearGradient><linearGradient id="r0green" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8be0a4"></stop><stop offset="1" stop-color="#2fae86"></stop></linearGradient><linearGradient id="r0kraft" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9c592"></stop><stop offset="1" stop-color="#c08a52"></stop></linearGradient><linearGradient id="r0coral" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb08a"></stop><stop offset="1" stop-color="#f0636b"></stop></linearGradient></defs><ellipse cx="60" cy="108" rx="34" ry="5" fill="rgba(40,30,60,.12)"></ellipse><g><path d="M20 86 a14 14 0 0 1 22 -12 a18 18 0 0 1 34 4 a12 12 0 0 1 4 24 H26 a12 12 0 0 1 -6 -16 z" fill="#ffffff" opacity=".95"></path><g transform="rotate(-18 60 46)"><path d="M14 50 C40 44 80 44 104 48 C110 50 110 54 104 56 C80 60 40 60 14 54 Z" fill="url(#r0sky)"></path><path d="M54 50 L40 24 L50 24 L74 50 Z M54 56 L44 76 L54 76 L72 56 Z" fill="#2f63c4"></path><path d="M18 50 L10 38 L18 38 L28 50 Z" fill="#2f63c4"></path><circle cx="66" cy="50" r="2" fill="#fff"></circle><circle cx="74" cy="50" r="2" fill="#fff"></circle><circle cx="82" cy="50" r="2" fill="#fff"></circle><circle cx="90" cy="50" r="2" fill="#fff"></circle></g></g></svg></span><span class="hb-up-title">Flight to Pune</span><span class="hb-up-meta">09:30</span></button><button type="button" class="hb-up-card" style="--ka: #eef0f6; --kb: #e5e0f5; --kda: #2a2d3e; --kdb: #332c4a;"><span class="hb-up-top"><span><span class="hb-up-weekday">Sat</span><span class="hb-up-day">12</span></span><svg width="56" height="56" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="r1a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"></stop><stop offset="1" stop-color="#dfe3ee"></stop></linearGradient><linearGradient id="r1teal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fd3c4"></stop><stop offset="1" stop-color="#2a8fb0"></stop></linearGradient><linearGradient id="r1metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f6fa"></stop><stop offset=".5" stop-color="#b9c1cf"></stop><stop offset="1" stop-color="#7f8898"></stop></linearGradient><linearGradient id="r1navy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a6ad8"></stop><stop offset="1" stop-color="#2f3a8f"></stop></linearGradient><linearGradient id="r1pink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb6c8"></stop><stop offset="1" stop-color="#f07a9b"></stop></linearGradient><linearGradient id="r1cream" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6e6"></stop><stop offset="1" stop-color="#f6dcb8"></stop></linearGradient><linearGradient id="r1gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe08a"></stop><stop offset="1" stop-color="#f2a33a"></stop></linearGradient><linearGradient id="r1sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7cc4ff"></stop><stop offset="1" stop-color="#3f7de0"></stop></linearGradient><linearGradient id="r1violet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b7a3ff"></stop><stop offset="1" stop-color="#6f5ae6"></stop></linearGradient><linearGradient id="r1green" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8be0a4"></stop><stop offset="1" stop-color="#2fae86"></stop></linearGradient><linearGradient id="r1kraft" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9c592"></stop><stop offset="1" stop-color="#c08a52"></stop></linearGradient><linearGradient id="r1coral" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb08a"></stop><stop offset="1" stop-color="#f0636b"></stop></linearGradient></defs><ellipse cx="60" cy="108" rx="34" ry="5" fill="rgba(40,30,60,.12)"></ellipse><g><rect x="22" y="24" width="76" height="74" rx="14" fill="#fff" stroke="#e1e4ef"></rect><path d="M22 38 a14 14 0 0 1 14 -14 h48 a14 14 0 0 1 14 14 v8 h-76 z" fill="url(#r1coral)"></path><rect x="38" y="16" width="6" height="16" rx="3" fill="#8a91a6"></rect><rect x="76" y="16" width="6" height="16" rx="3" fill="#8a91a6"></rect><rect x="34" y="56" width="8" height="6" rx="2" fill="#d8dceb"></rect><rect x="48" y="56" width="8" height="6" rx="2" fill="#d8dceb"></rect><rect x="62" y="56" width="8" height="6" rx="2" fill="#d8dceb"></rect><rect x="76" y="56" width="8" height="6" rx="2" fill="#d8dceb"></rect><rect x="34" y="68" width="8" height="6" rx="2" fill="#d8dceb"></rect><rect x="48" y="68" width="8" height="6" rx="2" fill="#d8dceb"></rect><rect x="62" y="68" width="8" height="6" rx="2" fill="#f0636b"></rect><rect x="76" y="68" width="8" height="6" rx="2" fill="#d8dceb"></rect><rect x="34" y="80" width="8" height="6" rx="2" fill="#d8dceb"></rect><rect x="48" y="80" width="8" height="6" rx="2" fill="#d8dceb"></rect><rect x="62" y="80" width="8" height="6" rx="2" fill="#d8dceb"></rect><rect x="76" y="80" width="8" height="6" rx="2" fill="#d8dceb"></rect></g></svg></span><span class="hb-up-title">Dentist</span><span class="hb-up-state hb-up-state-soon">In 2 days</span></button></div></div></div></div>"`);
  });

  it("tiles", () => {
    expect(draw([{ type: "tiles", items: [
      { title: "Sends", run: "Add it" },
      { title: "Fills", ask: "Add that", subtitle: "A reason", icon: "pin" },
      { title: "Static" },
    ] }]).container.innerHTML).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-tiles"><button type="button" class="hb-tile" title="Add it" style="background: linear-gradient(140deg, var(--hb-chart-1), color-mix(in srgb, var(--hb-chart-1) 55%, #140c24));"><span class="hb-tile-text"><span class="hb-tile-title">Sends</span></span></button><button type="button" class="hb-tile" style="background: linear-gradient(140deg, var(--hb-chart-4), color-mix(in srgb, var(--hb-chart-4) 55%, #140c24));"><span class="hb-tile-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"></path><circle cx="12" cy="10" r="2.2"></circle></svg></span><span class="hb-tile-text"><span class="hb-tile-title">Fills</span><span class="hb-tile-subtitle">A reason</span></span></button><div class="hb-tile hb-tile-static" style="background: linear-gradient(140deg, var(--hb-chart-8), color-mix(in srgb, var(--hb-chart-8) 55%, #140c24));"><span class="hb-tile-text"><span class="hb-tile-title">Static</span></span></div></div></div></div>"`);
  });

  it("cards, plain and in shelves", () => {
    const card = { title: "Atlas", status: "active", tags: ["a"], owner: "Sam", freshness: "today",
      action: { label: "Open", run: "Open Atlas" }, secondary: { label: "Site", url: "https://example.com" } };
    expect(draw([{ type: "cards", items: [card, { title: "Bare" }] }]).container.innerHTML).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-cards hb-cards-auto"><article class="hb-card" aria-label="Atlas, active, a"><header class="hb-card-head"><div class="hb-card-titles"><h3 class="hb-card-title">Atlas</h3></div><span class="hb-card-chip hb-tone-good">active</span><ul class="hb-card-tags" aria-label="tags"><li class="hb-card-tag">a</li></ul></header><dl class="hb-card-facts"><div><dt>owner</dt><dd>Sam</dd></div></dl><footer class="hb-card-foot"><span class="hb-card-fresh">today</span><span class="hb-card-acts"><button type="button" class="hb-card-action">Open</button><a class="hb-card-secondary" href="https://example.com" target="_blank" rel="noreferrer">Site</a></span></footer></article><article class="hb-card" aria-label="Bare"><header class="hb-card-head"><div class="hb-card-titles"><h3 class="hb-card-title">Bare</h3></div></header></article></div></div></div>"`);
    cleanup();
    expect(draw([{ type: "cards", shelves: [{ label: "Now", items: [card] }] }]).container.innerHTML).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-cards-shelves"><section class="hb-card-shelf" aria-label="Now"><h4 class="hb-card-shelf-label">Now</h4><div class="hb-cards hb-cards-auto"><article class="hb-card" aria-label="Atlas, active, a"><header class="hb-card-head"><div class="hb-card-titles"><h3 class="hb-card-title">Atlas</h3></div><span class="hb-card-chip hb-tone-good">active</span><ul class="hb-card-tags" aria-label="tags"><li class="hb-card-tag">a</li></ul></header><dl class="hb-card-facts"><div><dt>owner</dt><dd>Sam</dd></div></dl><footer class="hb-card-foot"><span class="hb-card-fresh">today</span><span class="hb-card-acts"><button type="button" class="hb-card-action">Open</button><a class="hb-card-secondary" href="https://example.com" target="_blank" rel="noreferrer">Site</a></span></footer></article></div></section></div></div></div>"`);
  });

  it("tasks", () => {
    expect(draw([{ type: "tasks", title: "Today", items: [
      { title: "Send it", run: "Send the report", owner: "Sam", due: "Fri", priority: "high" },
      { title: "Plain", status: "done", note: "Finished" },
    ] }]).container.innerHTML).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><figure class="hb-tasks"><figcaption class="hb-chart-title">Today</figcaption><ul class="hb-task-list"><li class="hb-task" aria-label="Send it, todo, Sam"><button type="button" class="hb-task-hit"><span class="hb-task-box hb-tone-neutral" aria-hidden="true">○</span><span class="hb-task-text"><span class="hb-task-title">Send it</span><span class="hb-task-meta"><span class="hb-task-owner">Sam</span><span class="hb-task-due">Fri</span><span class="hb-task-prio hb-tone-bad">high</span></span></span></button></li><li class="hb-task" aria-label="Plain, done"><div class="hb-task-hit hb-task-static"><span class="hb-task-box hb-tone-good" aria-hidden="true">●</span><span class="hb-task-text"><span class="hb-task-title hb-task-done">Plain</span><span class="hb-task-note">Finished</span></span></div></li></ul></figure></div></div>"`);
  });

  it("checklist, grouped and compact", () => {
    const items = [{ text: "Jacket", group: "Clothes", owner: "Sam" }, { text: "Socks", group: "Clothes", state: "active" }, "ID card"];
    expect(stable(draw([{ type: "checklist", title: "Packing", items }]).container)).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-card hb-checklist"><div class="hb-checklist-head"><span class="hb-card-title">Packing</span><span class="hb-checklist-count" aria-live="polite">0 of 3 done</span></div><div class="hb-checklist-track" aria-hidden="true"><span class="hb-checklist-fill" style="transform: scaleX(0);"></span></div><div class="hb-checklist-group" role="group" aria-labelledby="_id_-group-0"><div class="hb-checklist-group-label" id="_id_-group-0">Clothes</div><div class="hb-checklist-row"><button type="button" role="checkbox" aria-checked="false" aria-labelledby="_id_-label-0" aria-describedby="_id_-owner-0" class="hb-check"><span class="hb-check-mark"></span><span class="hb-check-text"><span class="hb-check-line"><span class="hb-check-label" id="_id_-label-0">Jacket</span><span class="hb-check-owner" id="_id_-owner-0">Sam</span></span></span></button></div><div class="hb-checklist-row"><button type="button" role="checkbox" aria-checked="false" aria-current="step" aria-labelledby="_id_-label-1" aria-describedby="_id_-state-1" class="hb-check hb-check-active hb-check-pointer"><span class="hb-check-mark"></span><span class="hb-check-text"><span class="hb-check-line"><span class="hb-check-label" id="_id_-label-1">Socks</span><span class="hb-check-state" id="_id_-state-1">In progress</span></span></span></button></div></div><div class="hb-checklist-plain"><div class="hb-checklist-row"><button type="button" role="checkbox" aria-checked="false" aria-labelledby="_id_-label-2" class="hb-check"><span class="hb-check-mark"></span><span class="hb-check-text"><span class="hb-check-line"><span class="hb-check-label" id="_id_-label-2">ID card</span></span></span></button></div></div></div></div></div>"`);
    cleanup();
    expect(stable(draw([{ type: "checklist", title: "Packing", density: "compact", items }]).container)).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-card hb-checklist"><div class="hb-checklist-head"><span class="hb-card-title">Packing</span><span class="hb-checklist-count" aria-live="polite">0 of 3 done</span></div><div class="hb-checklist-track" aria-hidden="true"><span class="hb-checklist-fill" style="transform: scaleX(0);"></span></div><div class="hb-checklist-compact" role="group" aria-label="Packing"><button type="button" role="checkbox" aria-checked="false" aria-label="Jacket, not started" title="Jacket, not started" class="hb-check-seg"><span class="hb-sr">Jacket, not started</span></button><button type="button" role="checkbox" aria-checked="false" aria-current="step" aria-label="Socks, in progress" title="Socks, in progress" class="hb-check-seg hb-check-active hb-check-pointer"><span class="hb-sr">Socks, in progress</span></button><button type="button" role="checkbox" aria-checked="false" aria-label="ID card, not started" title="ID card, not started" class="hb-check-seg"><span class="hb-sr">ID card, not started</span></button></div></div></div></div>"`);
  });
});

const facts = [text("Open 9–5")];

describe("a timeline stop with details", () => {
  const timeline = (extra: object = {}) => [{ type: "timeline", groups: [{ label: "Sat", items: [
    { time: "10:00", title: "Kempty Falls", place: "Kempty Falls Road", info: facts, ...extra },
    { time: "13:00", title: "Lunch" },
  ] }] }];

  it("has a mark on the stop with info only, after its title, named after infoTitle else the title", () => {
    draw(timeline());
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Kempty Falls"]);
    expect(marks()[0].parentElement!.className).toBe("hb-stop-title");
    cleanup();
    draw(timeline({ info_title: "Falls and fees" }));
    expect(marks()[0].getAttribute("aria-label")).toBe("Details: Falls and fees");
  });

  it("opens under the stop on a tap anywhere on it, with time and place, and closes on a second tap", () => {
    const { container } = draw(timeline());
    fireEvent.click(container.querySelector(".hb-stop-time")!);
    const region = screen.getByRole("region", { name: "Details: Kempty Falls" });
    expect(region.textContent).toContain("Open 9–5");
    expect(region.textContent).toContain("10:00 · Kempty Falls Road");
    const stop = container.querySelector(".hb-stop")!;
    expect(stop.nextElementSibling).toBe(region);
    expect(stop.contains(region)).toBe(false);
    fireEvent.click(container.querySelector(".hb-stop-note, .hb-stop-place")!);
    expect(regions()).toEqual([]);
  });

  it("a tap inside the open details does not close them, and the stop keeps its one mark node", () => {
    const { container } = draw(timeline());
    const mark = marks()[0];
    fireEvent.click(mark);
    expect(mark.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(screen.getByText("Open 9–5"));
    expect(regions()).toHaveLength(1);
    expect(marks()[0]).toBe(mark);
    expect(container.querySelectorAll(".hb-info-mark")).toHaveLength(1);
  });

  it("a stop without details does nothing on a tap", () => {
    const { container } = draw(timeline());
    fireEvent.click(container.querySelectorAll(".hb-stop")[1]);
    expect(regions()).toEqual([]);
  });
});

describe("a list row with details", () => {
  const list = (items: object[]) => [{ type: "list", items }];

  it("has a mark at the right end of the rows with info only", () => {
    const { container } = draw(list([
      { title: "Plain", value: "1", info: facts },
      { title: "Other" },
      { title: "Sends", run: "More", info: facts, info_title: "Sends details" },
    ]));
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Plain", "Details: Sends details"]);
    expect(container.querySelector(".hb-list-row.hb-list-open")!.lastElementChild).toBe(marks()[0]);
  });

  it("a row with neither run nor url opens its details on a tap anywhere, under the row", () => {
    const { container } = draw(list([{ title: "Plain", subtitle: "a row", info: facts }, { title: "Next" }]));
    fireEvent.click(screen.getByText("a row"));
    const region = screen.getByRole("region", { name: "Details: Plain" });
    expect(container.querySelector(".hb-list-row")!.nextElementSibling).toBe(region);
    fireEvent.click(region);
    expect(regions()).toHaveLength(1);
    fireEvent.click(container.querySelector(".hb-list-title")!);
    expect(regions()).toEqual([]);
  });

  it("a row with run still sends once on a tap and does not open; only its mark opens details", () => {
    const { container } = draw(list([{ title: "Sends", run: "Tell me more", info: facts }]));
    const row = container.querySelector("button.hb-list-row")!;
    fireEvent.click(screen.getByText("Sends"));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith("Tell me more");
    expect(regions()).toEqual([]);
    expect(row.contains(marks()[0])).toBe(false);
    fireEvent.click(marks()[0]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("region").textContent).toContain("Open 9–5");
    expect(container.querySelector(".hb-list-split")!.nextElementSibling).toBe(screen.getByRole("region"));
    fireEvent.click(screen.getByText("Open 9–5"));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("a row with a url keeps its link, and only its mark opens details", () => {
    const { container } = draw(list([{ title: "Links", url: "https://example.com/x", info: facts }]));
    const link = container.querySelector("a.hb-list-row")!;
    expect(link.getAttribute("href")).toBe("https://example.com/x");
    expect(link.contains(marks()[0])).toBe(false);
    fireEvent.click(marks()[0]);
    expect(regions()).toHaveLength(1);
  });

  it("keeps one mark node when its details open", () => {
    draw(list([{ title: "Sends", run: "More", info: facts }, { title: "Plain", info: facts }]));
    const [a, b] = marks();
    fireEvent.click(a);
    fireEvent.click(b);
    expect(marks()).toEqual([a, b]);
  });
});

describe("a structured table row with details", () => {
  const columns = [{ id: "shop", label: "Shop" }, { id: "site", label: "Site", kind: "link" }];
  const table = (rows: object[], extra: object = {}) => [{ type: "table", caption: "Shops", columns, rows, ...extra }];
  const rows = [
    { shop: "A", site: { text: "a.example", url: "https://a.example" }, info: facts },
    { shop: "B", site: "b" },
  ];

  it("has a mark in the first cell of the rows with info only, and sticks that column", () => {
    const { container } = draw(table(rows));
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: A"]);
    expect(marks()[0].closest("td")).toBe(container.querySelector("tbody td"));
    expect([...container.querySelectorAll(".hb-table-sticky-first")].map((c) => c.tagName)).toEqual(["TH", "TD", "TD"]);
  });

  it("has no sticky column when no row has details", () => {
    const { container } = draw(table([{ shop: "B", site: "b" }]));
    expect(container.querySelector(".hb-table-sticky-first")).toBeNull();
    expect(marks()).toEqual([]);
  });

  it("names the mark after infoTitle when the row has one", () => {
    draw(table([{ ...rows[0], info_title: "Shop A" }]));
    expect(marks()[0].getAttribute("aria-label")).toBe("Details: Shop A");
  });

  it("a tap on the row opens its details in a row under it, spanning every column; a second tap closes", () => {
    const { container } = draw(table(rows));
    fireEvent.click(container.querySelector("tbody td")!);
    const peekRow = container.querySelector("tr.hb-info-peek-row")!;
    expect(peekRow.previousElementSibling).toBe(container.querySelector("tbody tr"));
    expect(peekRow.querySelector("td")!.getAttribute("colspan")).toBe("2");
    expect(peekRow.querySelector("td > .hb-info-peek")).toBeTruthy();
    expect(screen.getByRole("region").textContent).toContain("Open 9–5");
    fireEvent.click(container.querySelector("tbody td")!);
    expect(container.querySelector(".hb-info-peek-row")).toBeNull();
  });

  it("a tap on a link cell, or inside the open details, does not toggle the details", () => {
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const { container } = draw(table(rows));
    fireEvent.click(container.querySelector("tbody a")!);
    expect(regions()).toEqual([]);
    fireEvent.click(marks()[0]);
    fireEvent.click(screen.getByText("Open 9–5"));
    expect(regions()).toHaveLength(1);
  });

  it("ticking the box does not open details, and a row tap on a ticked row still does", () => {
    const { container } = draw(table(rows, { interactive: true }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select row A" }));
    expect(regions()).toEqual([]);
    expect((screen.getByRole("checkbox", { name: "Select row A" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(container.querySelector("td.hb-pick")!);
    expect(regions()).toEqual([]);
    fireEvent.click(container.querySelector("tbody td:nth-child(2)")!);
    expect(container.querySelector("tr.hb-info-peek-row td")!.getAttribute("colspan")).toBe("3");
  });

  it("open details stay with their row when a live update reorders the rows", () => {
    const a = { shop: "A", info: [text("A info")] };
    const b = { shop: "B" };
    const c = { shop: "C", info: [text("C info")] };
    const redraw = (view: ReturnType<typeof draw>, next: object[]) => view.rerender(
      <BlockActions.Provider value={{ send, fill }}><Blocks blocks={readBlocks(table(next))} /></BlockActions.Provider>,
    );
    const openA = () => screen.getByRole("region", { name: "Details: A" }).textContent;
    // A moves to the end, and C (with details of its own) takes A's old place.
    let view = draw(table([a, b, c]));
    fireEvent.click(screen.getByRole("button", { name: "Details: A" }));
    redraw(view, [c, b, a]);
    expect(regions()).toHaveLength(1);
    expect(openA()).toContain("A info");
    // A moves up a place.
    redraw(view, [c, a, b]);
    expect(regions()).toHaveLength(1);
    expect(openA()).toContain("A info");
    cleanup();
    // A moves down, and B (no details) takes its place: A's details stay open.
    view = draw(table([a, b, c]));
    fireEvent.click(screen.getByRole("button", { name: "Details: A" }));
    redraw(view, [b, a, c]);
    expect(regions()).toHaveLength(1);
    expect(openA()).toContain("A info");
  });

  it("an open peek is the same one after rows are reordered or added: never drawn twice, never scrolled again", () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    try {
      const a = { shop: "A", info: [text("A info")] };
      const b = { shop: "B" };
      const c = { shop: "C", info: [text("C info")] };
      const d = { shop: "D", info: [text("D info")] };
      const redraw = (view: ReturnType<typeof draw>, next: object[]) => view.rerender(
        <BlockActions.Provider value={{ send, fill }}><Blocks blocks={readBlocks(table(next))} /></BlockActions.Provider>,
      );
      const view = draw(table([a, b, c]));
      fireEvent.click(screen.getByRole("button", { name: "Details: A" }));
      const peek = screen.getByRole("region", { name: "Details: A" });
      expect(scroll).toHaveBeenCalledTimes(1);
      // C takes A's old place (rows.0): it never draws a peek, not even for one draw.
      redraw(view, [c, b, a]);
      expect(screen.getByRole("region", { name: "Details: A" })).toBe(peek);
      // D, new, takes rows.0, and A moves to rows.1.
      redraw(view, [d, a, b, c]);
      expect(screen.getByRole("region", { name: "Details: A" })).toBe(peek);
      expect(regions()).toHaveLength(1);
      expect(scroll).toHaveBeenCalledTimes(1);
    } finally {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    }
  });

  it("open details close when their row leaves, and never pass to the row that takes its place", () => {
    const a = { shop: "A", info: [text("A info")] };
    const b = { shop: "B" };
    const c = { shop: "C", info: [text("C info")] };
    const redraw = (view: ReturnType<typeof draw>, next: object[]) => view.rerender(
      <BlockActions.Provider value={{ send, fill }}><Blocks blocks={readBlocks(table(next))} /></BlockActions.Provider>,
    );
    let view = draw(table([a, c]));
    fireEvent.click(screen.getByRole("button", { name: "Details: A" }));
    // A leaves, and C moves up into its place (rows.0).
    redraw(view, [c]);
    expect(regions()).toEqual([]);
    expect(screen.getByRole("button", { name: "Details: C" }).getAttribute("aria-expanded")).toBe("false");
    cleanup();
    // A leaves and the rows behind it move up a place: nothing opens.
    view = draw(table([a, b, c]));
    fireEvent.click(screen.getByRole("button", { name: "Details: A" }));
    redraw(view, [c, b]);
    expect(regions()).toEqual([]);
  });

  it("keeps its mark node when its details open", () => {
    draw(table(rows));
    const mark = marks()[0];
    fireEvent.click(mark);
    expect(marks()[0]).toBe(mark);
    expect(mark.isConnected).toBe(true);
  });
});

// Where the notch goes: layout does not exist in jsdom, so each element answers with the box its class says. The notch
// points at the middle of the ⓘ, measured from the peek's left edge (InfoPeek.tsx).
function boxes(by: Record<string, [left: number, right: number]>) {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const hit = Object.entries(by).find(([cls]) => this.classList.contains(cls));
    const [left, right] = hit ? hit[1] : [0, 0];
    return { left, right, width: right - left, top: 0, bottom: 0, height: 0, x: left, y: 0, toJSON() {} } as DOMRect;
  });
}
const notch = (container: HTMLElement) =>
  (container.querySelector(".hb-info-peek") as HTMLElement).style.getPropertyValue("--hb-info-notch-x");

describe("an up next card with details", () => {
  const upnext = (extra: object = {}) => [{ type: "upnext", items: [
    { date: "2026-12-10", title: "Flight to Pune", time: "09:30", info: facts, ...extra },
    { date: "2026-12-12", title: "Dentist", info: facts },
    { date: "2026-12-14", title: "Plain" },
  ] }];

  it("has one mark on each card with info only, named after infoTitle else the title, beside the card's button", () => {
    const { container } = draw(upnext());
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Flight to Pune", "Details: Dentist"]);
    const cell = marks()[0].parentElement!;
    expect(cell.className).toBe("hb-up-cell");
    expect(cell.querySelector("button.hb-up-card")!.contains(marks()[0])).toBe(false);
    expect(container.querySelectorAll(".hb-info-mark")).toHaveLength(2);
    cleanup();
    draw(upnext({ info_title: "Flight and seats" }));
    expect(marks()[0].getAttribute("aria-label")).toBe("Details: Flight and seats");
  });

  it("a tap on the card still fills the composer once and opens nothing", () => {
    draw(upnext());
    fireEvent.click(screen.getByText("Flight to Pune"));
    expect(fill).toHaveBeenCalledTimes(1);
    expect(fill).toHaveBeenCalledWith("Tell me about Flight to Pune");
    expect(regions()).toEqual([]);
  });

  it("the mark opens details and does not fill; Enter and Space on it do not reach the card", () => {
    draw(upnext());
    const mark = marks()[0];
    fireEvent.keyDown(mark, { key: "Enter" });
    fireEvent.keyDown(mark, { key: " " });
    fireEvent.click(mark);
    expect(fill).not.toHaveBeenCalled();
    expect(screen.getByRole("region", { name: "Details: Flight to Pune" }).textContent).toContain("09:30");
    expect(marks()[0]).toBe(mark);
  });

  it("shows its peek once, after the row and outside any card, one at a time, with a notch under the card", () => {
    boxes({ "hb-info-peek": [20, 420], "hb-info-mark": [270, 292] });
    const { container } = draw(upnext());
    fireEvent.click(marks()[0]);
    const row = container.querySelector(".hb-up-row")!;
    const region = screen.getByRole("region");
    expect(row.nextElementSibling!.className).toBe("hb-info-peeks");
    expect(row.nextElementSibling!.contains(region)).toBe(true);
    expect(row.contains(region)).toBe(false);
    expect(notch(container)).toBe("261px");
    fireEvent.click(screen.getByText("Open 9–5"));
    expect(regions()).toHaveLength(1);
    fireEvent.click(marks()[1]);
    expect(screen.getByRole("region", { name: "Details: Dentist" })).toBeTruthy();
    expect(regions()).toHaveLength(1);
    expect(container.querySelectorAll(".hb-info-peek")).toHaveLength(1);
    fireEvent.click(marks()[1]);
    expect(regions()).toEqual([]);
  });

  it("follows a sideways scroll of the row", () => {
    const at = { left: 270 };
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const [left, right] = this.classList.contains("hb-info-peek") ? [20, 420]
        : this.classList.contains("hb-info-mark") ? [at.left, at.left + 22] : [0, 0];
      return { left, right, width: right - left } as DOMRect;
    });
    const { container } = draw(upnext());
    fireEvent.click(marks()[0]);
    expect(notch(container)).toBe("261px");
    at.left = 230;
    fireEvent.scroll(container.querySelector(".hb-up-row")!);
    expect(notch(container)).toBe("221px");
  });

  it("is compact-safe: the same mark and peek in the compact grid", () => {
    draw([{ type: "upnext", compact: true, items: [{ date: "2026-12-10", title: "Flight", info: facts }] }]);
    fireEvent.click(marks()[0]);
    expect(regions()).toHaveLength(1);
  });

  it("compact: the peek opens in the grid right after the card tapped, not after the whole grid", () => {
    const items = [10, 11, 12, 13].map((d) => ({ date: `2026-12-${d}`, title: `Day ${d}`, info: facts }));
    const { container } = draw([{ type: "upnext", compact: true, items }]);
    fireEvent.click(marks()[0]);
    const grid = container.querySelector(".hb-up-compact")!;
    const region = screen.getByRole("region", { name: "Details: Day 10" });
    expect(grid.contains(region)).toBe(true);
    const at = region.closest(".hb-info-peek-at")!;
    expect(at.parentElement).toBe(grid);
    expect(at.previousElementSibling).toBe(grid.querySelector(".hb-up-cell"));
    expect(container.querySelector(".hb-info-peeks")).toBeNull();
  });

  it("compact: an open peek takes a full-width row and hides no card", () => {
    const unstyle = withStyles(upnextCss);
    try {
      const items = Array.from({ length: 9 }, (_, i) => ({ date: `2026-12-${10 + i}`, title: `Day ${10 + i}`, info: facts }));
      const { container } = draw([{ type: "upnext", compact: true, items }]);
      const shown = () => [...container.querySelectorAll(".hb-up-cell")].map((c) => getComputedStyle(c).display !== "none");
      expect(shown()).toEqual([...Array(8).fill(true), false]);
      fireEvent.click(marks()[0]);
      expect(shown()).toEqual([...Array(8).fill(true), false]);
      const grid = container.querySelector<HTMLElement>(".hb-up-compact")!;
      expect(getComputedStyle(grid).gridAutoFlow).toBe("row dense");
      expect(getComputedStyle(container.querySelector(".hb-info-peek")!).gridColumn).toBe("1 / -1");
    } finally {
      unstyle();
    }
  });
});

describe("a tile with details", () => {
  const tiles = (extra: object = {}) => [{ type: "tiles", items: [
    { title: "Sends", run: "Add it", info: facts, ...extra },
    { title: "Fills", ask: "Add that", info: facts },
    { title: "Static", info: facts },
    { title: "Plain", run: "Plain run" },
  ] }];

  it("has one mark on each tile with info only, in a cell with the tile, named after infoTitle else the title", () => {
    const { container } = draw(tiles());
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Sends", "Details: Fills", "Details: Static"]);
    expect(marks()[0].parentElement!.className).toBe("hb-tile-cell");
    expect(marks()[0].parentElement!.querySelector(".hb-tile")!.contains(marks()[0])).toBe(false);
    expect(container.querySelectorAll(".hb-info-mark")).toHaveLength(3);
    cleanup();
    draw(tiles({ info_title: "Why this" }));
    expect(marks()[0].getAttribute("aria-label")).toBe("Details: Why this");
  });

  it("a tap on a tile that sends still sends once and opens nothing; the mark opens and does not send", () => {
    draw(tiles());
    fireEvent.click(screen.getByText("Sends"));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith("Add it");
    expect(regions()).toEqual([]);
    fireEvent.click(marks()[0]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(regions()).toHaveLength(1);
    fireEvent.click(screen.getByText("Open 9–5"));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("a tap on a tile that fills still fills once and opens nothing; the mark opens and does not fill", () => {
    draw(tiles());
    fireEvent.click(screen.getByText("Fills"));
    expect(fill).toHaveBeenCalledTimes(1);
    expect(fill).toHaveBeenCalledWith("Add that");
    expect(regions()).toEqual([]);
    fireEvent.keyDown(marks()[1], { key: "Enter" });
    fireEvent.click(marks()[1]);
    expect(fill).toHaveBeenCalledTimes(1);
    expect(regions()).toHaveLength(1);
  });

  it("a tile with neither run nor ask opens its details on a tap, and a plain tile still does nothing", () => {
    draw(tiles());
    const tile = () => document.querySelector(".hb-tile-static .hb-tile-title")!;
    fireEvent.click(tile());
    expect(screen.getByRole("region", { name: "Details: Static" })).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(tile());
    expect(regions()).toEqual([]);
  });

  it("shows its peek right after its own cell, as a row of the grid, outside any tile, one at a time, with a notch", () => {
    // A row of its own straight after the tile (tiles.css spans it and fills the tile's row first), so on a phone,
    // where the grid wraps, the details open under the tile tapped and not rows further down.
    boxes({ "hb-info-peek": [0, 400], "hb-info-mark": [360, 382] });
    const { container } = draw(tiles());
    fireEvent.click(marks()[1]);
    const cell = marks()[1].parentElement!;
    const region = screen.getByRole("region");
    expect(cell.nextElementSibling!.className).toBe("hb-info-peek-at");
    expect(cell.nextElementSibling!.contains(region)).toBe(true);
    expect(cell.nextElementSibling!.parentElement!.className).toBe("hb-tiles");
    expect(container.querySelector(".hb-info-peeks")).toBeNull();
    expect(notch(container)).toBe("371px");
    fireEvent.click(marks()[2]);
    expect(screen.getByRole("region", { name: "Details: Static" })).toBeTruthy();
    expect(container.querySelectorAll(".hb-info-peek")).toHaveLength(1);
    expect(marks()).toHaveLength(3);
  });

  it("keeps the strip's open peek current with a live update, and drops it when the item loses its details", () => {
    const at = (blocks: unknown[]) => (
      <BlockActions.Provider value={{ send, fill }}><Blocks blocks={readBlocks(blocks)} /></BlockActions.Provider>
    );
    const { container, rerender } = render(at(tiles()));
    fireEvent.click(marks()[2]);
    expect(screen.getByRole("region", { name: "Details: Static" }).textContent).toContain("Open 9–5");
    const later = tiles();
    (later[0].items[2] as { info: unknown[] }).info = [text("Closed today")];
    rerender(at(later));
    const region = screen.getByRole("region", { name: "Details: Static" });
    expect(region.textContent).toContain("Closed today");
    expect(region.textContent).not.toContain("Open 9–5");
    const gone = tiles();
    delete (gone[0].items[2] as { info?: unknown[] }).info;
    rerender(at(gone));
    expect(regions()).toEqual([]);
    expect(container.querySelector(".hb-info-peek-at")).toBeNull();
  });
});

describe("a card with details", () => {
  const action = { label: "Open", run: "Open Atlas" };
  const secondary = { label: "Site", url: "https://example.com" };
  const wall = (extra: object = {}) => [{ type: "cards", items: [
    { title: "Atlas", status: "active", action, secondary, info: facts, ...extra },
    { title: "Bare" },
    { title: "Other", info: facts },
  ] }];

  it("has a mark ending the head row of the cards with info only, named after infoTitle else the title", () => {
    const { container } = draw(wall());
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Atlas", "Details: Other"]);
    expect(marks()[0].parentElement!.className).toBe("hb-card-head");
    expect(marks()[0].parentElement!.lastElementChild).toBe(marks()[0]);
    expect(container.querySelectorAll(".hb-info-mark")).toHaveLength(2);
    cleanup();
    draw(wall({ info_title: "Atlas facts" }));
    expect(marks()[0].getAttribute("aria-label")).toBe("Details: Atlas facts");
  });

  it("a tap on the card body opens the details right after it, and a second tap closes them", () => {
    const { container } = draw(wall());
    fireEvent.click(screen.getByText("Atlas"));
    const region = screen.getByRole("region", { name: "Details: Atlas" });
    const card = container.querySelector("article")!;
    expect(card.nextElementSibling!.contains(region)).toBe(true);
    expect(card.contains(region)).toBe(false);
    fireEvent.click(screen.getByText("Open 9–5"));
    expect(regions()).toHaveLength(1);
    fireEvent.click(screen.getByText("active"));
    expect(regions()).toEqual([]);
  });

  it("its action button still sends once, and a link still just links; neither opens the details", () => {
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    draw(wall());
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith("Open Atlas");
    expect(regions()).toEqual([]);
    fireEvent.click(screen.getByRole("link", { name: "Site" }));
    expect(send).toHaveBeenCalledTimes(1);
    expect(regions()).toEqual([]);
  });

  it("the mark opens details and the action does not fire", () => {
    draw(wall());
    const mark = marks()[0];
    fireEvent.keyDown(mark, { key: " " });
    fireEvent.click(mark);
    expect(send).not.toHaveBeenCalled();
    expect(regions()).toHaveLength(1);
    expect(marks()[0]).toBe(mark);
    expect(mark.getAttribute("aria-expanded")).toBe("true");
  });

  it("a card without details does nothing on a tap", () => {
    draw(wall());
    fireEvent.click(screen.getByText("Bare"));
    expect(regions()).toEqual([]);
  });

  it("opens one at a time across shelves, each by its own index path, with a notch under the card", () => {
    boxes({ "hb-info-peek": [0, 500], "hb-info-mark": [470, 492] });
    const { container } = draw([{ type: "cards", shelves: [
      { label: "Now", items: [{ title: "Atlas", info: facts }] },
      { label: "Later", items: [{ title: "Atlas", info: facts }] },
    ] }]);
    fireEvent.click(marks()[0]);
    expect(notch(container)).toBe("481px");
    fireEvent.click(marks()[1]);
    expect(regions()).toHaveLength(1);
    expect(marks().map((m) => m.getAttribute("aria-expanded"))).toEqual(["false", "true"]);
    expect(container.querySelectorAll(".hb-card-shelf")[1].querySelector(".hb-info-peek")).toBeTruthy();
  });
});

describe("a task with details", () => {
  const tasks = (extra: object = {}) => [{ type: "tasks", items: [
    { title: "Send it", run: "Send the report", due: "Fri", info: facts, ...extra },
    { title: "Read it", owner: "Sam", info: facts },
    { title: "Plain" },
  ] }];

  it("has a mark on the tasks with info only, named after infoTitle else the title, beside the task's tappable part", () => {
    const { container } = draw(tasks());
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Send it", "Details: Read it"]);
    const li = marks()[0].parentElement!;
    expect(li.tagName).toBe("LI");
    expect(li.querySelector("button.hb-task-hit")!.contains(marks()[0])).toBe(false);
    expect(container.querySelectorAll(".hb-info-mark")).toHaveLength(2);
    cleanup();
    draw(tasks({ info_title: "Report steps" }));
    expect(marks()[0].getAttribute("aria-label")).toBe("Details: Report steps");
  });

  it("a task with run still sends once on a tap and opens nothing; the mark opens details and does not send", () => {
    draw(tasks());
    fireEvent.click(screen.getByText("Send it"));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith("Send the report");
    expect(regions()).toEqual([]);
    fireEvent.click(marks()[0]);
    expect(send).toHaveBeenCalledTimes(1);
    const region = screen.getByRole("region", { name: "Details: Send it" });
    expect(region.textContent).toContain("Fri");
    expect(region.closest("li")).toBe(marks()[0].parentElement);
    expect(region.closest("button")).toBeNull();
    fireEvent.click(screen.getByText("Open 9–5"));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("a task without run opens its details on a tap anywhere, and a second tap closes them", () => {
    draw(tasks());
    const title = () => document.querySelectorAll(".hb-task-title")[1];
    fireEvent.click(title());
    expect(screen.getByRole("region", { name: "Details: Read it" }).textContent).toContain("Sam");
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Open 9–5"));
    expect(regions()).toHaveLength(1);
    fireEvent.click(title());
    expect(regions()).toEqual([]);
  });

  it("a plain task does nothing on a tap, and the mark keeps its node when its details open", () => {
    draw(tasks());
    fireEvent.click(screen.getByText("Plain"));
    expect(regions()).toEqual([]);
    const [a, b] = marks();
    fireEvent.click(a);
    fireEvent.click(b);
    expect(marks()).toEqual([a, b]);
    expect(regions()).toHaveLength(1);
  });
});

describe("a checklist item with details", () => {
  const list = (extra: object = {}, more: object = {}) => [{ type: "checklist", title: "Packing", items: [
    { text: "Jacket", group: "Clothes", info: facts, ...extra },
    { text: "Socks", group: "Clothes" },
    { text: "ID card", info: facts },
  ], ...more }];
  const box = (name: string) => screen.getByRole("checkbox", { name: new RegExp(name) }) as HTMLElement;

  it("has a mark after the text of the items with info only, named after infoTitle else the text", () => {
    const { container } = draw(list());
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Jacket", "Details: ID card"]);
    const row = marks()[0].parentElement!;
    expect(row.className).toContain("hb-checklist-row");
    expect(row.lastElementChild).toBe(marks()[0]);
    expect(box("Jacket").contains(marks()[0])).toBe(false);
    expect(container.querySelectorAll(".hb-info-mark")).toHaveLength(2);
    cleanup();
    draw(list({ info_title: "Why a jacket" }));
    expect(marks()[0].getAttribute("aria-label")).toBe("Details: Why a jacket");
  });

  it("a tap on the item still ticks it once and opens nothing", () => {
    draw(list());
    fireEvent.click(box("Jacket"));
    expect(box("Jacket").getAttribute("aria-checked")).toBe("true");
    expect(regions()).toEqual([]);
    fireEvent.click(box("Jacket"));
    expect(box("Jacket").getAttribute("aria-checked")).toBe("false");
  });

  it("the mark opens details under the row and does not tick, whatever key or click reaches it", () => {
    const { container } = draw(list());
    const mark = marks()[0];
    fireEvent.keyDown(mark, { key: "Enter" });
    fireEvent.keyDown(mark, { key: " " });
    fireEvent.keyUp(mark, { key: " " });
    fireEvent.click(mark);
    expect(box("Jacket").getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("0 of 3 done")).toBeTruthy();
    const region = screen.getByRole("region", { name: "Details: Jacket" });
    expect(mark.parentElement!.nextElementSibling).toBe(region);
    expect(box("Jacket").contains(region)).toBe(false);
    fireEvent.click(screen.getByText("Open 9–5"));
    expect(box("Jacket").getAttribute("aria-checked")).toBe("false");
    expect(marks()[0]).toBe(mark);
    expect(container.querySelectorAll(".hb-info-mark")).toHaveLength(2);
  });

  it("opens one at a time, and ticking an item leaves its open details and mark alone", () => {
    draw(list());
    fireEvent.click(marks()[0]);
    fireEvent.click(marks()[1]);
    expect(screen.getByRole("region", { name: "Details: ID card" })).toBeTruthy();
    expect(regions()).toHaveLength(1);
    fireEvent.click(box("ID card"));
    expect(regions()).toHaveLength(1);
    expect(box("ID card").getAttribute("aria-checked")).toBe("true");
  });

  it("a compact checklist with details draws the normal rows, so its details can be opened and its items ticked", () => {
    const { container } = draw([{ type: "checklist", title: "Packing", density: "compact", items: [
      { text: "Jacket", info: facts }, "ID card",
    ] }]);
    expect(container.querySelector(".hb-checklist-compact")).toBeNull();
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Jacket"]);
    fireEvent.click(marks()[0]);
    expect(screen.getByRole("region", { name: "Details: Jacket" }).textContent).toContain("Open 9–5");
    fireEvent.click(box("Jacket"));
    expect(box("Jacket").getAttribute("aria-checked")).toBe("true");
  });

  it("a compact checklist without details stays the compact strip", () => {
    const { container } = draw([{ type: "checklist", density: "compact", items: ["Jacket", "ID card"] }]);
    expect(container.querySelector(".hb-checklist-compact")).toBeTruthy();
    expect(marks()).toEqual([]);
  });
});

// Items without details, captured from the code before the third part of placement existed.
describe("items without details draw as before (third part)", () => {
  it("kpis and stat", () => {
    expect(draw([{ type: "kpis", items: [
      { label: "Revenue", value: 72275, unit: "₹Cr", change: 2.2, trend: [1, 3, 2] },
      { label: "Margin", value: 18.6, unit: "%" },
    ] }]).container.innerHTML).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-kpis"><div class="hb-card hb-kpi"><div class="hb-kpi-label">Revenue</div><div class="hb-kpi-value">₹72,275 Cr</div><div class="hb-kpi-change hb-kpi-up">▲ 2.2%</div><svg class="hb-kpi-spark" viewBox="0 0 120 28" preserveAspectRatio="none" aria-hidden="true"><path d="M0 26L60 2L120 14"></path></svg></div><div class="hb-card hb-kpi"><div class="hb-kpi-label">Margin</div><div class="hb-kpi-value">18.6%</div></div></div></div></div>"`);
    cleanup();
    expect(draw([{ type: "stat", label: "Rain", value: 12, unit: "mm" }]).container.innerHTML).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-card hb-kpi"><div class="hb-kpi-label">Rain</div><div class="hb-kpi-value">12 mm</div></div></div></div>"`);
  });

  it("images, as a strip and as a grid", () => {
    const photo = (n: number) => ({ url: `https://x.example/${n}.jpg`, caption: `Photo ${n}`, source: "Unsplash" });
    expect(draw([{ type: "images", title: "Lisbon", images: [photo(1), { url: "https://x.example/2.jpg" }] }])
      .container.innerHTML).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><figure class="hb-photos"><figcaption class="hb-chart-title">Lisbon</figcaption><div class="hb-photo-strip"><div class="hb-photo"><button type="button" class="hb-photo-open" aria-label="Photo 1"><img alt="Photo 1" loading="lazy" referrerpolicy="no-referrer" src="https://x.example/1.jpg"><span class="hb-photo-text"><span class="hb-photo-caption">Photo 1</span><span class="hb-photo-source">Unsplash</span></span></button><a class="hb-photo-download" href="https://x.example/1.jpg" download="Photo 1" aria-label="Download Photo 1"><span aria-hidden="true">↓</span></a></div><div class="hb-photo"><button type="button" class="hb-photo-open" aria-label="Open photo"><img alt="" loading="lazy" referrerpolicy="no-referrer" src="https://x.example/2.jpg"></button><a class="hb-photo-download" href="https://x.example/2.jpg" download="photo" aria-label="Download photo"><span aria-hidden="true">↓</span></a></div></div></figure></div></div>"`);
    cleanup();
    expect(draw([{ type: "images", images: [1, 2, 3, 4].map(photo) }]).container.innerHTML).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><figure class="hb-photos hb-photos-grid"><div class="hb-photo-strip"><div class="hb-photo"><button type="button" class="hb-photo-open" aria-label="Photo 1"><img alt="Photo 1" loading="lazy" referrerpolicy="no-referrer" src="https://x.example/1.jpg"></button><div class="hb-photo-text"><button type="button" class="hb-photo-label"><span class="hb-photo-caption">Photo 1</span><span class="hb-photo-source">Unsplash</span></button><a class="hb-photo-download" href="https://x.example/1.jpg" download="Photo 1" aria-label="Download Photo 1"><span aria-hidden="true">↓</span></a></div></div><div class="hb-photo"><button type="button" class="hb-photo-open" aria-label="Photo 2"><img alt="Photo 2" loading="lazy" referrerpolicy="no-referrer" src="https://x.example/2.jpg"></button><div class="hb-photo-text"><button type="button" class="hb-photo-label"><span class="hb-photo-caption">Photo 2</span><span class="hb-photo-source">Unsplash</span></button><a class="hb-photo-download" href="https://x.example/2.jpg" download="Photo 2" aria-label="Download Photo 2"><span aria-hidden="true">↓</span></a></div></div><div class="hb-photo"><button type="button" class="hb-photo-open" aria-label="Photo 3"><img alt="Photo 3" loading="lazy" referrerpolicy="no-referrer" src="https://x.example/3.jpg"></button><div class="hb-photo-text"><button type="button" class="hb-photo-label"><span class="hb-photo-caption">Photo 3</span><span class="hb-photo-source">Unsplash</span></button><a class="hb-photo-download" href="https://x.example/3.jpg" download="Photo 3" aria-label="Download Photo 3"><span aria-hidden="true">↓</span></a></div></div><div class="hb-photo"><button type="button" class="hb-photo-open" aria-label="Photo 4"><img alt="Photo 4" loading="lazy" referrerpolicy="no-referrer" src="https://x.example/4.jpg"></button><div class="hb-photo-text"><button type="button" class="hb-photo-label"><span class="hb-photo-caption">Photo 4</span><span class="hb-photo-source">Unsplash</span></button><a class="hb-photo-download" href="https://x.example/4.jpg" download="Photo 4" aria-label="Download Photo 4"><span aria-hidden="true">↓</span></a></div></div></div></figure></div></div>"`);
  });

  it("calendar", () => {
    expect(draw([{ type: "calendar", date: "2026-11-14", title: "Saturday", ask: "What's on?", events: [
      { title: "Farmers market", start: "09:00", end: "10:00", place: "Ballard Ave NW" },
      { title: "Dinner", start: "19:30" },
    ], week: [{ date: "2026-11-14", count: 2 }] }]).container.innerHTML).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-card hb-cal"><div class="hb-cal-date"><span class="hb-cal-weekday">Saturday</span><span class="hb-cal-day">14</span><span class="hb-cal-month">November 2026</span></div><div class="hb-cal-mid"><div class="hb-cal-next-row"><span class="hb-cal-title">Saturday</span><span class="hb-cal-next"><span class="hb-cal-next-when">Sat 14 Nov</span><span class="hb-cal-next-time">09:00–10:00</span><span class="hb-cal-next-title">Farmers market</span></span><button type="button" class="hb-cal-ask"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"></path></svg> Ask about it</button></div><ul class="hb-cal-events"><li title="Ballard Ave NW"><span class="hb-cal-event-time">09:00</span><span class="hb-cal-event-title">Farmers market</span></li><li><span class="hb-cal-event-time">19:30</span><span class="hb-cal-event-title">Dinner</span></li></ul></div><ul class="hb-cal-week" aria-label="This week"><li class="is-selected has-events" aria-label="Saturday 14: 2 events"><span>S</span><b>14</b><i aria-hidden="true"></i></li></ul></div></div></div>"`);
  });
});

describe("a kpi tile with details", () => {
  const kpis = (extra: object = {}) => [{ type: "kpis", items: [
    { label: "Revenue", value: 72275, unit: "₹Cr", info: facts, ...extra },
    { label: "Margin", value: 18.6, unit: "%", info: facts },
    { label: "Plain", value: 4 },
  ] }];

  it("has one mark in the corner of each tile with info only, named after infoTitle else the label", () => {
    const { container } = draw(kpis());
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Revenue", "Details: Margin"]);
    expect(marks()[0].parentElement!.classList.contains("hb-kpi")).toBe(true);
    expect(container.querySelectorAll(".hb-info-mark")).toHaveLength(2);
    cleanup();
    draw(kpis({ info_title: "How revenue is counted" }));
    expect(marks()[0].getAttribute("aria-label")).toBe("Details: How revenue is counted");
  });

  it("a tap on the tile opens the details once after the row, outside any tile, and a second tap closes them", () => {
    // After the row, not as a row inside it: placed and Today rows are auto-fit grids, whose empty tracks would stop
    // collapsing under a full-width row and shift the cards.
    boxes({ "hb-info-peek": [20, 420], "hb-info-mark": [270, 292] });
    const { container } = draw(kpis());
    fireEvent.click(screen.getByText("Revenue"));
    const row = container.querySelector(".hb-kpis")!;
    const region = screen.getByRole("region", { name: "Details: Revenue" });
    expect(row.nextElementSibling!.className).toBe("hb-info-peeks");
    expect(row.nextElementSibling!.contains(region)).toBe(true);
    expect(row.contains(region)).toBe(false);
    expect(notch(container)).toBe("261px");
    fireEvent.click(screen.getByText("Open 9–5"));
    expect(regions()).toHaveLength(1);
    fireEvent.click(screen.getByText("72,275 Cr", { exact: false }));
    expect(regions()).toEqual([]);
  });

  it("the mark opens details, keeps its node, and one opens at a time", () => {
    draw(kpis());
    const [a, b] = marks();
    fireEvent.keyDown(a, { key: "Enter" });
    fireEvent.click(a);
    expect(a.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(b);
    expect(screen.getByRole("region", { name: "Details: Margin" })).toBeTruthy();
    expect(regions()).toHaveLength(1);
    expect(marks()).toEqual([a, b]);
  });

  it("a tile without details does nothing on a tap", () => {
    draw(kpis());
    fireEvent.click(screen.getByText("Plain"));
    expect(regions()).toEqual([]);
  });

  it("a stat with its own details has the corner mark and no mark of its own on the card", () => {
    const { container } = draw([{ type: "stat", label: "Rain", value: 12, unit: "mm", info: facts }]);
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Rain"]);
    expect(marks()[0].parentElement!.className).toBe("hb-info-corner");
    expect(container.querySelector(".hb-kpi")!.querySelector(".hb-info-mark")).toBeNull();
    fireEvent.click(screen.getByText("Rain"));
    expect(regions()).toEqual([]);
    fireEvent.click(marks()[0]);
    expect(regions()).toHaveLength(1);
  });
});

describe("a photo with details", () => {
  const photo = (n: number, extra: object = {}) => ({ url: `https://x.example/${n}.jpg`, caption: `Photo ${n}`, ...extra });
  const images = (extra: object = {}, more: object[] = []) => [{ type: "images", images: [
    photo(1, { info: facts, ...extra }),
    { url: "https://x.example/2.jpg", info: facts },
    photo(3),
    ...more,
  ] }];

  it("has one mark in the corner of each photo with info only, named after infoTitle, else caption, else Photo", () => {
    const { container } = draw(images());
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Photo 1", "Details: Photo"]);
    expect(marks()[0].parentElement!.classList.contains("hb-photo")).toBe(true);
    expect(marks()[0].closest("button.hb-photo-open")).toBeNull();
    expect(container.querySelectorAll(".hb-info-mark")).toHaveLength(2);
    cleanup();
    draw(images({ info_title: "Alfama at dawn" }));
    expect(marks()[0].getAttribute("aria-label")).toBe("Details: Alfama at dawn");
  });

  it("keeps one mark per photo in the grid layout too, in the same place", () => {
    const { container } = draw(images({}, [photo(4)]));
    expect(container.querySelector(".hb-photos-grid")).toBeTruthy();
    expect(marks()).toHaveLength(2);
    expect(marks()[0].parentElement!.classList.contains("hb-photo")).toBe(true);
    expect(container.querySelectorAll(".hb-info-mark")).toHaveLength(2);
  });

  it("in the grid layout the details open right after the photo, as a row of the grid (stacked on a phone)", () => {
    const { container } = draw(images({}, [photo(4)]));
    fireEvent.click(marks()[1]);
    const card = marks()[1].parentElement!;
    const region = screen.getByRole("region", { name: "Details: Photo" });
    expect(card.nextElementSibling!.className).toBe("hb-info-peek-at");
    expect(card.nextElementSibling!.contains(region)).toBe(true);
    expect(card.nextElementSibling!.parentElement!.className).toBe("hb-photo-strip");
    expect(container.querySelector(".hb-info-peeks")).toBeNull();
  });

  it("a grid that drops to a strip when a photo fails keeps its photos and the open details", () => {
    const { container } = draw(images({}, [photo(4)]));
    fireEvent.click(marks()[0]);
    const kept = container.querySelector('img[src="https://x.example/2.jpg"]');
    const mark = marks()[1];
    fireEvent.error(container.querySelector('img[src="https://x.example/4.jpg"]')!);
    expect(container.querySelector(".hb-photos-grid")).toBeNull();
    expect(container.querySelector('img[src="https://x.example/2.jpg"]')).toBe(kept);
    expect(marks()[1]).toBe(mark);
    const region = screen.getByRole("region", { name: "Details: Photo 1" });
    expect(container.querySelector(".hb-photo-strip")!.nextElementSibling!.contains(region)).toBe(true);
  });

  it("a tap on the photo still opens it large once, with the details shut", () => {
    draw(images());
    fireEvent.click(screen.getByRole("button", { name: "Photo 1" }));
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByRole("dialog", { name: "Photo 1" })).toBeTruthy();
    expect(regions()).toEqual([]);
  });

  it("the mark opens details and not the photo; its keys do not open the photo either", () => {
    const { container } = draw(images());
    const mark = marks()[0];
    fireEvent.keyDown(mark, { key: "Enter" });
    fireEvent.click(mark);
    expect(screen.queryByRole("dialog", { name: "Photo 1" })).toBeNull();
    const peeks = container.querySelector(".hb-photo-strip")!.nextElementSibling!;
    expect(peeks.className).toBe("hb-info-peeks");
    expect(peeks.contains(screen.getByRole("region", { name: "Details: Photo 1" }))).toBe(true);
    expect(marks()[0]).toBe(mark);
    fireEvent.click(marks()[1]);
    expect(regions()).toHaveLength(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a photo that fails to load takes its mark away and keeps the others by their own index", () => {
    const { container } = draw(images());
    fireEvent.error(container.querySelector("img")!);
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Photo"]);
    fireEvent.click(marks()[0]);
    expect(regions()).toHaveLength(1);
  });
});

describe("a calendar event with details", () => {
  const calendar = (extra: object = {}) => [{ type: "calendar", date: "2026-11-14", events: [
    { title: "Farmers market", start: "09:00", end: "10:00", place: "Ballard Ave NW", info: facts, ...extra },
    { title: "Dinner", start: "19:30", info: facts },
    { title: "Walk", start: "21:00" },
  ] }];

  it("has one mark after the name of each event with info only, named after infoTitle else the title", () => {
    const { container } = draw(calendar());
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Farmers market", "Details: Dinner"]);
    const li = marks()[0].parentElement!;
    expect(li.tagName).toBe("LI");
    expect(li.lastElementChild).toBe(marks()[0]);
    expect(li.querySelector(".hb-cal-event-title")!.nextElementSibling).toBe(marks()[0]);
    expect(container.querySelectorAll(".hb-info-mark")).toHaveLength(2);
    cleanup();
    draw(calendar({ info_title: "Market tips" }));
    expect(marks()[0].getAttribute("aria-label")).toBe("Details: Market tips");
  });

  it("a tap on the event opens the details after the row with its time and place, and a second tap closes them", () => {
    boxes({ "hb-info-peek": [20, 420], "hb-info-mark": [270, 292] });
    const { container } = draw(calendar());
    fireEvent.click(container.querySelector(".hb-cal-event-title")!);
    const region = screen.getByRole("region", { name: "Details: Farmers market" });
    expect(region.textContent).toContain("09:00–10:00 · Ballard Ave NW");
    // A row of the card's own, not the narrow middle column: on a phone the CSS puts it under the events, full width.
    const peeks = container.querySelector(".hb-cal > .hb-info-peeks")!;
    expect(peeks.contains(region)).toBe(true);
    expect(container.querySelector(".hb-cal-mid")!.contains(region)).toBe(false);
    expect(container.querySelector(".hb-cal-events")!.contains(region)).toBe(false);
    expect(notch(container)).toBe("261px");
    fireEvent.click(screen.getByText("Open 9–5"));
    expect(regions()).toHaveLength(1);
    fireEvent.click(container.querySelector(".hb-cal-event-title")!);
    expect(regions()).toEqual([]);
  });

  it("the mark opens details, keeps its node, and one opens at a time", () => {
    draw(calendar());
    const [a, b] = marks();
    fireEvent.click(a);
    fireEvent.click(b);
    expect(screen.getByRole("region", { name: "Details: Dinner" })).toBeTruthy();
    expect(regions()).toHaveLength(1);
    expect(marks()).toEqual([a, b]);
  });

  it("an event without details does nothing on a tap, and Ask about it still fills", () => {
    draw([{ ...calendar()[0], ask: "What's on?" }]);
    fireEvent.click(screen.getByText("Walk"));
    expect(regions()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: /Ask about it/ }));
    expect(fill).toHaveBeenCalledWith("What's on?");
  });
});

describe("a block with details of its own", () => {
  const chart = (extra: object = {}) => ({ type: "chart", kind: "bar", title: "Monthly sales", unit: "$",
    x: ["Feb", "Mar", "Apr"], series: [{ name: "Revenue", data: [1, 42000, 1] }], info: facts, ...extra });

  it("a chart shows the corner mark, and a click on a point still opens its ChartDetail", () => {
    const { container } = draw([chart()]);
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Monthly sales"]);
    expect(marks()[0].parentElement!.className).toBe("hb-info-corner");
    expect(marks()[0].previousElementSibling!.classList.contains("hb-chart")).toBe(true);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue(
      { width: 560, height: 210, left: 0, top: 0, right: 560, bottom: 210, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);
    const label = [...container.querySelectorAll("text.hb-chart-axis")].find((t) => t.textContent === "Mar")!;
    const x = Number(label.getAttribute("x"));
    fireEvent.pointerDown(svg, { clientX: x, clientY: 60 });
    fireEvent.click(svg, { clientX: x, clientY: 60 });
    expect(container.querySelector(".hb-chart-detail")!.getAttribute("aria-label")).toBe("Chart details: Mar");
    expect(regions()).toEqual([]);
    expect(container.querySelectorAll("svg.hb-chart-svg")).toHaveLength(1);
  });

  it("the chart's mark opens its own details without opening a chart detail", () => {
    const { container } = draw([chart()]);
    fireEvent.click(marks()[0]);
    expect(screen.getByRole("region", { name: "Details: Monthly sales" })).toBeTruthy();
    expect(container.querySelector(".hb-chart-detail")).toBeNull();
  });

  it("weather, calculator, stat and callout each keep one corner mark", () => {
    draw([
      { type: "weather", temp: 24, place: "Pune", info: facts },
      { type: "calculator", title: "Loan", inputs: [{ id: "p", label: "Amount", min: 1, max: 10, value: 5 }],
        outputs: [{ label: "Twice", formula: "p * 2" }], info: facts },
      { type: "callout", title: "Packing", text: "Bring a jacket", info: facts },
    ]);
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Pune", "Details: Loan", "Details: Packing"]);
    expect(marks().every((m) => m.parentElement!.className === "hb-info-corner")).toBe(true);
  });
});

// The peek places its own notch at the ⓘ it belongs to, whatever the item (InfoPeek.tsx).
describe("the peek's notch", () => {
  const stop = [{ type: "timeline", groups: [{ label: "Sat", items: [
    { time: "10:00", title: "Kempty Falls", info: facts },
  ] }] }];

  it("points at the ⓘ after a stop's title, not at a fixed place", () => {
    boxes({ "hb-info-peek": [71, 303], "hb-info-mark": [190, 212] });  // ⓘ centre 201 → 130 from the peek's left
    const { container } = draw(stop);
    fireEvent.click(marks()[0]);
    expect(notch(container)).toBe("130px");
  });

  it("keeps 14px from the peek's corners", () => {
    boxes({ "hb-info-peek": [100, 300], "hb-info-mark": [90, 112] });  // ⓘ centre 101: 1px from the left
    const { container } = draw(stop);
    fireEvent.click(marks()[0]);
    expect(notch(container)).toBe("14px");
    cleanup();
    boxes({ "hb-info-peek": [100, 300], "hb-info-mark": [296, 318] });  // ⓘ centre 307: past the right edge
    const again = draw(stop);
    fireEvent.click(marks()[0]);
    expect(notch(again.container)).toBe("186px");
  });

  it("follows the ⓘ when the window resizes", () => {
    const at = { left: 190 };
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const [left, right] = this.classList.contains("hb-info-peek") ? [71, 303]
        : this.classList.contains("hb-info-mark") ? [at.left, at.left + 22] : [0, 0];
      return { left, right, width: right - left } as DOMRect;
    });
    const { container } = draw(stop);
    fireEvent.click(marks()[0]);
    expect(notch(container)).toBe("130px");
    at.left = 150;
    fireEvent(window, new Event("resize"));
    expect(notch(container)).toBe("90px");
  });
});
