import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Blocks } from "../../core/Blocks";
import { HostCapsContext } from "../../core/info/context";
import { readBlocks, readBlocksNoted } from "../../core/readBlocks";

afterEach(cleanup);

const ADA = { type: "person", name: "Ada Lovelace", role: "Speaker", url: "https://en.wikipedia.org/wiki/Ada_Lovelace" };
const draw = (raw: unknown, caps = { remoteImages: true, openOutside: true }) =>
  render(
    <HostCapsContext.Provider value={caps}><Blocks blocks={readBlocks([raw])} /></HostCapsContext.Provider>,
  ).container;

describe("person reader", () => {
  it("keeps name, role, https image and https url", () => {
    const raw = { ...ADA, image: "https://x.example/ada.jpg" };
    expect(readBlocksNoted([raw]).blocks).toEqual([raw]);
  });
  it("drops a non-https image and url from the block, with a note each", () => {
    const { blocks, dropped } = readBlocksNoted([{ ...ADA, url: "http://x.example/a", image: "javascript:alert(1)" }]);
    expect(blocks).toEqual([{ type: "person", name: "Ada Lovelace", role: "Speaker" }]);
    expect(dropped.length).toBe(2);
  });
  it("keeps whole a name and role as long as the Python check allows, even all emoji (two JS units each)", () => {
    const raw = { type: "person", name: "😀".repeat(60), role: "😀".repeat(80) };
    expect(readBlocksNoted([raw]).blocks).toEqual([raw]);
  });
  it("reads subtitle as the role and photo as the image, like the Python check", () => {
    const { blocks } = readBlocksNoted([{ type: "person", name: "Ada", subtitle: "Speaker", photo: "https://x.example/a.jpg" }]);
    expect(blocks).toEqual([{ type: "person", name: "Ada", role: "Speaker", image: "https://x.example/a.jpg" }]);
  });
  it("reads subtitle as the role when the role is blank, by the Python check's rule (U+0085 is blank there too)", () => {
    for (const blank of [" ", "\u0085"]) {
      const { blocks } = readBlocksNoted([{ type: "person", name: "Ada", role: blank, subtitle: "Speaker" }]);
      expect(blocks).toEqual([{ type: "person", name: "Ada", role: "Speaker" }]);
    }
  });
  it("drops a person with no name", () => {
    const { blocks, dropped } = readBlocksNoted([{ type: "person", role: "Speaker" }]);
    expect(blocks).toEqual([]);
    expect(dropped[0].why).toMatch(/name/);
  });
});

describe("Person", () => {
  it("draws initials with no image, then the name and the role", () => {
    const c = draw({ type: "person", name: "Ada Lovelace", role: "Speaker" });
    expect(c.querySelector(".hb-person-photo")!.textContent).toBe("AL");
    expect(c.querySelector("img")).toBeNull();
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    expect(screen.getByText("Speaker")).toBeTruthy();
  });
  it("draws one initial for a one-word name", () => {
    expect(draw({ type: "person", name: "Cher" }).querySelector(".hb-person-photo")!.textContent).toBe("C");
  });
  it("draws the photo when there is one and the host loads remote images", () => {
    const c = draw({ ...ADA, image: "https://x.example/ada.jpg" });
    expect(c.querySelector("img")!.getAttribute("src")).toBe("https://x.example/ada.jpg");
  });
  it("falls back to initials when the host loads no remote images or the photo fails", () => {
    const off = draw({ ...ADA, image: "https://x.example/ada.jpg" }, { remoteImages: false, openOutside: true });
    expect(off.querySelector("img")).toBeNull();
    expect(off.querySelector(".hb-person-photo")!.textContent).toBe("AL");
    cleanup();
    const c = draw({ ...ADA, image: "https://x.example/ada.jpg" });
    fireEvent.error(c.querySelector("img")!);
    expect(c.querySelector("img")).toBeNull();
    expect(c.querySelector(".hb-person-photo")!.textContent).toBe("AL");
  });
  it("links the name only with a url and a host that can open things outside", () => {
    draw(ADA);
    expect(screen.getByRole("link", { name: "Ada Lovelace" }).getAttribute("href")).toBe(ADA.url);
    cleanup();
    draw(ADA, { remoteImages: true, openOutside: false });
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    cleanup();
    draw({ type: "person", name: "Ada Lovelace" });
    expect(screen.queryByRole("link")).toBeNull();
  });
});
