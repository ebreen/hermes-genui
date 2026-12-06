// The ⓘ mark: a quiet 22px button (a 40px tap target) that opens an item's details. It sits inside items that
// already act on a tap (a list row that sends, an Up next card that fills the composer), so its own tap and its
// Enter or Space never reach the item: only the mark opens details.
import type { KeyboardEvent, MouseEvent, Ref } from "react";

/** What a screen reader hears for details: "Details: Kempty Falls"; untitled details ("Details") say it once. */
export function detailsLabel(title: string): string {
  return title === "Details" ? title : `Details: ${title}`;
}

export function InfoMark({ title, expanded, onToggle, ref }: {
  title: string; expanded: boolean; onToggle: () => void; ref?: Ref<HTMLButtonElement>;
}) {
  const tap = (e: MouseEvent) => {
    e.stopPropagation();
    onToggle();
  };
  // The button turns Enter and Space into its own click; the key itself must not also reach the item.
  const key = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") e.stopPropagation();
  };
  return (
    <button ref={ref} type="button" className="hb-info-mark" aria-expanded={expanded} aria-label={detailsLabel(title)}
      onClick={tap} onKeyDown={key}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5.5" />
        <circle cx="12" cy="7.6" r="0.7" fill="currentColor" />
      </svg>
    </button>
  );
}
