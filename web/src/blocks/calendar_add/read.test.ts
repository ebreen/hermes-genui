import { describe, expect, it } from "vitest";
import { readBlocksNoted } from "../../core/readBlocks";

const read = (raw: unknown) => readBlocksNoted([raw]);

describe("calendar_add reader", () => {
  it("keeps a good event", () => {
    const raw = { type: "calendar_add", title: "Keynote", start: "2027-03-12T10:00", end: "2027-03-12T11:00", place: "Hall A", note: "Doors at 9:30" };
    const { blocks, dropped } = read(raw);
    expect(blocks).toEqual([raw]);
    expect(dropped).toEqual([]);
  });
  it("reads the words models use for the same fields", () => {
    const { blocks } = read({ type: "calendar_add", name: "Keynote", starts: "2027-03-12", location: "Hall A", description: "Bring ID" });
    expect(blocks).toEqual([{ type: "calendar_add", title: "Keynote", start: "2027-03-12", place: "Hall A", note: "Bring ID" }]);
  });
  it("drops a start that is not a real date, with a note", () => {
    for (const start of ["next Friday", "2027-02-30", "2027-03-12 10:00", "2027-03-12T25:00", undefined]) {
      const { blocks, dropped } = read({ type: "calendar_add", title: "Keynote", start });
      expect(blocks).toEqual([]);
      expect(dropped.length).toBe(1);
    }
  });
  it("keeps whole a title, place and note as long as the Python check allows, even all emoji (two JS units each)", () => {
    const raw = { type: "calendar_add", title: "😀".repeat(80), start: "2027-03-12", place: "😀".repeat(80), note: "😀".repeat(300) };
    expect(read(raw).blocks).toEqual([raw]);
  });
  it("drops an event with no title", () => {
    const { blocks, dropped } = read({ type: "calendar_add", start: "2027-03-12" });
    expect(blocks).toEqual([]);
    expect(dropped[0].why).toMatch(/title/);
  });
  it("leaves out an end that is not a date or comes before the start, and says so", () => {
    for (const end of ["later", "2027-03-12T09:00"]) {
      const { blocks, dropped } = read({ type: "calendar_add", title: "K", start: "2027-03-12T10:00", end });
      expect(blocks).toEqual([{ type: "calendar_add", title: "K", start: "2027-03-12T10:00" }]);
      expect(dropped.length).toBe(1);
    }
  });
  it("keeps an end written in the other form (the file ignores it)", () => {
    const { blocks, dropped } = read({ type: "calendar_add", title: "K", start: "2027-03-12T10:00", end: "2027-03-14" });
    expect(blocks).toEqual([{ type: "calendar_add", title: "K", start: "2027-03-12T10:00", end: "2027-03-14" }]);
    expect(dropped).toEqual([]);
  });
});
