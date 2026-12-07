import { clean, firstText, firstWords, type Trail } from "../../core/fields";

export type CalendarAddBlock = {
  type: "calendar_add"; title: string; start: string; end?: string; place?: string; note?: string;
};

/** The two forms a time is written in, as the Python check's is_when takes them. */
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
// Twice the Python check's limits (title and place 80, note 300): it counts an emoji as one character and JS
// as two, so text it accepted is never cut here. Only a board edited by hand can be longer.
const TITLE_MAX = 160, PLACE_MAX = 160, NOTE_MAX = 600;

/**
 * Whether text is a real calendar date, or a real date and time, as the model writes them.
 *   "2027-03-12" → true;  "2027-03-12T10:00" → true;  "next Friday" → false;  "2027-02-30" → false;  "2027-03-12T25:00" → false
 */
export function isWhen(v: unknown): v is string {
  if (typeof v !== "string") return false;
  const m = DATE_ONLY.exec(v) ?? DATE_TIME.exec(v);
  if (!m) return false;
  const [year, month, day, hour = 0, minute = 0] = m.slice(1).map(Number);
  const d = new Date(Date.UTC(year, month - 1, day, hour, minute));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day
    && hour < 24 && minute < 60;
}

/**
 * calendar_add: a button that puts one event in the reader's calendar. Title (also `name`, `summary`; up to 160),
 * start (also `starts`, `date`) and optional end (also `ends`), place (also `location`; up to 160) and note (also
 * `description`; up to 600). A start is `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM`. An end that isn't a real date or time, or
 * comes before the start, is left out with a note; an end written in the other form than the start is kept (the
 * .ics file ignores it and uses the default length).
 *   {type: "calendar_add", name: "Keynote", starts: "2027-03-12T10:00", location: "Hall A"}
 *     → {type: "calendar_add", title: "Keynote", start: "2027-03-12T10:00", place: "Hall A"}
 * Dropped: no title, or a start that isn't a real date (or date and time).
 */
export function readCalendarAdd(raw: any, here: Trail): CalendarAddBlock | null {
  const title = firstWords([raw.title, raw.name, raw.summary], TITLE_MAX);
  if (!title) return here.drop("calendar_add needs a title");
  const start = firstText([raw.start, raw.starts, raw.date], 40);
  if (!isWhen(start)) return here.drop("calendar_add start must be YYYY-MM-DD or YYYY-MM-DDTHH:MM, a real date");
  let end = firstText([raw.end, raw.ends], 40);
  if (end !== undefined && !isWhen(end)) {
    here.at("end").drop("end must be YYYY-MM-DD or YYYY-MM-DDTHH:MM; left out");
    end = undefined;
  } else if (end !== undefined && endsBefore(start, end)) {
    here.at("end").drop("end is before start; left out");
    end = undefined;
  }
  return clean({
    type: "calendar_add" as const, title, start, end,
    place: firstWords([raw.place, raw.location], PLACE_MAX), note: firstWords([raw.note, raw.description], NOTE_MAX),
  });
}

/** Whether the end comes before the start. ISO text sorts as written; when one has a time and the other doesn't, only
 *  their days are compared. ("2027-03-12T10:00", "2027-03-12T09:00") → true;  ("2027-03-12T10:00", "2027-03-12") → false */
function endsBefore(start: string, end: string): boolean {
  if (start.length !== end.length) return end.slice(0, 10) < start.slice(0, 10);
  return end < start;
}
