// The ✦ button in the message box's own button row, and the list it opens: a small panel above the button on a wide
// window, a bottom sheet on a phone. Esc, a tap outside or ✦ again closes it. The ✦ turns once when it first appears
// on a device and when it is brought back (never with reduced motion: see prompts.css).
// The panel is position: fixed so the composer's overflow cannot clip it. Hermes has no react-dom for plugins (no
// portals), and a moved (transformed) composer makes "fixed" count from the composer, so the panel is placed where it
// should be and then nudged by however far it actually landed from there.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { BlockActions, type Actions } from "../host/actions";
import { PromptList, type PromptStore } from "./PromptList";

/** The slice of a nanostores atom used here (host.state.viewport). */
export type Viewport = { get(): { narrow?: boolean } | undefined; listen?(fn: () => void): () => void;
  subscribe?(fn: () => void): () => void };

type Props = {
  store: PromptStore;
  /** Puts text in the message box: the boards' own fill (composerActions(...).fill). */
  fill(text: string): void;
  viewport?: Viewport;
  /** Asked once, when the button appears: whether to turn the ✦ now. */
  spin?: () => boolean;
  onHide?: () => void;
};

const GAP = 8;
const WIDTH = 340;

/** host.state.viewport's narrow flag, followed as the window changes; false without one. */
function useNarrow(viewport?: Viewport): boolean {
  const follow = useCallback(
    (fn: () => void) => (viewport?.listen ?? viewport?.subscribe)?.call(viewport, fn) ?? (() => {}),
    [viewport],
  );
  return useSyncExternalStore(follow, () => Boolean(viewport?.get()?.narrow));
}

/** Puts a fixed element's left edge at x and its bottom edge at y (viewport pixels), wherever "fixed" counts from. */
function pin(el: HTMLElement, x: number, y: number): void {
  el.style.left = `${x}px`;
  el.style.bottom = `${window.innerHeight - y}px`;
  const at = el.getBoundingClientRect();
  if (!at.width && !at.height) return; // not laid out (tests)
  el.style.left = `${x + (x - at.left)}px`;
  el.style.bottom = `${window.innerHeight - y + (at.bottom - y)}px`;
}

export function PromptButton({ store, fill, viewport, spin, onHide }: Props) {
  const narrow = useNarrow(viewport);
  const [open, setOpen] = useState(false);
  const [spinning, setSpinning] = useState(() => spin?.() ?? false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const actions: Actions = { send: async () => "nowhere", fill };

  const close = (refocus = false) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };

  useLayoutEffect(() => {
    if (!open || !panel.current) return;
    const place = () => {
      const el = panel.current;
      if (!el) return;
      if (narrow) {
        el.style.width = el.style.maxHeight = ""; // the sheet's own size (prompts.css)
        pin(el, 0, window.innerHeight);
        if (scrim.current) pin(scrim.current, 0, window.innerHeight);
        return;
      }
      const b = button.current!.getBoundingClientRect();
      const width = Math.min(WIDTH, window.innerWidth - 2 * GAP);
      el.style.width = `${width}px`;
      el.style.maxHeight = `${Math.max(160, Math.min(320, b.top - 2 * GAP))}px`;
      pin(el, Math.max(GAP, Math.min(b.right - width, window.innerWidth - width - GAP)), b.top - GAP);
    };
    place();
    panel.current.focus({ preventScroll: true }); // keyboard users land in the list, where Esc closes it
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, narrow]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !button.current?.contains(t)) close();
    };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [open]);

  return (
    <span className="hb-prompts-anchor">
      <button ref={button} type="button" className={`hb-pr-spark${open ? " hb-pr-on" : ""}${narrow ? " hb-pr-narrow" : ""}`}
        aria-label="Prompt ideas" title="Prompt ideas" aria-haspopup="dialog" aria-expanded={open}
        onClick={() => setOpen((was) => !was)}>
        <span className={spinning ? "hb-pr-spin" : undefined} onAnimationEnd={() => setSpinning(false)}>✦</span>
      </button>
      {open && narrow && <div ref={scrim} className="hb-pr-scrim" onClick={() => close()} />}
      {open && (
        <div ref={panel} className={`hb-pr-panel${narrow ? " hb-pr-sheet" : ""}`} role="dialog"
          aria-label="Prompt ideas" tabIndex={-1}
          onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); close(true); } }}>
          <BlockActions.Provider value={actions}>
            <PromptList store={store} narrow={narrow} onClose={() => close()}
              onHide={onHide && (() => { close(); onHide(); })} />
          </BlockActions.Provider>
        </div>
      )}
    </span>
  );
}
