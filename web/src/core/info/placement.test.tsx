// Placement of the ⓘ on timeline stops, list rows and structured table rows (spec section 6).
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Blocks } from "../Blocks";
import { readBlocks } from "../readBlocks";
import { BlockActions, type SendResult } from "../../host/actions";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const text = (t: string) => ({ type: "text", text: t });
const send = vi.fn(async () => "sent" as SendResult);
beforeEach(() => send.mockClear());
const draw = (blocks: unknown[]) => render(
  <BlockActions.Provider value={{ send, fill: () => {} }}><Blocks blocks={readBlocks(blocks)} /></BlockActions.Provider>,
);
const marks = () => screen.queryAllByRole("button", { name: /^Details(: |$)/ });
const regions = () => screen.queryAllByRole("region");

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
    expect(draw([{ type: "table", caption: "Spend", columns, rows }]).container.innerHTML).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-card hb-table-card hb-table hb-table-structured"><table class="hb-table-grid"><caption class="hb-table-caption">Spend</caption><thead><tr><th scope="col">Shop</th><th scope="col">Spend</th></tr></thead><tbody><tr><td><span>A</span></td><td><span>$1,200</span></td></tr><tr><td><span>B</span></td><td><span>$1,800</span></td></tr></tbody></table></div></div></div>"`);
    cleanup();
    expect(draw([{ type: "table", caption: "Spend", interactive: true, columns, rows }]).container.innerHTML)
      .toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-card hb-table-card hb-table hb-table-structured hb-table-interactive"><table class="hb-table-grid"><caption class="hb-table-caption">Spend</caption><thead><tr><th class="hb-pick" scope="col" aria-label="Select"></th><th scope="col">Shop</th><th scope="col">Spend</th></tr></thead><tbody><tr><td class="hb-pick"><input aria-label="Select row A" type="checkbox"></td><td><span>A</span></td><td><span>$1,200</span></td></tr><tr><td class="hb-pick"><input aria-label="Select row B" type="checkbox"></td><td><span>B</span></td><td><span>$1,800</span></td></tr></tbody></table><div class="hb-table-tools"><input placeholder="Filter rows" aria-label="Filter rows" type="search" value=""><button type="button" class="hb-pill hb-table-send" title="Tick a row, then send it" aria-label="Select a row to send to the chat" disabled=""><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"></path></svg><span class="hb-pill-label">Select</span></button></div><div class="hb-table-status" role="status" aria-live="polite"></div></div></div></div>"`);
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

  it("keeps its mark node when its details open", () => {
    draw(table(rows));
    const mark = marks()[0];
    fireEvent.click(mark);
    expect(marks()[0]).toBe(mark);
    expect(mark.isConnected).toBe(true);
  });
});
