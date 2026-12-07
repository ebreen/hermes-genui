import { describe, expect, it } from "vitest";
import { eventUid, icsFile } from "./ics";
import type { CalendarAddBlock } from "./read";

const NOW = new Date("2026-12-06T12:30:45.123Z");
const ev = (rest: Partial<CalendarAddBlock>): CalendarAddBlock =>
  ({ type: "calendar_add", title: "Keynote", start: "2027-03-12T10:00", ...rest });

describe("icsFile", () => {
  it("writes a floating date-time event with a default hour, escaped words and CRLF lines", () => {
    const text = icsFile(ev({ title: "Keynote, day 1", place: "Hall A" }), NOW, "abc@hermes-genui");
    expect(text).toContain("SUMMARY:Keynote\\, day 1");
    expect(text).toContain("DTSTART:20270312T100000");
    expect(text).toContain("DTEND:20270312T110000");
    expect(text).toContain("LOCATION:Hall A");
    expect(text).toContain("UID:abc@hermes-genui");
    expect(text).toContain("DTSTAMP:20261206T123045Z");
    expect(text.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(text.endsWith("END:VEVENT\r\nEND:VCALENDAR\r\n")).toBe(true);
    expect(text.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });
  it("writes a date-only event as an all-day event ending the next day", () => {
    const text = icsFile(ev({ start: "2027-03-12" }), NOW, "u");
    expect(text).toContain("DTSTART;VALUE=DATE:20270312");
    expect(text).toContain("DTEND;VALUE=DATE:20270313");
  });
  it("carries the next day over a month and year end", () => {
    expect(icsFile(ev({ start: "2027-12-31" }), NOW, "u")).toContain("DTEND;VALUE=DATE:20280101");
    expect(icsFile(ev({ start: "2027-12-31T23:30" }), NOW, "u")).toContain("DTEND:20280101T003000");
  });
  it("uses an end of the same form; a date end names the last day, so the file ends the day after", () => {
    expect(icsFile(ev({ end: "2027-03-12T12:15" }), NOW, "u")).toContain("DTEND:20270312T121500");
    expect(icsFile(ev({ start: "2027-03-12", end: "2027-03-14" }), NOW, "u")).toContain("DTEND;VALUE=DATE:20270315");
  });
  it("ignores an end written in the other form", () => {
    expect(icsFile(ev({ end: "2027-03-14" }), NOW, "u")).toContain("DTEND:20270312T110000");
    expect(icsFile(ev({ start: "2027-03-12", end: "2027-03-12T15:00" }), NOW, "u")).toContain("DTEND;VALUE=DATE:20270313");
  });
  it("escapes backslashes, commas, semicolons and newlines, and leaves out what is not given", () => {
    const text = icsFile(ev({ note: "Bring ID; badge\\pass\nDoors, 9:30" }), NOW, "u");
    expect(text).toContain("DESCRIPTION:Bring ID\\; badge\\\\pass\\nDoors\\, 9:30");
    expect(text).not.toContain("LOCATION");
    expect(icsFile(ev({}), NOW, "u")).not.toContain("DESCRIPTION");
  });
  it("folds lines longer than 75 bytes and unfolds back to the same words", () => {
    const note = "é".repeat(120);
    const text = icsFile(ev({ note }), NOW, "u");
    const lines = text.split("\r\n");
    expect(lines.every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    expect(text.replace(/\r\n /g, "")).toContain(`DESCRIPTION:${note}`);
  });
});

describe("eventUid", () => {
  it("is the same for the same event and differs for another, ending in @hermes-genui", () => {
    expect(eventUid(ev({}))).toBe(eventUid(ev({ place: "Hall B" })));
    expect(eventUid(ev({}))).not.toBe(eventUid(ev({ start: "2027-03-13T10:00" })));
    expect(eventUid(ev({}))).toMatch(/^[0-9a-f]+@hermes-genui$/);
  });
});
