// Details (info and point_info) as the readers take them: each item block keeps its items' info, block-level info
// is read after the type's own reader, and what does not fit is dropped with a note.
import { describe, expect, it } from "vitest";
import { readBlocksNoted } from "../readBlocks";
import { infoOf } from "./types";

const HI = { type: "text", text: "Hi" };
const one = (block: unknown) => readBlocksNoted([block]);

// For each of the 11 blocks that carry details on an item: a raw block with one item holding info, and where the
// read item sits.
const ITEM_BLOCKS: [string, unknown, (b: any) => any][] = [
  ["timeline groups", { type: "timeline", groups: [{ label: "D1", items: [{ title: "A", info: [HI] }] }] },
    (b) => b.groups[0].items[0]],
  ["timeline flat", { type: "timeline", events: [{ title: "A", info: [HI] }] }, (b) => b.groups[0].items[0]],
  ["list", { type: "list", items: [{ title: "A", info: [HI] }] }, (b) => b.items[0]],
  ["table", { type: "table", columns: [{ id: "a", label: "A" }], rows: [{ a: "x", info: [HI] }] },
    (b) => b.rows[0]],
  ["upnext", { type: "upnext", items: [{ date: "2026-12-01", title: "A", info: [HI] }] }, (b) => b.items[0]],
  ["calendar", { type: "calendar", date: "2026-12-01", events: [{ title: "A", start: "09:00", info: [HI] }] },
    (b) => b.events[0]],
  ["tiles", { type: "tiles", items: [{ title: "A", info: [HI] }] }, (b) => b.items[0]],
  ["cards", { type: "cards", items: [{ title: "A", info: [HI] }] }, (b) => b.items[0]],
  ["cards shelves", { type: "cards", shelves: [{ label: "S", items: [{ title: "A", info: [HI] }] }] },
    (b) => b.shelves[0].items[0]],
  ["tasks", { type: "tasks", items: [{ title: "A", info: [HI] }] }, (b) => b.items[0]],
  ["checklist", { type: "checklist", items: [{ text: "A", info: [HI] }] }, (b) => b.items[0]],
  ["kpis", { type: "kpis", items: [{ label: "A", value: 1, info: [HI] }] }, (b) => b.items[0]],
  ["images", { type: "images", images: [{ url: "https://x.example/a.jpg", info: [HI] }] }, (b) => b.images[0]],
];

describe("item details", () => {
  it.each(ITEM_BLOCKS)("%s: an item keeps its info and its title", (_name, raw, itemOf) => {
    const r = one(raw);
    expect(r.dropped).toEqual([]);
    expect(itemOf(r.blocks[0]).info).toEqual([HI]);
    // The same item with a title that is too long for the panel's head.
    const titled = JSON.parse(JSON.stringify(raw).replace('"info":', `"info_title":"${"x".repeat(80)}","info":`));
    expect(itemOf(one(titled).blocks[0]).infoTitle).toBe("x".repeat(60));
  });

  it("an item without info reads as it always did", () => {
    const r = one({ type: "list", items: [{ title: "A", subtitle: "b" }] });
    expect(r.blocks).toEqual([{ type: "list", ranked: false, items: [{ title: "A", subtitle: "b" }] }]);
  });

  it("a legacy string-row table is unchanged", () => {
    const r = one({ type: "table", columns: ["A", "B"], rows: [["1", "2"]] });
    expect(r.blocks).toEqual([{ type: "table", columns: ["A", "B"], rows: [["1", "2"]] }]);
    expect(r.dropped).toEqual([]);
  });

  it("a dropped item's details are not read", () => {
    const r = one({ type: "list", items: [{ info: [HI] }, { title: "B" }] });
    expect(r.blocks[0]).toMatchObject({ items: [{ title: "B" }] });
    expect(r.dropped).toEqual([{ path: "0.items.0", why: "row has no title" }]);
  });
});

describe("block-level details", () => {
  it("attaches info and a cut info_title to a block", () => {
    const b = one({ type: "callout", text: "Hello", info: [HI], info_title: "y".repeat(70) }).blocks[0];
    expect(infoOf(b)).toEqual({ info: [HI], infoTitle: "y".repeat(60) });
  });

  it("drops block-level info on a heading, with a note", () => {
    const r = one({ type: "heading", text: "Plan", info: [HI] });
    expect(r.blocks).toEqual([{ type: "heading", text: "Plan" }]);
    expect(r.dropped).toEqual([{ path: "0.info", why: "heading takes no details of its own" }]);
  });

  it("attaches to none when a container flattens into several blocks", () => {
    const r = one({ type: "row", info: [HI], children: [{ type: "callout", text: "a" }, { type: "callout", text: "b" }] });
    expect(r.blocks.every((b) => infoOf(b).info === undefined)).toBe(true);
  });

  it("keeps the first 6 blocks and notes the rest", () => {
    const seven = Array.from({ length: 7 }, (_, i) => ({ type: "text", text: `t${i}` }));
    const r = one({ type: "callout", text: "Hello", info: seven });
    expect(infoOf(r.blocks[0]).info).toHaveLength(6);
    expect(r.dropped).toEqual([{ path: "0.info", why: "kept the first 6 blocks of 7" }]);
  });

  it("drops a child type that does not belong in details, with a note", () => {
    const r = one({ type: "callout", text: "Hello", info: [HI, { type: "checklist", items: ["a"] }] });
    expect(infoOf(r.blocks[0]).info).toEqual([HI]);
    expect(r.dropped).toEqual([{ path: "0.info.1", why: "left out of details: checklist" }]);
  });

  it("keeps a day's weather in details", () => {
    const sky = { type: "weather", temp: 14, place: "Mussoorie", condition: "Showers", high: 17, low: 9 };
    const r = one({ type: "callout", text: "Friday", info: [sky, HI] });
    expect(infoOf(r.blocks[0]).info).toEqual([sky, HI]);
    expect(r.dropped).toEqual([]);
  });

  it("drops a type that does not belong even when it sits inside a row in details", () => {
    const r = one({ type: "callout", text: "Hello", info: [
      { type: "row", children: [{ type: "badge", text: "a" }, { type: "checklist", items: ["a"] }] }] });
    expect(r.dropped.map((d) => d.why)).toContain("left out of details: checklist");
  });

  it("drops nested details, with a note, and keeps the block they sit on", () => {
    const r = one({ type: "callout", text: "Hello", info: [{ type: "callout", text: "Inner", info: [HI] }] });
    const inner = infoOf(r.blocks[0]).info![0];
    expect(inner).toMatchObject({ type: "callout", text: "Inner" });
    expect(infoOf(inner).info).toBeUndefined();
    expect(r.dropped).toEqual([{ path: "0.info.0.info", why: "details inside details are left out" }]);
  });

  it("drops details on an item of a block inside details", () => {
    const r = one({ type: "callout", text: "Hello", info: [
      { type: "list", items: [{ title: "A", info: [HI] }] }] });
    expect(infoOf(r.blocks[0]).info![0]).toMatchObject({ items: [{ title: "A" }] });
    expect((infoOf(r.blocks[0]).info![0] as any).items[0].info).toBeUndefined();
    expect(r.dropped.map((d) => d.why)).toEqual(["details inside details are left out"]);
  });

  it("reads the next block's details after nested ones were dropped", () => {
    const r = readBlocksNoted([
      { type: "callout", text: "A", info: [{ type: "callout", text: "B", info: [HI] }] },
      { type: "callout", text: "C", info: [HI] }]);
    expect(infoOf(r.blocks[1]).info).toEqual([HI]);
  });

  it("notes details that are not a list, and reads nothing", () => {
    const r = one({ type: "callout", text: "Hello", info: "see below" });
    expect(infoOf(r.blocks[0]).info).toBeUndefined();
    expect(r.dropped).toEqual([{ path: "0.info", why: "details must be a list of blocks" }]);
  });

  it("a collapsed section in details reads back as a section that is not collapsed", () => {
    const r = one({ type: "callout", text: "Hello", info: [
      { type: "section", title: "More", collapsed: true, children: [HI, { type: "badge", text: "New" }] }] });
    expect(r.dropped).toEqual([]);
    expect(infoOf(r.blocks[0]).info).toEqual([
      { type: "section", title: "More", collapsed: false, children: [HI, { type: "badge", text: "New" }] }]);
  });

  it("reads details as their own surface: an item inside a row or section keeps its row in details", () => {
    const details = [{ type: "row", children: [{ type: "badge", text: "a" }, { type: "badge", text: "b" }] }];
    const inRow = one({ type: "section", title: "S", children: [
      { type: "list", items: [{ title: "A", info: details }] }, { type: "text", text: "t" }] });
    const item = (inRow.blocks[0] as any).children[0].items[0];
    expect(item.info).toEqual([{ type: "row", children: [{ type: "badge", text: "a" }, { type: "badge", text: "b" }] }]);
    expect(inRow.dropped).toEqual([]);
  });
});

describe("chart point_info", () => {
  const chart = { type: "chart", kind: "bar", x: ["Q1", "Q2"], series: [{ name: "Rev", data: [1, 2] }] };

  it("keeps the labels that are on the x axis and drops the rest, with a note", () => {
    const r = one({ ...chart, point_info: { Q1: [HI], Zz: [HI] } });
    expect((r.blocks[0] as any).pointInfo).toEqual({ Q1: [HI] });
    expect(r.dropped).toEqual([{ path: "0.point_info.Zz", why: "no such x label: Zz" }]);
  });

  it("a scatter keys details by the labelled points of its first series", () => {
    const scatter = { type: "chart", kind: "scatter", series: [
      { points: [{ x: 1, y: 2, label: "Peak" }, { x: 3, y: 4 }] }, { points: [{ x: 5, y: 6, label: "Other" }] }] };
    const r = one({ ...scatter, point_info: { Peak: [HI], Other: [HI] } });
    expect((r.blocks[0] as any).pointInfo).toEqual({ Peak: [HI] });
    expect(r.dropped).toEqual([{ path: "0.point_info.Other", why: "no such x label: Other" }]);
  });

  it.each([["scatter", { x: 1, y: 2 }], ["waterfall", { value: 5 }]])(
    "a %s keys details by its label cut at 40, never ending in half an emoji, as core/info.py does", (kind, point) => {
      const chart = (label: string) => ({ type: "chart", kind, series: [{ points: [{ ...point, label }] }] });
      const long = one({ ...chart("x".repeat(41)), point_info: { ["x".repeat(40)]: [HI] } });
      expect((long.blocks[0] as any).pointInfo).toEqual({ ["x".repeat(40)]: [HI] });
      // "a" and 20 😀 are 41 units: the cut at 40 halves the last 😀, whose lone half is dropped.
      const key = "a" + "😀".repeat(19);
      const emoji = one({ ...chart("a" + "😀".repeat(20)), point_info: { [key]: [HI] } });
      expect((emoji.blocks[0] as any).pointInfo).toEqual({ [key]: [HI] });
    });

  it("a bubble keys details by the name it draws: its label, else a word x, else Point N", () => {
    const bubble = { type: "chart", kind: "bubble", x: [1, 5, 9], labels: ["Alpha", "Beta"],
      series: [{ name: "Margin", data: [10, 30, 20] }] };
    const r = one({ ...bubble, point_info: { Alpha: [HI], "Point 3": [HI], "1": [HI] } });
    expect((r.blocks[0] as any).pointInfo).toEqual({ Alpha: [HI], "Point 3": [HI] });
    expect(r.dropped).toEqual([{ path: "0.point_info.1", why: "no such x label: 1" }]);
    const words = one({ ...bubble, x: ["Acme", "Beta", "Cora"], labels: [null, "Bravo"], point_info: { Acme: [HI], Bravo: [HI] } });
    expect(Object.keys((words.blocks[0] as any).pointInfo)).toEqual(["Acme", "Bravo"]);
  });

  it("a bubble label cut inside an emoji drops the lone half, as core/info.py does", () => {
    // 25 😀 are 50 JS units: the cut at 39 lands inside the 20th, whose high half alone can't be stored as UTF-8.
    const bubble = { type: "chart", kind: "bubble", x: [1], labels: ["😀".repeat(25)],
      series: [{ name: "Margin", data: [10] }] };
    const key = "😀".repeat(19) + "…";
    const r = one({ ...bubble, point_info: { [key]: [HI] } });
    expect((r.blocks[0] as any).spec.labels).toEqual([key]);
    expect((r.blocks[0] as any).pointInfo).toEqual({ [key]: [HI] });
  });

  // The same slices core/info.py names (test_info_check.py, the pie tests): past 8, the 7 biggest and "Other".
  const pie = (data: (number | null)[]) => ({ type: "chart", kind: "pie", x: data.map((_, i) => `s${i + 1}`),
    series: [{ name: "Share", data }] });

  it("a pie of 8 slices keys details by each and has no Other", () => {
    const eight = pie([8, 7, 6, 5, 4, 3, 2, 1]);
    const all = Object.fromEntries(eight.x.map((label) => [label, [HI]]));
    const r = one({ ...eight, point_info: { ...all, Other: [HI] } });
    expect(Object.keys((r.blocks[0] as any).pointInfo)).toEqual(eight.x);
    expect(r.dropped).toEqual([{ path: "0.point_info.Other", why: "no such x label: Other" }]);
  });

  it("a pie of 9 slices keys details by the 7 biggest and Other; a merged slice's are dropped", () => {
    const nine = pie([1, 9, 8, 7, 6, 5, 4, 3, 2]);  // s1 (1) and s9 (2) merge into Other
    const r = one({ ...nine, point_info: { s2: [HI], Other: [HI], s1: [HI], s9: [HI] } });
    expect((r.blocks[0] as any).spec.x).toEqual(["s2", "s3", "s4", "s5", "s6", "s7", "s8", "Other"]);
    expect((r.blocks[0] as any).pointInfo).toEqual({ s2: [HI], Other: [HI] });
    expect(r.dropped.map((d) => d.path)).toEqual(["0.point_info.s1", "0.point_info.s9"]);
    // A gap, a zero and a negative are no slices: 9 written, 6 drawn, none merge.
    const gaps = one({ ...pie([5, null, 0, -3, 4, 3, 2, 1, 6]), point_info: { s2: [HI] } });
    expect((gaps.blocks[0] as any).spec.x).toEqual(["s1", "s5", "s6", "s7", "s8", "s9"]);
    expect(gaps.dropped.map((d) => d.path)).toEqual(["0.point_info.s2"]);
  });

  it("keeps details for 12 labels, a tile for each sector of a treemap, and notes the 13th", () => {
    const x = Array.from({ length: 13 }, (_, i) => `S${i + 1}`);
    const tree = { type: "chart", kind: "treemap", x, series: [{ name: "Weight", data: x.map((_, i) => 13 - i) }] };
    const r = one({ ...tree, point_info: Object.fromEntries(x.map((label) => [label, [HI]])) });
    expect(Object.keys((r.blocks[0] as any).pointInfo)).toEqual(x.slice(0, 12));
    expect(r.dropped.length).toBe(1);
    expect(r.dropped[0].path).toBe("0.point_info");
  });

  it("a chart with no point_info reads as it always did", () => {
    expect(Object.keys(one(chart).blocks[0])).toEqual(["type", "spec"]);
  });

  it("drops details a chart's point carries when the chart is itself inside details", () => {
    const r = one({ type: "callout", text: "Hi", info: [{ ...chart, point_info: { Q1: [HI] } }] });
    expect((infoOf(r.blocks[0]).info![0] as any).pointInfo).toBeUndefined();
    expect(r.dropped.map((d) => d.why)).toEqual(["details inside details are left out"]);
  });
});
