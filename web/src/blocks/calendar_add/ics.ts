// One event as an .ics file (RFC 5545), built by hand so no dependency is needed. Times are floating (no zone), so the
// calendar app reads them on the reader's own clock, which is what "10:00" in a board means.
import type { CalendarAddBlock } from "./read";

const DAY = 86_400_000;
const ENCODER = new TextEncoder();

/** A start or end as numbers: "2027-03-12T10:00" → {ms: UTC ms of that wall time, dated: false}; "2027-03-12" → dated. */
function parse(text: string): { ms: number; dated: boolean } {
  const [y, mo, d, h = 0, mi = 0] = text.split(/[-T:]/).map(Number);
  return { ms: Date.UTC(y, mo - 1, d, h, mi), dated: text.length === 10 };
}

/** Wall time as iCalendar writes it: (ms, false) → "20270312T100000";  (ms, true) → "20270312". */
function stamp(ms: number, dated: boolean): string {
  const iso = new Date(ms).toISOString();                 // 2027-03-12T10:00:00.000Z
  const day = iso.slice(0, 10).replace(/-/g, "");
  return dated ? day : `${day}T${iso.slice(11, 19).replace(/:/g, "")}`;
}

/** Text as an iCalendar value: \ , ; and line breaks are escaped. "Keynote, day 1" → "Keynote\, day 1" */
function escapeText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\r\n|\r|\n/g, "\\n");
}

/** A line cut into lines of at most 75 bytes, each continuation starting with a space (never inside a character). */
function fold(line: string): string {
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = ENCODER.encode(ch).length;
    if (bytes + size > (parts.length ? 74 : 75)) {      // a continuation's leading space takes one byte
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/**
 * The event as .ics text with CRLF lines. A date-and-time start gives `DTSTART:20270312T100000`, a date `DTSTART;VALUE=DATE:20270312`.
 * With no end (or an end in the other form than the start) the event lasts an hour, or a day. A date end names the last day, so the
 * file's exclusive DTEND is the day after it. `now` stamps the file (UTC); `uid` names the event.
 *   ({title: "Keynote, day 1", start: "2027-03-12T10:00", place: "Hall A"}, now, uid) → …SUMMARY:Keynote\, day 1, DTSTART:20270312T100000,
 *   DTEND:20270312T110000, LOCATION:Hall A…
 */
export function icsFile(ev: CalendarAddBlock, now: Date, uid: string): string {
  const start = parse(ev.start);
  const given = ev.end ? parse(ev.end) : undefined;
  const end = given && given.dated === start.dated ? given.ms : start.ms;
  const useEnd = given !== undefined && given.dated === start.dated && end >= start.ms;
  const endMs = start.dated ? (useEnd ? end : start.ms) + DAY : useEnd ? end : start.ms + 3_600_000;
  const key = start.dated ? ";VALUE=DATE" : "";
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//hermes-genui//calendar_add//EN", "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${now.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`,
    `DTSTART${key}:${stamp(start.ms, start.dated)}`,
    `DTEND${key}:${stamp(endMs, start.dated)}`,
    `SUMMARY:${escapeText(ev.title)}`,
    ...(ev.place ? [`LOCATION:${escapeText(ev.place)}`] : []),
    ...(ev.note ? [`DESCRIPTION:${escapeText(ev.note)}`] : []),
    "END:VEVENT", "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** A steady id for an event, so adding it twice replaces it rather than doubling it:
 *  title + start → eight or so hex characters + "@hermes-genui". */
export function eventUid(ev: CalendarAddBlock): string {
  let h = 5381;
  for (const ch of `${ev.title}\n${ev.start}`) h = ((h * 33) ^ ch.codePointAt(0)!) >>> 0;
  return `${h.toString(16)}@hermes-genui`;
}
