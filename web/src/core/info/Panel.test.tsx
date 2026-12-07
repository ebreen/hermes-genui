// The anchored panel (direction A): on a board 560px or wider, details open beside their ⓘ, and fall back to the
// inline peek when they don't fit. jsdom lays nothing out, so every test says how big the board, the ⓘ and the
// panel are.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Block } from "../../registry";
import { Blocks } from "../Blocks";
import { popLayer, pushLayer } from "../overlays";
import { readBlocks } from "../readBlocks";
import { DrawBlocks } from "./context";
import { InfoBoard, useInfoBoard, type InfoBoardValue } from "./InfoBoard";
import { BoardInfoPanel } from "./InfoPanel";
import { useInfo } from "./useInfo";

let size = { width: 900, height: 1200 };
let mark = { left: 40, top: 100 };
let observers: (() => void)[] = [];
const resize = () => observers.forEach((cb) => cb());  // every ResizeObserver the board drew (board, peek)

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} }) as DOMRect;

beforeEach(() => {
  size = { width: 900, height: 1200 };
  mark = { left: 40, top: 100 };
  observers = [];
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.classList.contains("hb-blocks")) return rect(0, 0, size.width, size.height);
    if (this.classList.contains("hb-info-mark")) return rect(mark.left, mark.top, 22, 22);
    if (this.classList.contains("hb-info-panel")) return rect(0, 0, parseFloat(this.style.width) || 0, 300);
    return rect(0, 0, 0, 0);
  });
  vi.stubGlobal("ResizeObserver", vi.fn(function (this: unknown, cb: () => void) {
    observers.push(cb);
    return { observe: () => {}, disconnect: () => {} };
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const text = (t: string) => ({ type: "text", text: t });
const noted = (t: string, info: unknown[], title = "Hours") => ({ type: "callout", text: t, info, info_title: title });
const photo = { type: "images", images: [{ url: "https://x.example/a.jpg", caption: "Falls" }] };
const draw = (blocks: unknown[]) => render(<Blocks blocks={readBlocks(blocks)} />);
const theMark = () => screen.getByRole("button", { name: /^Details/ });
const dialogs = () => screen.queryAllByRole("dialog");
const regions = () => screen.queryAllByRole("region");
const widen = (width: number) => { size = { ...size, width }; act(() => resize()); };

describe("on a wide board", () => {
  it("opens the details as a dialog beside the ⓘ, with focus on its title", () => {
    draw([noted("Hello", [text("Open 9–5")])]);
    fireEvent.click(theMark());
    const panel = screen.getByRole("dialog", { name: "Hours" });
    expect(panel.getAttribute("aria-modal")).toBe("false");
    expect(panel.textContent).toContain("Open 9–5");
    expect(regions()).toEqual([]);
    expect(panel.parentElement!.classList.contains("hb-blocks")).toBe(true);
    expect(panel.dataset.side).toBe("right");
    expect(panel.style.left).toBe(`${40 + 22 + 8}px`);
    expect(panel.style.visibility).toBe("");
    expect(document.activeElement).toBe(screen.getByText("Hours"));
    expect(document.activeElement!.getAttribute("tabindex")).toBe("-1");
    expect(theMark().getAttribute("aria-expanded")).toBe("true");
  });

  it("is 340px wide for words and a facts list, 480px when a table is inside", () => {
    const table = { type: "table", columns: ["x", "y", "z"], rows: [["1", "2", "3"]] };
    const facts = { type: "table", columns: ["", ""], rows: [["Entry", "Free"]] };
    draw([noted("A", [text("words")], "A"), noted("B", [table], "B"), noted("C", [text("words"), facts], "C")]);
    fireEvent.click(screen.getByRole("button", { name: "Details: A" }));
    expect(screen.getByRole("dialog").style.width).toBe("340px");
    fireEvent.click(screen.getByRole("button", { name: "Details: B" }));
    expect(screen.getByRole("dialog").style.width).toBe("480px");
    fireEvent.click(screen.getByRole("button", { name: "Details: C" }));
    expect(screen.getByRole("dialog").style.width).toBe("340px");
  });

  it("sits left of an ⓘ at the board's right edge", () => {
    mark = { left: 860, top: 100 };
    draw([noted("Hello", [text("x")])]);
    fireEvent.click(theMark());
    expect(screen.getByRole("dialog").dataset.side).toBe("left");
  });

  it("Esc closes it and hands focus back to the ⓘ", () => {
    draw([noted("Hello", [text("x")])]);
    fireEvent.click(theMark());
    fireEvent.keyDown(window, { key: "Escape" });
    expect(dialogs()).toEqual([]);
    expect(document.activeElement).toBe(theMark());
    expect(theMark().getAttribute("aria-expanded")).toBe("false");
  });

  it("the ✕ closes it and hands focus back to the ⓘ; a second tap on the ⓘ closes it too", () => {
    draw([noted("Hello", [text("x")])]);
    fireEvent.click(theMark());
    fireEvent.click(screen.getByRole("button", { name: "Close details" }));
    expect(dialogs()).toEqual([]);
    expect(document.activeElement).toBe(theMark());
    fireEvent.click(theMark());
    expect(dialogs()).toHaveLength(1);
    fireEvent.click(theMark());
    expect(dialogs()).toEqual([]);
  });

  it("a photo opened large from the panel closes first on Esc, then the panel", () => {
    draw([noted("Hello", [photo])]);
    fireEvent.click(theMark());
    fireEvent.click(screen.getByRole("button", { name: "Falls" }));
    expect(dialogs()).toHaveLength(2);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(dialogs()).toHaveLength(1);
    expect(screen.getByRole("dialog", { name: "Hours" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(dialogs()).toEqual([]);
    expect(document.activeElement).toBe(theMark());
  });

  it("closes on a press outside it, but not on a press inside it, on its ⓘ, or in a photo over it", () => {
    draw([text("Elsewhere"), noted("Hello", [photo])]);
    fireEvent.click(theMark());
    const panel = screen.getByRole("dialog", { name: "Hours" });
    fireEvent.pointerDown(panel.querySelector(".hb-info-body")!);
    fireEvent.pointerDown(theMark());
    expect(dialogs()).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Falls" }));
    fireEvent.pointerDown(screen.getByRole("dialog", { name: "Falls" }));
    expect(screen.getByRole("dialog", { name: "Hours" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.pointerDown(screen.getByText("Elsewhere"));
    expect(dialogs()).toEqual([]);
  });

  it("leaves a press to a layer opened over it elsewhere on the page", () => {
    draw([text("Elsewhere"), noted("Hello", [text("x")])]);
    fireEvent.click(theMark());
    const over = pushLayer();
    fireEvent.pointerDown(screen.getByText("Elsewhere"));
    expect(dialogs()).toHaveLength(1);
    popLayer(over);
    fireEvent.pointerDown(screen.getByText("Elsewhere"));
    expect(dialogs()).toEqual([]);
  });

  it("a board too short for the panel opens the details inline instead", () => {
    size = { width: 900, height: 200 };
    draw([noted("Hello", [text("Open 9–5")])]);
    fireEvent.click(theMark());
    expect(dialogs()).toEqual([]);
    expect(screen.getByRole("region", { name: "Details: Hours" }).textContent).toContain("Open 9–5");
    expect(theMark().getAttribute("aria-expanded")).toBe("true");
  });

  it("follows the board across 560px while open: inline when narrow, a panel again when wide", () => {
    draw([noted("Hello", [text("x")])]);
    fireEvent.click(theMark());
    expect(dialogs()).toHaveLength(1);
    widen(400);
    expect(dialogs()).toEqual([]);
    expect(regions()).toHaveLength(1);
    expect(document.activeElement).toBe(theMark());
    widen(900);
    expect(regions()).toEqual([]);
    expect(dialogs()).toHaveLength(1);
  });

  it("finds a new place when the board narrows but stays wide", () => {
    mark = { left: 500, top: 100 };
    draw([noted("Hello", [text("x")])]);
    fireEvent.click(theMark());
    expect(screen.getByRole("dialog").dataset.side).toBe("right");
    widen(700);
    expect(screen.getByRole("dialog").dataset.side).toBe("left");
  });

  it("follows its ⓘ when a strip inside the board scrolls, but not on a scroll outside the board", () => {
    const { container } = draw([{ type: "upnext", items: [
      { date: "2026-12-10", title: "Flight", info: [text("Seat 4A")] },
      { date: "2026-12-12", title: "Dentist" },
    ] }]);
    fireEvent.click(theMark());
    expect(screen.getByRole("dialog").style.top).toBe(`${111 - 24}px`);
    mark = { left: 40, top: 300 };
    fireEvent.scroll(container.querySelector(".hb-up-row")!);
    expect(screen.getByRole("dialog").style.top).toBe(`${311 - 24}px`);
    // A page or chat scroll moves the board and the panel together: nothing to place again.
    mark = { left: 40, top: 500 };
    fireEvent.scroll(document);
    expect(screen.getByRole("dialog").style.top).toBe(`${311 - 24}px`);
  });

  it("is left alone when its own details scroll", () => {
    draw([noted("Hello", [text("x")])]);
    fireEvent.click(theMark());
    expect(screen.getByRole("dialog").style.top).toBe(`${111 - 24}px`);
    const measured = vi.mocked(HTMLElement.prototype.getBoundingClientRect).mock.calls.length;
    mark = { left: 40, top: 300 };
    fireEvent.scroll(screen.getByRole("dialog").querySelector(".hb-info-body")!);
    expect(screen.getByRole("dialog").style.top).toBe(`${111 - 24}px`);
    expect(vi.mocked(HTMLElement.prototype.getBoundingClientRect).mock.calls.length).toBe(measured);
  });

  it("is placed again when the window's height changes, so it stays inside the window", () => {
    const tall = window.innerHeight;
    try {
      mark = { left: 40, top: 300 };
      draw([noted("Hello", [text("x")])]);
      fireEvent.click(theMark());
      expect(screen.getByRole("dialog").style.top).toBe(`${311 - 24}px`);
      window.innerHeight = 500;
      act(() => { window.dispatchEvent(new Event("resize")); });
      // A 300px panel, 8px clear of the window's foot: 500 - 8 - 300.
      expect(screen.getByRole("dialog").style.top).toBe("192px");
    } finally {
      window.innerHeight = tall;
    }
  });

  it("closes when a tab switch from the keyboard takes its ⓘ off the page", () => {
    draw([{ type: "tabs", tabs: [
      { label: "One", blocks: [{ type: "list", items: [{ title: "Kempty Falls", info: [text("Entry free")] }] }] },
      { label: "Two", blocks: [text("Other")] },
    ] }]);
    fireEvent.click(theMark());
    expect(dialogs()).toHaveLength(1);
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowRight" });
    expect(screen.getByText("Other")).toBeTruthy();
    expect(dialogs()).toEqual([]);
  });

  it("closes when a live update takes its item off the board, and never places against it", () => {
    const view = draw([noted("Hello", [text("x")])]);
    fireEvent.click(theMark());
    const measured = vi.mocked(HTMLElement.prototype.getBoundingClientRect).mock.contexts;
    const placed = measured.length;
    view.rerender(<Blocks blocks={readBlocks([text("Replaced")])} />);
    expect(dialogs()).toEqual([]);
    expect(regions()).toEqual([]);
    expect(measured.slice(placed).some((el) => (el as HTMLElement).classList.contains("hb-info-mark"))).toBe(false);
  });
});

describe("a live update while the panel is open", () => {
  it("keeps the details open when blocks are added above, and places them by the ⓘ's new spot", () => {
    const view = draw([noted("Hello", [text("Open 9–5")])]);
    fireEvent.click(theMark());
    expect(screen.getByRole("dialog").style.top).toBe(`${111 - 24}px`);
    mark = { left: 40, top: 300 };
    view.rerender(<Blocks blocks={readBlocks([text("New first"), noted("Hello", [text("Open 9–5")])])} />);
    const panel = screen.getByRole("dialog", { name: "Hours" });
    expect(panel.textContent).toContain("Open 9–5");
    expect(panel.style.top).toBe(`${311 - 24}px`);
    expect(theMark().getAttribute("aria-expanded")).toBe("true");
  });

  it("follows an ⓘ that stays put on the page but moves (a block above it grew)", () => {
    const view = draw([text("Short"), noted("Hello", [text("x")])]);
    const before = theMark();
    fireEvent.click(before);
    mark = { left: 40, top: 400 };
    view.rerender(<Blocks blocks={readBlocks([text("Much longer now"), noted("Hello", [text("x")])])} />);
    expect(theMark()).toBe(before);
    const panel = screen.getByRole("dialog");
    expect(panel.style.top).toBe(`${411 - 24}px`);
    expect(panel.style.getPropertyValue("--hb-info-notch")).toBe("24px");
  });

  it("stays the same panel when rows are reordered or added: never drawn afresh, focus left where it is", () => {
    const columns = [{ id: "shop", label: "Shop" }];
    const table = (rows: object[]) => [{ type: "table", caption: "Shops", columns, rows }];
    const a = { shop: "A", info: [text("A info")] };
    const b = { shop: "B" };
    const c = { shop: "C", info: [text("C info")] };
    const d = { shop: "D", info: [text("D info")] };
    const view = draw(table([a, b, c]));
    fireEvent.click(screen.getByRole("button", { name: "Details: A" }));
    const panel = screen.getByRole("dialog", { name: "A" });
    const close = screen.getByRole("button", { name: "Close details" });
    close.focus();
    view.rerender(<Blocks blocks={readBlocks(table([c, b, a]))} />);
    expect(screen.getByRole("dialog", { name: "A" })).toBe(panel);
    view.rerender(<Blocks blocks={readBlocks(table([d, a, b, c]))} />);
    expect(screen.getByRole("dialog", { name: "A" })).toBe(panel);
    expect(dialogs()).toHaveLength(1);
    expect(document.activeElement).toBe(close);
    expect(panel.textContent).toContain("A info");
  });

  it("shows the item's new details and title", () => {
    const view = draw([noted("Hello", [text("Open 9–5")])]);
    fireEvent.click(theMark());
    view.rerender(<Blocks blocks={readBlocks([noted("Hello", [text("Closed today")], "Today")])} />);
    const panel = screen.getByRole("dialog", { name: "Today" });
    expect(panel.textContent).toContain("Closed today");
    expect(panel.textContent).not.toContain("Open 9–5");
  });

  it("shows what now sits at the open item's place, never the old item's details", () => {
    const view = render(<TestBoard />);
    fireEvent.click(theMark());
    view.rerender(<TestBoard info="Tickets at the gate" title="Mall Road" />);
    const panel = screen.getByRole("dialog", { name: "Mall Road" });
    expect(panel.textContent).toContain("Tickets at the gate");
    expect(board.open).toMatchObject({ title: "Mall Road", mode: "panel" });
  });

  it("closes when the item's details go away", () => {
    const view = draw([noted("Hello", [text("x")])]);
    fireEvent.click(theMark());
    view.rerender(<Blocks blocks={readBlocks([{ type: "callout", text: "Hello" }])} />);
    expect(dialogs()).toEqual([]);
    cleanup();
    const again = render(<TestBoard />);
    fireEvent.click(theMark());
    again.rerender(<TestBoard info="" />);
    expect(board.open).toBeNull();
    expect(dialogs()).toEqual([]);
  });

  it("settles: an item that builds its details afresh on every draw does not redraw the board", () => {
    const view = render(<TestBoard />);
    fireEvent.click(theMark());
    const opened = board.open;
    view.rerender(<TestBoard />);
    expect(board.open).toBe(opened);
  });
});

// showPeek, through a board whose item and probe say what the board holds.
let board: InfoBoardValue;
function Probe() {
  board = useInfoBoard();
  return null;
}
// Its details are built afresh on every draw, as an item may: the board must not redraw for each.
function Item({ info = "Entry free", title = "Kempty Falls" }: { info?: string; title?: string }) {
  const i = useInfo({ info: info ? [text(info) as Block] : [], title, id: "items.0" });
  return <div>{i.mark}{i.peek}</div>;
}
function TestBoard({ info, title }: { info?: string; title?: string }) {
  const root = useRef<HTMLDivElement | null>(null);
  const drawText = (blocks: Block[]) => blocks.map((b, k) => <p key={k}>{(b as { text: string }).text}</p>);
  return (
    <InfoBoard boardRef={root}>
      <DrawBlocks.Provider value={drawText}>
        <div className="hb-blocks" ref={root}><Item info={info} title={title} /><Probe /><BoardInfoPanel /></div>
      </DrawBlocks.Provider>
    </InfoBoard>
  );
}

describe("showPeek", () => {
  it("turns the open panel into a peek, and does nothing for other details", () => {
    render(<TestBoard />);
    fireEvent.click(theMark());
    expect(board.open).toMatchObject({ id: "#items.0", mode: "panel" });
    const before = board.open;
    act(() => board.showPeek("#items.1"));
    expect(board.open).toBe(before);
    expect(dialogs()).toHaveLength(1);
    act(() => board.showPeek("#items.0"));
    expect(board.open).toMatchObject({ id: "#items.0", mode: "peek" });
    expect(dialogs()).toEqual([]);
    expect(screen.getByRole("region", { name: "Details: Kempty Falls" }).textContent).toContain("Entry free");
    const peeked = board.open;
    act(() => board.showPeek("#items.0"));
    expect(board.open).toBe(peeked);
  });

  it("does nothing when nothing is open", () => {
    render(<TestBoard />);
    act(() => board.showPeek("#items.0"));
    expect(board.open).toBeNull();
  });
});
