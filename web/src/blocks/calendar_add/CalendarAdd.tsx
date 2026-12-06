// One event with a button that saves it as an .ics file, which any calendar app opens. Drawn only when the host can
// open things outside the board (the file leaves the page); otherwise nothing.
import { useContext } from "react";
import { HostCapsContext } from "../../core/info/context";
import { saveBlob } from "../../lib/export";
import { Icon } from "../../lib/Icon";
import { eventUid, icsFile } from "./ics";
import type { CalendarAddBlock } from "./read";

/** The event's time as a line: ("2027-03-12T10:00", "2027-03-12T11:00") → "2027-03-12 10:00–11:00";
 *  ("2027-03-12", "2027-03-14") → "2027-03-12–2027-03-14";  ("2027-03-12", undefined) → "2027-03-12". */
function whenText({ start, end }: CalendarAddBlock): string {
  const first = start.replace("T", " ");
  if (!end) return first;
  const sameDay = start.length === 16 && end.length === 16 && start.slice(0, 10) === end.slice(0, 10);
  return `${first}–${sameDay ? end.slice(11) : end.replace("T", " ")}`;
}

/** The download's name: the title, without characters a file name can't hold. "Keynote, day 1" → "Keynote, day 1.ics" */
function fileName(title: string): string {
  return `${title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim() || "event"}.ics`;
}

export function CalendarAdd(block: Omit<CalendarAddBlock, "type">) {
  const { openOutside } = useContext(HostCapsContext);
  if (!openOutside) return null;
  const ev: CalendarAddBlock = { type: "calendar_add", ...block };
  const save = () => {
    const file = icsFile(ev, new Date(), eventUid(ev));
    saveBlob(new Blob([file], { type: "text/calendar;charset=utf-8" }), fileName(ev.title));
  };
  return (
    <div className="hb-cal-add">
      <div className="hb-cal-add-title">{ev.title}</div>
      <div className="hb-cal-add-when">{whenText(ev)}</div>
      {ev.place && <div className="hb-cal-add-place">{ev.place}</div>}
      {ev.note && <div className="hb-cal-add-note">{ev.note}</div>}
      <button type="button" className="hb-pill hb-cal-add-button" onClick={save}>
        <Icon name="cal" size={14} stroke={2.2} />Add to calendar
      </button>
    </div>
  );
}
