// Details laid out by GenUI (InfoContent.tsx, arrange.ts): the heading row, the collage, the facts list and the
// action row, in the wide panel and the compact peek. jsdom lays nothing out, so every test says how big the board,
// the ⓘ and the panel are (as Panel.test.tsx does).
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useContext, useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Block } from "../../registry";
import { BlockSlot } from "../blockState";
import { Blocks } from "../Blocks";
import type { Align } from "../fields";
import { readBlocks } from "../readBlocks";
import { DrawBlocks, HostCapsContext, type HostCaps } from "./context";
import { InfoBoard } from "./InfoBoard";
import { BoardInfoPanel } from "./InfoPanel";
import { useInfo } from "./useInfo";

let size = { width: 900, height: 1200 };
let resize = () => {};
const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} }) as DOMRect;

beforeEach(() => {
  size = { width: 900, height: 1200 };
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.classList.contains("hb-blocks")) return rect(0, 0, size.width, size.height);
    if (this.classList.contains("hb-info-mark")) return rect(40, 100, 22, 22);
    if (this.classList.contains("hb-info-panel")) return rect(0, 0, parseFloat(this.style.width) || 0, 300);
    return rect(0, 0, 0, 0);
  });
  vi.stubGlobal("ResizeObserver", vi.fn(function (this: unknown, cb: () => void) {
    resize = cb;
    return { observe: () => {}, disconnect: () => {} };
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const PHOTO = { url: "https://upload.wikimedia.org/kempty.jpg", caption: "Main cascade", source: "Wikimedia" };
const KEMPTY = [
  { type: "images", images: [PHOTO] },
  { type: "text", text: "A tiered waterfall into a shallow pool. Calmer before noon." },
  { type: "table", columns: ["", ""], rows: [["Entry", "Free · ropeway ₹150"], ["Hours", "08:00–17:00"]] },
  { type: "link", text: "Directions", url: "https://maps.google.com/?q=Kempty+Falls" },
  { type: "button", label: "Tell me more", run: "Tell me more about Kempty Falls" },
];
const stop = (info: unknown[] = KEMPTY) => ({ type: "callout", text: "Kempty Falls", info, info_title: "Kempty Falls" });
type Board = { caps?: HostCaps; align?: Align; textAlign?: Align };
const draw = (blocks: unknown[], { caps, align, textAlign }: Board = {}) => render(
  <HostCapsContext.Provider value={caps ?? { remoteImages: true, openOutside: true }}>
    <Blocks blocks={readBlocks(blocks)} boardAlign={align} boardTextAlign={textAlign} />
  </HostCapsContext.Provider>,
);
const theMark = () => screen.getByRole("button", { name: /^Details/ });
const narrow = () => { size = { ...size, width: 400 }; };
const widen = (width: number) => { size = { ...size, width }; act(() => resize()); };
/** The open details: the panel on a wide board, the peek on a narrow one. */
const details = () => screen.queryByRole("dialog", { name: "Kempty Falls" })
  ?? screen.getByRole("region", { name: "Details: Kempty Falls" });
const parts = (root: HTMLElement) =>
  Array.from(root.querySelector(".hb-info-body")!.children).map((el) => el.className.split(" ")[0]);

describe("the heading row", () => {
  it("shows the title and, under it, a timeline stop's time and place", () => {
    render(<StopBoard />);
    fireEvent.click(theMark());
    const panel = screen.getByRole("dialog", { name: "Kempty Falls" });
    expect(panel.querySelector(".hb-info-title")!.textContent).toBe("Kempty Falls");
    expect(panel.querySelector(".hb-info-meta")!.textContent).toBe("10:00 · Kempty Falls Road");
  });
});

describe("a day's weather in details", () => {
  it("draws the weather card itself, in the panel and in the peek", () => {
    const sky = { type: "weather", temp: 14, place: "Mussoorie", condition: "Showers", high: 17, low: 9 };
    draw([stop([sky, { type: "text", text: "Pack a rain jacket." }])]);
    fireEvent.click(theMark());
    const card = details().querySelector(".hb-weather")!;
    expect(card.textContent).toContain("Showers in Mussoorie");
    expect(card.querySelector(".hb-weather-temp")!.textContent).toMatch(/14/);
    cleanup();
    narrow();
    draw([stop([sky])]);
    fireEvent.click(theMark());
    expect(details().querySelector(".hb-weather")!.textContent).toContain("Showers in Mussoorie");
  });
});

describe("the Kempty Falls details", () => {
  it("in the panel: collage, words, facts, then the action row", () => {
    draw([stop()]);
    fireEvent.click(theMark());
    const panel = details();
    expect(panel.getAttribute("role")).toBe("dialog");
    expect(parts(panel)).toEqual(["hb-collage", "hb-text", "hb-info-facts", "hb-info-actions"]);
    expect(panel.querySelector(".hb-info-body")!.classList.contains("hb-info-compact")).toBe(false);
    expect(panel.querySelector(".hb-photo-strip")).toBeNull();
    expect(within(panel).getByRole("button", { name: "Main cascade" }).querySelector("img")!.getAttribute("src"))
      .toBe(PHOTO.url);
    const facts = panel.querySelector("dl.hb-info-facts")!;
    expect(Array.from(facts.querySelectorAll("dt"), (el) => el.textContent)).toEqual(["Entry", "Hours"]);
    expect(Array.from(facts.querySelectorAll("dd"), (el) => el.textContent)).toEqual(["Free · ropeway ₹150", "08:00–17:00"]);
    const row = panel.querySelector<HTMLElement>(".hb-info-actions")!;
    expect(within(row).getByRole("link", { name: "Directions" })).toBeTruthy();
    expect(within(row).getByRole("button", { name: "Tell me more" })).toBeTruthy();
  });

  it("keeps the facts where the model wrote the table, under its heading", () => {
    draw([stop([
      { type: "heading", text: "Fees" },
      { type: "table", columns: ["", ""], rows: [["Entry", "Free"]] },
      { type: "heading", text: "Getting there" },
      { type: "text", text: "Taxi from the Library Chowk" },
      { type: "button", label: "Tell me more", run: "Tell me more about Kempty Falls" },
    ])]);
    fireEvent.click(theMark());
    expect(parts(details())).toEqual(["hb-heading", "hb-info-facts", "hb-heading", "hb-text", "hb-info-actions"]);
    expect(details().querySelector(".hb-heading")!.textContent).toBe("Fees");
  });

  it("in the peek: the same parts, compact", () => {
    narrow();
    draw([stop()]);
    fireEvent.click(theMark());
    const peek = details();
    expect(peek.getAttribute("role")).toBe("region");
    expect(parts(peek)).toEqual(["hb-collage", "hb-text", "hb-info-facts", "hb-info-actions"]);
    expect(peek.querySelector(".hb-info-body")!.classList.contains("hb-info-compact")).toBe(true);
    expect(peek.querySelector(".hb-collage")!.classList.contains("hb-collage-compact")).toBe(true);
  });

  it("without remote images: no photo, one quiet line of captions", () => {
    draw([stop()], { caps: { remoteImages: false, openOutside: true } });
    fireEvent.click(theMark());
    const panel = details();
    expect(panel.querySelector("img")).toBeNull();
    expect(panel.querySelector(".hb-info-captions")!.textContent).toBe("Main cascade");
    expect(parts(panel)).toEqual(["hb-info-captions", "hb-text", "hb-info-facts", "hb-info-actions"]);
  });

  it("without opening outside: no link, the button stays", () => {
    draw([stop()], { caps: { remoteImages: true, openOutside: false } });
    fireEvent.click(theMark());
    const panel = details();
    expect(within(panel).queryByRole("link", { name: "Directions" })).toBeNull();
    expect(within(panel).getByRole("button", { name: "Tell me more" })).toBeTruthy();
  });

  it("without opening outside: a button that opens a page is left out too", () => {
    draw([stop([{ type: "text", text: "Book ahead" }, { type: "button", label: "Book", url: "https://x.example" }])],
      { caps: { remoteImages: true, openOutside: false } });
    fireEvent.click(theMark());
    const panel = details();
    expect(panel.textContent).toContain("Book ahead");
    expect(panel.querySelector('a[href="https://x.example"]')).toBeNull();
    expect(within(panel).queryByText("Book")).toBeNull();
  });
});

describe("the collage", () => {
  const five = [1, 2, 3, 4, 5].map((n) => ({ url: `https://x.example/${n}.jpg`, caption: `Photo ${n}` }));
  const tiles = () => Array.from(details().querySelectorAll<HTMLElement>(".hb-collage-tile"));

  it("shows one large and two small in the panel, with +N on the last", () => {
    draw([stop([{ type: "images", images: five }])]);
    fireEvent.click(theMark());
    expect(tiles().map((t) => t.getAttribute("aria-label"))).toEqual(["Photo 1", "Photo 2", "Show all 5 photos"]);
    expect(tiles()[2].querySelector(".hb-collage-more")!.textContent).toBe("+2");
    expect(tiles()[2].getAttribute("aria-expanded")).toBe("false");
    expect(details().querySelectorAll(".hb-collage-more")).toHaveLength(1);
  });

  it("opens out in place on +N to show every photo, each opening large, and closes up again", () => {
    draw([stop([{ type: "images", images: five }])]);
    fireEvent.click(theMark());
    fireEvent.click(within(details()).getByRole("button", { name: "Show all 5 photos" }));
    expect(details().querySelector(".hb-collage-all")).toBeTruthy();
    expect(tiles().map((t) => t.getAttribute("aria-label"))).toEqual(five.map((p) => p.caption));
    expect(details().querySelector(".hb-collage-more")).toBeNull();
    expect(document.activeElement).toBe(tiles()[2]);
    for (const p of five) {
      fireEvent.click(within(details()).getByRole("button", { name: p.caption }));
      expect(screen.getByRole("dialog", { name: p.caption }).querySelector("img")!.getAttribute("src")).toBe(p.url);
      fireEvent.keyDown(window, { key: "Escape" });
      expect(screen.queryByRole("dialog", { name: p.caption })).toBeNull();
    }
    expect(screen.getByRole("dialog", { name: "Kempty Falls" })).toBeTruthy();
    fireEvent.click(within(details()).getByRole("button", { name: "Fewer photos" }));
    expect(tiles().map((t) => t.getAttribute("aria-label"))).toEqual(["Photo 1", "Photo 2", "Show all 5 photos"]);
    expect(document.activeElement).toBe(tiles()[2]);
  });

  it("opens out in the peek too, two across", () => {
    narrow();
    draw([stop([{ type: "images", images: five }])]);
    fireEvent.click(theMark());
    fireEvent.click(within(details()).getByRole("button", { name: "Show all 5 photos" }));
    expect(tiles()).toHaveLength(5);
    expect(details().querySelector(".hb-collage")!.className).toBe("hb-collage hb-collage-all hb-collage-compact");
  });

  it("shows two side by side in the peek, with +N on the second", () => {
    narrow();
    draw([stop([{ type: "images", images: five }])]);
    fireEvent.click(theMark());
    expect(tiles()).toHaveLength(2);
    expect(tiles()[1].querySelector(".hb-collage-more")!.textContent).toBe("+3");
  });

  it("shows no +N when every photo fits", () => {
    draw([stop([{ type: "images", images: five.slice(0, 3) }])]);
    fireEvent.click(theMark());
    expect(tiles()).toHaveLength(3);
    expect(details().querySelector(".hb-collage-more")).toBeNull();
  });

  it("leaves out a photo that fails to load, and goes when none load", () => {
    draw([stop([{ type: "images", images: five.slice(0, 2) }, { type: "text", text: "Words" }])]);
    fireEvent.click(theMark());
    fireEvent.error(tiles()[0].querySelector("img")!);
    expect(tiles().map((t) => t.getAttribute("aria-label"))).toEqual(["Photo 2"]);
    fireEvent.error(tiles()[0].querySelector("img")!);
    expect(details().querySelector(".hb-collage")).toBeNull();
    expect(details().textContent).toContain("Words");
  });

  it("opens a photo large on a tap; Esc closes the photo first, then the panel", () => {
    draw([stop()]);
    fireEvent.click(theMark());
    fireEvent.click(within(details()).getByRole("button", { name: "Main cascade" }));
    const large = screen.getByRole("dialog", { name: "Main cascade" });
    expect(large.classList.contains("hb-photo-overlay")).toBe(true);
    expect(large.textContent).toContain("Wikimedia");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Main cascade" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Kempty Falls" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryAllByRole("dialog")).toEqual([]);
    expect(document.activeElement).toBe(theMark());
  });
});

describe("placement inside details", () => {
  it("a board placed and worded in the centre still draws its details' blocks left", () => {
    for (const set of [() => {}, narrow]) {
      set();
      draw([stop([{ type: "text", text: "Words" }, { type: "callout", text: "Bring water" }])],
        { align: "center", textAlign: "center" });
      // the board's own block is centred, its words too
      expect(document.querySelector(".hb-place.hb-place-center.hb-ta-center")).toBeTruthy();
      fireEvent.click(theMark());
      expect(details().querySelector(".hb-place")).toBeNull();
      expect(details().textContent).toContain("Bring water");
      cleanup();
    }
  });

  it("a block in details hangs on the same slot chain in the panel and in the peek", () => {
    render(<StopBoard slot="timeline:0" />);
    seen.length = 0;
    fireEvent.click(theMark());
    expect(screen.getByRole("dialog")).toBeTruthy();
    const inPanel = [...seen];
    seen.length = 0;
    widen(400);
    expect(screen.getByRole("region")).toBeTruthy();
    const inPeek = [...seen];
    expect(inPanel.length).toBeGreaterThan(0);
    expect(inPeek.length).toBeGreaterThan(0);
    expect(new Set(inPanel)).toEqual(new Set(["timeline:0"]));
    expect(new Set(inPeek)).toEqual(new Set(["timeline:0"]));
  });
});

// A timeline stop as Task 11 will draw it: its time and place go under the title. The board draws details with a
// probe that notes the slot chain each block is drawn on.
const seen: (string | null)[] = [];
function SlotProbe({ text }: { text: string }) {
  seen.push(useContext(BlockSlot));
  return <p>{text}</p>;
}
function Stop() {
  const i = useInfo({
    info: [{ type: "text", text: "A tiered waterfall" } as Block], title: "Kempty Falls",
    meta: "10:00 · Kempty Falls Road", id: "groups.0.items.2",
  });
  return <div>{i.mark}{i.peek}</div>;
}
function StopBoard({ slot = null }: { slot?: string | null }) {
  const root = useRef<HTMLDivElement | null>(null);
  const probe = (blocks: Block[]) => blocks.map((b, k) => <SlotProbe key={k} text={(b as { text: string }).text} />);
  return (
    <InfoBoard boardRef={root}>
      <DrawBlocks.Provider value={probe}>
        <div className="hb-blocks" ref={root}>
          <BlockSlot.Provider value={slot}><Stop /></BlockSlot.Provider>
          <BoardInfoPanel />
        </div>
      </DrawBlocks.Provider>
    </InfoBoard>
  );
}
