// iPhone Safari delivers a tap inside Hermes's message box as touch and pointer events, but drops the click a
// <button> waits for: on a real iPhone (iOS 18.7, Safari) pointerdown, touchstart, pointerup and touchend reached the ✦
// and mousedown and click never came, so the ✦ did nothing. Hermes works around the same thing for its own editor
// (composer/touch-text-entry.ts). The ✦ and its whole list live inside that message box (plugins get no portals), so
// here a short, still touch is the tap: it clicks the control under the finger (or focuses a field's box), and the
// browser's own click, on a browser that still sends one, is then not counted a second time.

/** The controls a tap works: buttons, list rows, tabs, the "Full prompt" fold, links, and fields (focused). */
const TAPPABLE = "button, [role='option'], [role='tab'], summary, a[href], label, input, textarea, select";
const FIELD = "input, textarea, select";
/** Further than this, the finger was scrolling the list. */
const STILL_PX = 10;
/** Longer than this, the press belongs to iOS (text selection, the callout). */
const TAP_MS = 500;
/** The browser's own click, when it comes, arrives within this of the tap. */
const CLICK_AFTER_MS = 700;

type Down = { id: number; x: number; y: number; at: number; target: Element };

/** Works taps inside root on touch screens; returns the function that stops it. */
export function installTouchTaps(root: HTMLElement): () => void {
  let down: Down | null = null;
  let tapped: { el: Element; at: number } | null = null;
  // True while our own el.click() runs, so that click goes through.
  let clicking = false;

  const isFinger = (e: Event) => {
    const type = (e as PointerEvent).pointerType;
    return type === "touch" || type === "pen";
  };

  const onDown = (e: Event) => {
    const p = e as PointerEvent;
    down = isFinger(e) && p.button === 0 && e.target instanceof Element
      ? { id: p.pointerId, x: p.clientX, y: p.clientY, at: Date.now(), target: e.target }
      : null;
  };

  const onMove = (e: Event) => {
    const p = e as PointerEvent;
    if (down && p.pointerId === down.id && Math.hypot(p.clientX - down.x, p.clientY - down.y) > STILL_PX) down = null;
  };

  const onUp = (e: Event) => {
    const p = e as PointerEvent;
    const began = down;
    down = null;
    if (!began || p.pointerId !== began.id || !isFinger(e)) return;
    if (Math.hypot(p.clientX - began.x, p.clientY - began.y) > STILL_PX || Date.now() - began.at > TAP_MS) return;
    const el = began.target.closest(TAPPABLE);
    if (!el || !root.contains(el)) return;
    if (el.matches(FIELD) || el.matches("label")) {
      // A field: its box takes focus inside the touch, which is what lets iOS raise the keyboard.
      const box = el.matches(FIELD) ? el : (el as HTMLLabelElement).control ?? el.querySelector(FIELD);
      if (box instanceof HTMLElement && document.activeElement !== box) box.focus();
      return;
    }
    if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") return;
    tapped = { el, at: Date.now() };
    clicking = true;
    try {
      (el as HTMLElement).click();
    } finally {
      clicking = false;
    }
  };

  // The browser's click for the same tap, if it comes, is swallowed; any other click goes through.
  const onClick = (e: Event) => {
    if (clicking || !tapped) return;
    const late = Date.now() - tapped.at <= CLICK_AFTER_MS;
    const same = e.target instanceof Node && tapped.el.contains(e.target);
    if (late && same) {
      e.stopPropagation();
      e.preventDefault();
    }
    tapped = null;
  };

  root.addEventListener("pointerdown", onDown, true);
  root.addEventListener("pointermove", onMove, true);
  root.addEventListener("pointerup", onUp, true);
  const onCancel = () => { down = null; };
  root.addEventListener("pointercancel", onCancel, true);
  root.addEventListener("click", onClick, true);
  // A key press starts a click of its own (Enter, Space), never the browser's click for an earlier tap.
  const onKey = () => { tapped = null; };
  root.addEventListener("keydown", onKey, true);
  return () => {
    root.removeEventListener("keydown", onKey, true);
    root.removeEventListener("pointerdown", onDown, true);
    root.removeEventListener("pointermove", onMove, true);
    root.removeEventListener("pointerup", onUp, true);
    root.removeEventListener("pointercancel", onCancel, true);
    root.removeEventListener("click", onClick, true);
  };
}
