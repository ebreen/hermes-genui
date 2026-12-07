// The details core: one board's open state, the ⓘ mark and the inline peek it opens on a narrow board.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Block } from "../../registry";
import { BlockSlot } from "../blockState";
import { Blocks } from "../Blocks";
import { readBlocks } from "../readBlocks";
import { DrawBlocks, InInfo } from "./context";
import { InfoBoard, useInfoBoard, type OpenInfo } from "./InfoBoard";
import { useInfo } from "./useInfo";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const board = (blocks: unknown[]) => render(<Blocks blocks={readBlocks(blocks)} />).container.innerHTML;

describe("a board with no details", () => {
  // Captured from the code before the details core existed: these boards must keep drawing exactly this DOM.
  it("draws plain blocks as before", () => {
    expect(board([
      { type: "heading", text: "Plan" },
      { type: "text", text: "Leave at **7:10**" },
      { type: "callout", tone: "tip", title: "Packing", text: "Bring a jacket" },
      { type: "list", items: [{ title: "Kempty Falls", subtitle: "Waterfall", value: "Free" }] },
      { type: "table", columns: ["A", "B"], rows: [["1", "2"]] },
      { type: "badge", text: "New" },
    ])).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-heading">Plan</div></div><div class="hb-slot" style="display: contents;"><div class="hb-text">Leave at <strong>7:10</strong></div></div><div class="hb-slot" style="display: contents;"><div class="hb-callout hb-callout-tip"><span class="hb-callout-icon"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"></path></svg></span><div class="hb-callout-body"><div class="hb-callout-title">Packing</div><div>Bring a jacket</div></div></div></div><div class="hb-slot" style="display: contents;"><div class="hb-card hb-list"><div class="hb-list-row"><span class="hb-list-initial" style="background: var(--hb-chart-1);" aria-hidden="true">K</span><span class="hb-list-body"><span class="hb-list-title">Kempty Falls</span><span class="hb-list-subtitle">Waterfall</span></span><span class="hb-list-tail"><span class="hb-list-value">Free</span></span></div></div></div><div class="hb-slot" style="display: contents;"><div class="hb-card hb-table-card"><div class="hb-table-scroll"><table class="hb-table"><thead><tr><th class="hb-num hb-first"><button type="button"><span>A</span><span class="hb-sort" aria-hidden="true">↕</span></button></th><th class="hb-num"><button type="button"><span>B</span><span class="hb-sort" aria-hidden="true">↕</span></button></th></tr></thead><tbody><tr><td class="hb-num hb-first">1</td><td class="hb-num">2</td></tr></tbody></table></div></div></div><div class="hb-slot" style="display: contents;"><div class="hb-badge"><span class="hb-chip hb-chip-plain">New</span></div></div></div>"`);
  });

  it("draws containers and placed blocks as before", () => {
    expect(board([
      { type: "row", children: [{ type: "callout", text: "a" }, { type: "stat", label: "Rain", value: 3 }] },
      { type: "section", title: "More", children: [{ type: "text", text: "inside" }] },
      { type: "callout", text: "centred", align: "center", text_align: "center" },
    ])).toMatchInlineSnapshot(`"<div class="hb-blocks"><div class="hb-slot" style="display: contents;"><div class="hb-row"><div class="hb-row-cell"><div class="hb-callout hb-callout-info"><span class="hb-callout-icon"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"></circle><path d="M12 11v5M12 8v.01"></path></svg></span><div class="hb-callout-body"><div>a</div></div></div></div><div class="hb-row-cell"><div class="hb-card hb-kpi"><div class="hb-kpi-label">Rain</div><div class="hb-kpi-value">3</div></div></div></div></div><div class="hb-slot" style="display: contents;"><div class="hb-card hb-section"><div class="hb-card-title">More</div><div class="hb-section-body"><div class="hb-slot" style="display: contents;"><div class="hb-text">inside</div></div></div></div></div><div class="hb-slot" style="display: contents;"><div class="hb-place hb-place-center hb-ta-center" data-align="center" data-text-align="center"><div class="hb-callout hb-callout-info"><span class="hb-callout-icon"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"></circle><path d="M12 11v5M12 8v.01"></path></svg></span><div class="hb-callout-body"><div>centred</div></div></div></div></div></div>"`);
  });
});

const text = (t: string) => ({ type: "text", text: t });
const noted = (t: string, info: unknown[], more: object = {}) => ({ type: "callout", text: t, info, ...more });
const marks = () => screen.queryAllByRole("button", { name: /^Details(: |$)/ });
const regions = () => screen.queryAllByRole("region");

describe("the corner mark on a block with its own details", () => {
  it("a callout with info shows one mark named after its info title", () => {
    render(<Blocks blocks={readBlocks([noted("Hello", [text("Open 9–5")], { info_title: "Opening hours" })])} />);
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Opening hours"]);
    expect(document.querySelector(".hb-info-corner > .hb-info-mark")).toBeTruthy();
  });

  it("names the mark after the block's own title, else just Details", () => {
    render(<Blocks blocks={readBlocks([
      noted("Bring a jacket", [text("a")], { title: "Packing" }),
      noted("Untitled", [text("b")]),
    ])} />);
    expect(marks().map((m) => m.getAttribute("aria-label"))).toEqual(["Details: Packing", "Details"]);
  });

  it("a block that takes no details of its own draws exactly as without them, even when handed some", () => {
    const plain = render(<Blocks blocks={[text("Hi") as Block]} />).container.innerHTML;
    cleanup();
    const handed = render(<Blocks blocks={[{ ...text("Hi"), info: [text("x")] } as Block]} />).container.innerHTML;
    expect(handed).toBe(plain);
    expect(marks()).toEqual([]);
  });

  it("opens a region with the details on a tap, and closes it on a second", () => {
    render(<Blocks blocks={readBlocks([noted("Hello", [text("Open 9–5")], { info_title: "Hours" })])} />);
    const mark = marks()[0];
    expect(mark.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(mark);
    const region = screen.getByRole("region", { name: "Details: Hours" });
    expect(region.textContent).toContain("Open 9–5");
    expect(mark.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(mark);
    expect(regions()).toEqual([]);
    expect(mark.getAttribute("aria-expanded")).toBe("false");
  });

  it("opens one at a time: opening the second closes the first", () => {
    render(<Blocks blocks={readBlocks([
      noted("One", [text("first details")], { info_title: "One" }),
      noted("Two", [text("second details")], { info_title: "Two" }),
    ])} />);
    const [one, two] = marks();
    fireEvent.click(one);
    fireEvent.click(two);
    expect(regions().map((r) => r.getAttribute("aria-label"))).toEqual(["Details: Two"]);
    expect(one.getAttribute("aria-expanded")).toBe("false");
    expect(two.getAttribute("aria-expanded")).toBe("true");
  });

  it("the ✕ closes the details and hands focus back to the mark", () => {
    render(<Blocks blocks={readBlocks([noted("Hello", [text("x")], { info_title: "Hours" })])} />);
    fireEvent.click(marks()[0]);
    fireEvent.click(screen.getByRole("button", { name: "Close details" }));
    expect(regions()).toEqual([]);
    expect(document.activeElement).toBe(marks()[0]);
  });

  it("Esc closes the details and hands focus back to the mark, wherever focus was", () => {
    render(<Blocks blocks={readBlocks([noted("Hello", [text("x")], { info_title: "Hours" })])} />);
    fireEvent.click(marks()[0]);
    screen.getByRole("button", { name: "Close details" }).focus();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(regions()).toEqual([]);
    expect(document.activeElement).toBe(marks()[0]);
    fireEvent.click(marks()[0]);
    (document.activeElement as HTMLElement).blur();  // focus out on the page: Esc still closes the open details
    fireEvent.keyDown(window, { key: "Escape" });
    expect(regions()).toEqual([]);
  });

  it("Esc typed outside the board (the chat's composer) leaves the details open and the typing where it is", () => {
    render(<>
      <Blocks blocks={readBlocks([noted("Hello", [text("x")], { info_title: "Hours" })])} />
      <textarea aria-label="Message" />
    </>);
    fireEvent.click(marks()[0]);
    const composer = screen.getByRole("textbox", { name: "Message" });
    composer.focus();
    fireEvent.keyDown(composer, { key: "Escape" });
    expect(regions()).toHaveLength(1);
    expect(document.activeElement).toBe(composer);
  });

  it("an Esc on the board closes the details even when the host marked it handled (the Webapp does, every time)", () => {
    render(<Blocks blocks={readBlocks([noted("Hello", [text("x")], { info_title: "Hours" })])} />);
    fireEvent.click(marks()[0]);
    const handled = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    handled.preventDefault();
    act(() => { window.dispatchEvent(handled); });
    expect(regions()).toEqual([]);
  });

  it("one Esc closes one set of details: the board's peek opened last, then the other", () => {
    render(<>
      <Blocks blocks={readBlocks([noted("One", [text("first")], { info_title: "One" })])} />
      <Blocks blocks={readBlocks([noted("Two", [text("second")], { info_title: "Two" })])} />
    </>);
    const [one, two] = marks();
    fireEvent.click(one);
    fireEvent.click(two);
    expect(regions()).toHaveLength(2);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(regions().map((r) => r.getAttribute("aria-label"))).toEqual(["Details: One"]);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(regions()).toEqual([]);
  });

  it("a photo opened large from the details closes first on Esc, then the details", () => {
    const photo = { type: "images", images: [{ url: "https://x.example/a.jpg", caption: "Falls" }] };
    render(<Blocks blocks={readBlocks([noted("Hello", [photo], { info_title: "Hours" })])} />);
    fireEvent.click(marks()[0]);
    fireEvent.click(screen.getByRole("button", { name: "Falls" }));
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryAllByRole("dialog")).toEqual([]);
    expect(regions()).toHaveLength(1);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(regions()).toEqual([]);
  });

  it("other keys leave the details open", () => {
    render(<Blocks blocks={readBlocks([noted("Hello", [text("x")], { info_title: "Hours" })])} />);
    fireEvent.click(marks()[0]);
    fireEvent.keyDown(window, { key: "Enter" });
    expect(regions()).toHaveLength(1);
  });

  it("a block inside open details shows no mark, even one handed details past the reader", () => {
    const inner = { type: "callout", tone: "info", text: "Inner", info: [text("deeper")] } as Block;
    const outer = { type: "callout", tone: "info", text: "Outer", info: [inner], infoTitle: "Outer" } as Block;
    render(<Blocks blocks={[outer]} />);
    fireEvent.click(marks()[0]);
    expect(screen.getByRole("region").textContent).toContain("Inner");
    expect(marks()).toHaveLength(1);
  });

  it("the board drawn again (as the Expand view does) mounts with nothing open", () => {
    const blocks = readBlocks([noted("Hello", [text("x")])]);
    const first = render(<Blocks blocks={blocks} />);
    fireEvent.click(marks()[0]);
    expect(regions()).toHaveLength(1);
    const again = render(<Blocks blocks={blocks} />);
    const fresh = again.container.querySelector(".hb-info-mark")!;
    expect(fresh.getAttribute("aria-expanded")).toBe("false");
    expect(again.container.querySelector("[role=region]")).toBeNull();
    first.unmount();
    expect(regions()).toEqual([]);
  });

  it("scrolls the peek into view, smoothly unless motion is reduced", () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    render(<Blocks blocks={readBlocks([noted("Hello", [text("x")])])} />);
    fireEvent.click(marks()[0]);
    expect(scroll).toHaveBeenLastCalledWith({ block: "nearest", behavior: "smooth" });
    fireEvent.click(marks()[0]);
    window.matchMedia = vi.fn((q: string) => ({ matches: q.includes("reduce") }) as MediaQueryList);
    fireEvent.click(marks()[0]);
    expect(scroll).toHaveBeenLastCalledWith({ block: "nearest", behavior: "auto" });
    delete (window as { matchMedia?: unknown }).matchMedia;
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });
});

// A board with an item that uses the hook, drawn without Blocks so the item can say what a block will say.
const drawText = (blocks: Block[]) => blocks.map((b, i) => <p key={i}>{(b as { text: string }).text}</p>);

function TestBoard({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement | null>(null);
  return (
    <InfoBoard boardRef={root}>
      <DrawBlocks.Provider value={drawText}><div className="hb-blocks" ref={root}>{children}</div></DrawBlocks.Provider>
    </InfoBoard>
  );
}

let seen: { open: OpenInfo | null; wide: boolean } = { open: null, wide: false };
function Watch() {
  const b = useInfoBoard();
  seen = { open: b.open, wide: b.wide };
  return null;
}

// `wrap` draws the ⓘ inside a span, so switching it draws the ⓘ afresh while the item stays.
function Item({ id, info, wrap = false, onTap = () => {}, onKey = () => {} }: {
  id: string; info?: Block[]; wrap?: boolean; onTap?: () => void; onKey?: () => void;
}) {
  const i = useInfo({ info, title: "Kempty Falls", meta: "10:00 · Kempty Falls Road", id });
  return (
    <>
      <div data-testid={`item-${id}`} data-has={String(i.has)} onClick={onTap} onKeyDown={onKey}>
        Kempty {wrap ? <span>{i.mark}</span> : i.mark}
        <button type="button" onClick={i.open}>open {id}</button>
      </div>
      {i.peek}
    </>
  );
}

describe("useInfo", () => {
  const INFO = [text("Entry free")] as Block[];

  it("has nothing to show without info, or inside details", () => {
    render(
      <TestBoard>
        <Item id="a" />
        <Item id="b" info={[]} />
        <InInfo.Provider value={true}><Item id="c" info={INFO} /></InInfo.Provider>
        <Item id="d" info={INFO} />
      </TestBoard>,
    );
    expect(["a", "b", "c", "d"].map((id) => screen.getByTestId(`item-${id}`).dataset.has))
      .toEqual(["false", "false", "false", "true"]);
    expect(marks()).toHaveLength(1);
  });

  it("names the open item by its block's slot and its index path, with the mark as anchor", () => {
    render(<TestBoard><BlockSlot.Provider value="list:0"><Item id="items.2" info={INFO} /></BlockSlot.Provider><Watch /></TestBoard>);
    fireEvent.click(marks()[0]);
    expect(seen.open).toMatchObject({ id: "list:0#items.2", title: "Kempty Falls", info: INFO, mode: "peek" });
    expect(seen.open!.anchor).toBe(marks()[0]);
  });

  it("the peek shows the title, the meta and the details", () => {
    render(<TestBoard><Item id="x" info={INFO} /></TestBoard>);
    fireEvent.click(marks()[0]);
    const region = screen.getByRole("region", { name: "Details: Kempty Falls" });
    expect(region.textContent).toContain("10:00 · Kempty Falls Road");
    expect(region.textContent).toContain("Entry free");
  });

  it("open() toggles the same details the mark does", () => {
    render(<TestBoard><Item id="x" info={INFO} /></TestBoard>);
    fireEvent.click(screen.getByRole("button", { name: "open x" }));
    expect(regions()).toHaveLength(1);
    expect(marks()[0].getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "open x" }));
    expect(regions()).toEqual([]);
  });

  it("the mark never fires the item's own tap, by click or by key", () => {
    const onTap = vi.fn();
    const onKey = vi.fn();
    render(<TestBoard><Item id="x" info={INFO} onTap={onTap} onKey={onKey} /></TestBoard>);
    fireEvent.click(marks()[0]);
    fireEvent.keyDown(marks()[0], { key: "Enter" });
    fireEvent.keyDown(marks()[0], { key: " " });
    expect(onTap).not.toHaveBeenCalled();
    expect(onKey).not.toHaveBeenCalled();
    fireEvent.keyDown(marks()[0], { key: "Tab" });
    expect(onKey).toHaveBeenCalledTimes(1);
  });

  it("open details follow their item's ⓘ when it is drawn afresh", () => {
    const view = render(<TestBoard><Item id="x" info={INFO} /><Watch /></TestBoard>);
    fireEvent.click(marks()[0]);
    const before = marks()[0];
    view.rerender(<TestBoard><Item id="x" info={INFO} wrap /><Watch /></TestBoard>);
    expect(marks()[0]).not.toBe(before);
    expect(seen.open!.anchor).toBe(marks()[0]);
    expect(regions()).toHaveLength(1);
    expect(marks()[0].getAttribute("aria-expanded")).toBe("true");
  });

  it("outside a board, nothing is shown", () => {
    render(<Item id="x" info={INFO} />);
    expect(screen.getByTestId("item-x").dataset.has).toBe("false");
  });
});

describe("the board's width", () => {
  it("counts an unmeasured board as narrow, and follows the board across 560px", () => {
    let width = 0;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      () => ({ width, height: 400, left: 0, top: 0, right: width, bottom: 400, x: 0, y: 0 }) as DOMRect);
    let fire = () => {};
    const observer = vi.fn(function (this: unknown, cb: () => void) {
      fire = cb;
      return { observe: () => {}, disconnect: () => {} };
    });
    vi.stubGlobal("ResizeObserver", observer);
    render(<TestBoard><Watch /></TestBoard>);
    expect(seen.wide).toBe(false);
    width = 900;
    act(() => fire());
    expect(seen.wide).toBe(true);
    width = 560;
    act(() => fire());
    expect(seen.wide).toBe(true);
    width = 559;
    act(() => fire());
    expect(seen.wide).toBe(false);
    vi.unstubAllGlobals();
  });
});
