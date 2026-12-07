import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Blocks } from "../../core/Blocks";
import { HostCapsContext } from "../../core/info/context";
import { readBlocks, readBlocksNoted } from "../../core/readBlocks";

afterEach(cleanup);

const REVIEW = { type: "quote", text: "Lovely view at sunset", author: "Asha", source: "Google Maps", rating: 4.5 };
const draw = (raw: unknown, caps = { remoteImages: true, openOutside: true }) =>
  render(
    <HostCapsContext.Provider value={caps}><Blocks blocks={readBlocks([raw])} /></HostCapsContext.Provider>,
  ).container;

describe("quote reader", () => {
  it("keeps a good quote", () => {
    const raw = { ...REVIEW, url: "https://maps.example/r/1" };
    expect(readBlocksNoted([raw]).blocks).toEqual([raw]);
  });
  it("drops a quote with no text or no source, with a note", () => {
    for (const raw of [{ type: "quote", source: "Google Maps" }, { type: "quote", text: "Lovely" }]) {
      const { blocks, dropped } = readBlocksNoted([raw]);
      expect(blocks).toEqual([]);
      expect(dropped.length).toBe(1);
    }
  });
  it("drops an http url and a rating outside 0 to 5 from the block, with a note each", () => {
    const { blocks, dropped } = readBlocksNoted([{ ...REVIEW, rating: 7, url: "http://maps.example/r/1" }]);
    expect(blocks).toEqual([{ type: "quote", text: "Lovely view at sunset", author: "Asha", source: "Google Maps" }]);
    expect(dropped.length).toBe(2);
  });
  it("keeps whole a text, source and author as long as the Python check allows, even all emoji (two JS units each)", () => {
    const raw = { type: "quote", text: "😀".repeat(300), source: "😀".repeat(60), author: "😀".repeat(60) };
    expect(readBlocksNoted([raw]).blocks).toEqual([raw]);
  });
  it("reads quote for the text when text is blank, by the Python check's rule (U+0085 is blank there too)", () => {
    for (const blank of [" ", "\u0085", "\u001f \u0085"]) {
      const { blocks } = readBlocksNoted([{ type: "quote", text: blank, quote: "Lovely view", source: "Google Maps" }]);
      expect(blocks).toEqual([{ type: "quote", text: "Lovely view", source: "Google Maps" }]);
    }
  });
  it("reads a rating of 0 as 0", () => {
    expect((readBlocksNoted([{ ...REVIEW, rating: 0 }]).blocks[0] as any).rating).toBe(0);
  });
});

describe("Quote", () => {
  it("draws the text in quotes, the stars label, then the author and the source", () => {
    const c = draw(REVIEW);
    expect(c.querySelector("blockquote")!.textContent).toBe("“Lovely view at sunset”");
    expect(screen.getByLabelText("Rated 4.5 of 5")).toBeTruthy();
    expect(c.querySelector("figcaption")!.textContent).toContain("— Asha · Google Maps");
  });
  it("leaves out the stars with no rating and the author with none given", () => {
    const c = draw({ type: "quote", text: "Nice", source: "Asha" });
    expect(c.querySelector(".hb-quote-stars")).toBeNull();
    expect(c.querySelector("figcaption")!.textContent).toBe("— Asha");
  });
  it("links the source only for an https url and a host that can open things outside", () => {
    const raw = { ...REVIEW, url: "https://maps.example/r/1" };
    draw(raw);
    expect(screen.getByRole("link", { name: "Google Maps" }).getAttribute("href")).toBe("https://maps.example/r/1");
    cleanup();
    const plain = draw(raw, { remoteImages: true, openOutside: false });
    expect(screen.queryByRole("link")).toBeNull();
    expect(plain.querySelector("figcaption")!.textContent).toContain("— Asha · Google Maps");
    cleanup();
    draw({ ...REVIEW, url: "http://maps.example/r/1" });
    expect(screen.queryByRole("link")).toBeNull();
  });
});
