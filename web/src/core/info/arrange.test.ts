// How details are laid out (arrange.ts): the spec's Kempty Falls details, with each host capability.
import { describe, expect, it } from "vitest";
import type { Block } from "../../registry";
import { readBlocks } from "../readBlocks";
import { arrangeInfo } from "./arrange";
import type { HostCaps } from "./context";

const ALL: HostCaps = { remoteImages: true, openOutside: true };
const PHOTO = { url: "https://upload.wikimedia.org/kempty.jpg", caption: "Main cascade", source: "Wikimedia" };
const TEXT = { type: "text", text: "A tiered waterfall into a shallow pool. Calmer before noon." };
const LINK = { type: "link", text: "Directions", url: "https://maps.google.com/?q=Kempty+Falls" };
const BUTTON = { type: "button", label: "Tell me more", run: "Tell me more about Kempty Falls" };
const FACTS = { type: "table", columns: ["", ""], rows: [["Entry", "Free · ropeway ₹150"], ["Hours", "08:00–17:00"]] };
const KEMPTY = readBlocks([{ type: "images", images: [PHOTO] }, TEXT, FACTS, LINK, BUTTON]);
const read = (raw: unknown[]) => readBlocks(raw);

describe("arrangeInfo with the Kempty Falls details", () => {
  it("lays them out as a collage, the words, a facts list and an action row", () => {
    expect(arrangeInfo(KEMPTY, ALL)).toEqual({
      collage: [PHOTO],
      facts: [["Entry", "Free · ropeway ₹150"], ["Hours", "08:00–17:00"]],
      factsAt: 1,
      body: [TEXT],
      actions: [LINK, BUTTON],
    });
  });

  it("leaves the photos out and keeps their captions when the host loads no remote images", () => {
    const laid = arrangeInfo(KEMPTY, { remoteImages: false, openOutside: true });
    expect(laid.collage).toBeUndefined();
    expect(laid.captions).toEqual(["Main cascade"]);
    expect(laid.body).toEqual([TEXT]);
  });

  it("leaves links out when the host opens nothing outside", () => {
    expect(arrangeInfo(KEMPTY, { remoteImages: true, openOutside: false }).actions).toEqual([BUTTON]);
  });
});

describe("the collage", () => {
  it("is made only from photos that come first", () => {
    const laid = arrangeInfo(read([TEXT, { type: "images", images: [PHOTO] }]), ALL);
    expect(laid.collage).toBeUndefined();
    expect(laid.body.map((b) => b.type)).toEqual(["text", "images"]);
  });

  it("keeps every photo, for the +N tile", () => {
    const photos = [1, 2, 3, 4, 5].map((n) => ({ url: `https://x.example/${n}.jpg` }));
    expect(arrangeInfo(read([{ type: "images", images: photos }]), ALL).collage).toHaveLength(5);
  });
});

describe("without remote images", () => {
  it("leaves out every photo (images, image, a person's photo, inside a row too) and keeps the captions in order", () => {
    const laid = arrangeInfo(read([
      { type: "images", images: [PHOTO, { url: "https://x.example/b.jpg" }] },
      { type: "image", url: "https://x.example/c.jpg", caption: "Steps down" },
      { type: "person", name: "Ada Lovelace", role: "Guide", image: "https://x.example/ada.jpg" },
      { type: "row", children: [TEXT, { type: "image", url: "https://x.example/d.jpg", caption: "Tea stall" }] },
    ]), { remoteImages: false, openOutside: true });
    expect(laid.captions).toEqual(["Main cascade", "Steps down", "Tea stall"]);
    expect(laid.body).toEqual([
      { type: "person", name: "Ada Lovelace", role: "Guide" },
      { type: "row", children: [TEXT] },
    ]);
  });

  it("leaves out a list row's photo, and keeps the row", () => {
    const list = { type: "list", items: [
      { title: "Kempty Falls", image: "https://x.example/k.jpg" }, { title: "Mall Road", icon: "pin" },
    ] };
    const [read1] = read([list]);
    const [kept] = arrangeInfo([read1], { remoteImages: false, openOutside: true }).body;
    expect(kept).toEqual({ ...read1, items: [{ title: "Kempty Falls" }, (read1 as { items: unknown[] }).items[1]] });
    expect(arrangeInfo([read1], ALL).body[0]).toBe(read1);
  });

  it("leaves out a list row's link without opening outside, and keeps the row", () => {
    const list = { type: "list", items: [
      { title: "Kempty Falls", url: "https://x.example/k", image: "https://x.example/k.jpg" }, { title: "Mall Road" },
    ] };
    const [read1] = read([list]);
    const [kept] = arrangeInfo([read1], { remoteImages: true, openOutside: false }).body;
    expect(kept).toEqual({ ...read1, items: [{ title: "Kempty Falls", image: "https://x.example/k.jpg" }, { title: "Mall Road" }] });
    const [neither] = arrangeInfo([read1], { remoteImages: false, openOutside: false }).body;
    expect(neither).toEqual({ ...read1, items: [{ title: "Kempty Falls" }, { title: "Mall Road" }] });
  });

  it("gives no captions line when no photo had a caption", () => {
    const laid = arrangeInfo(read([{ type: "image", url: "https://x.example/c.jpg" }, TEXT]),
      { remoteImages: false, openOutside: true });
    expect(laid.captions).toBeUndefined();
    expect(laid.body).toEqual([TEXT]);
  });

  it("drops a row left empty", () => {
    const laid = arrangeInfo(read([TEXT, { type: "row", children: [{ type: "image", url: "https://x.example/d.jpg" }] }]),
      { remoteImages: false, openOutside: true });
    expect(laid.body).toEqual([TEXT]);
  });
});

describe("the facts list", () => {
  it("takes the first two-column table with blank headers; one with header words stays a table", () => {
    const named = { type: "table", columns: ["Before", "After"], rows: [["₹40", "₹55"]] };
    const laid = arrangeInfo(read([TEXT, named, FACTS]), ALL);
    expect(laid.facts).toEqual([["Entry", "Free · ropeway ₹150"], ["Hours", "08:00–17:00"]]);
    expect(laid.factsAt).toBe(2);
    expect(laid.body.map((b) => b.type)).toEqual(["text", "table"]);
    expect((laid.body[1] as { columns: string[] }).columns).toEqual(["Before", "After"]);
    const half = { type: "table", columns: ["", "After"], rows: [["₹40", "₹55"]] };
    expect(arrangeInfo(read([half]), ALL).facts).toBeUndefined();
  });

  it("stays where the model wrote the table, so a heading over it stays over it", () => {
    const laid = arrangeInfo(read([
      { type: "heading", text: "Fees" }, FACTS, { type: "heading", text: "Getting there" }, TEXT,
    ]), ALL);
    expect(laid.factsAt).toBe(1);
    expect(laid.body.map((b) => (b as { text: string }).text)).toEqual(["Fees", "Getting there", TEXT.text]);
  });

  it("sits before an action that comes ahead of the table, which stays in the body", () => {
    const laid = arrangeInfo(read([TEXT, LINK, FACTS, BUTTON]), ALL);
    expect(laid.body).toEqual([TEXT, LINK]);
    expect(laid.factsAt).toBe(2);
    expect(laid.actions).toEqual([BUTTON]);
  });

  it("leaves a table alone with more than 8 rows, other than 2 columns, structured, or with a caption", () => {
    const rows = (n: number) => Array.from({ length: n }, (_, i) => [`k${i}`, `v${i}`]);
    for (const table of [
      { type: "table", columns: ["", ""], rows: rows(9) },
      { type: "table", columns: ["a", "b", "c"], rows: [["1", "2", "3"]] },
      { type: "table", columns: [{ id: "k", label: "K" }, { id: "v", label: "V" }], rows: [{ cells: { k: "a", v: "b" } }] },
      { type: "table", caption: "Fees", columns: ["", ""], rows: rows(2) },
      { type: "table", columns: ["", ""], rows: rows(2), highlight: { row: 0 } },
    ]) {
      const laid = arrangeInfo(read([table]), ALL);
      expect(laid.facts).toBeUndefined();
      expect(laid.factsAt).toBeUndefined();
      expect(laid.body.map((b) => b.type)).toEqual(["table"]);
    }
    expect(arrangeInfo(read([{ type: "table", columns: ["", ""], rows: rows(8) }]), ALL).facts).toHaveLength(8);
  });
});

describe("the action row", () => {
  it("takes only the trailing run of links, buttons and calendar_add", () => {
    const cal = { type: "calendar_add", title: "Kempty Falls", start: "2027-03-12T10:00" };
    const laid = arrangeInfo(read([LINK, TEXT, BUTTON, cal]), ALL);
    expect(laid.body.map((b) => b.type)).toEqual(["link", "text"]);
    expect(laid.actions.map((b) => b.type)).toEqual(["button", "calendar_add"]);
  });

  it("is empty when the details end in words", () => {
    expect(arrangeInfo(read([BUTTON, TEXT]), ALL).actions).toEqual([]);
  });

  it("without opening outside, leaves out links and calendar_add anywhere, and the run closes up", () => {
    const cal = { type: "calendar_add", title: "Kempty Falls", start: "2027-03-12T10:00" };
    const laid = arrangeInfo(read([LINK, TEXT, BUTTON, cal, LINK]), { remoteImages: true, openOutside: false });
    expect(laid.body).toEqual([TEXT]);
    expect(laid.actions).toEqual([BUTTON]);
  });

  it("without opening outside, leaves out a button that opens a page, and keeps one that also sends, without its url", () => {
    const opens = { type: "button", label: "Book", url: "https://x.example/book" };
    const both = { type: "button", label: "Ask", run: "Book it for me", url: "https://x.example/book" };
    const laid = arrangeInfo(read([TEXT, { type: "row", children: [opens, TEXT] }, opens, both]),
      { remoteImages: true, openOutside: false });
    expect(laid.body).toHaveLength(2);
    expect(laid.body[1]).toMatchObject({ type: "row", children: read([TEXT]) });
    expect(laid.actions).toEqual([{ type: "button", label: "Ask", run: "Book it for me" }]);
    expect(arrangeInfo(read([opens, both]), ALL).actions).toEqual(read([opens, both]));
  });
});

it("hands back the blocks as read when there is nothing to lay out", () => {
  const blocks: Block[] = read([TEXT, { type: "callout", text: "Bring water" }]);
  const laid = arrangeInfo(blocks, ALL);
  expect(laid).toEqual({ body: blocks, actions: [] });
  expect(laid.body[0]).toBe(blocks[0]);
});
