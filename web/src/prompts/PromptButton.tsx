// The ✦ button in the message box's own button row, and the list it opens: a two-pane panel above the button on a
// wide window (one pane when the window is too small for two), a bottom sheet on a phone. Esc, a tap outside or ✦
// again closes it. The ✦ turns once when it first appears
// on a device and when the Settings switch brings it back, on every tap or click, and (with a mouse) as the pointer
// comes onto it; never with reduced motion (prompts.css). While its list is open it wears the accent.
// The panel is position: fixed so the composer's overflow cannot clip it. Hermes has no react-dom for plugins (no
// portals), and a moved (transformed) composer makes "fixed" count from the composer, so the panel is placed where it
// should be and then nudged by however far it actually landed from there.
// On a real iPhone that is not enough: Safari cut the phone sheet and its dim down to the message box. So on a phone
// the sheet goes into a page layer when the app lends one (its own dialog, which draws at page level, see
// plugin.tsx), and only falls back to the in-box sheet on an app too old to have it.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { BlockActions, type Actions } from "../host/actions";
import { PromptList, type PromptStore } from "./PromptList";
import { installTouchTaps } from "./touchTaps";

/** The slice of a nanostores atom used here (host.state.viewport). */
export type Viewport = { get(): { narrow?: boolean } | undefined; listen?(fn: () => void): () => void;
  subscribe?(fn: () => void): () => void };

/** Draws its children at page level, over a dim that closes it (the app's own dialog). */
export type PageLayer = (props: { label: string; onClose(): void; children: ReactNode }) => ReactNode;

type Props = {
  store: PromptStore;
  /** Puts text in the message box: the boards' own fill (composerActions(...).fill). */
  fill(text: string): void;
  viewport?: Viewport;
  /** Asked once, when the button appears: whether to turn the ✦ now. */
  spin?: () => boolean;
  /** Where the phone sheet goes, so the message box cannot clip it; without one it stays in the box. */
  layer?: PageLayer;
};

const GAP = 8;
// The turn takes 0.8s (prompts.css). The class also goes after this long, in case animationend never fires (a
// hidden tab, an interrupted animation), so the ✦ never stays tinted.
const SPIN_MS = 1000;
// The panel: 640px wide and at most 440px tall, smaller where the window or the room above the button is; under
// 560px wide the list drops to one pane.
const WIDTH = 640;
const HEIGHT = 440;
const TWO_PANES = 560;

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

export function PromptButton({ store, fill, viewport, spin, layer: Layer }: Props) {
  const narrow = useNarrow(viewport);
  const paged = narrow && Boolean(Layer);
  const [open, setOpen] = useState(false);
  const [spinning, setSpinning] = useState(() => spin?.() ?? false);
  // Each tap or click turns the ✦ again, mid-turn too: it switches between two same turns (prompts.css), as a new
  // animation name starts over. Not a new icon: one swapped in mid-press loses the press's end (below).
  const [again, setAgain] = useState(false);
  const [onePane, setOnePane] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const actions: Actions = { send: async () => "nowhere", fill };

  useEffect(() => {
    if (!spinning) return;
    const done = setTimeout(() => setSpinning(false), SPIN_MS);
    return () => clearTimeout(done);
  }, [spinning, again]);

  // iPhone Safari drops the click of a tap inside the message box, where the ✦ and its list live (touchTaps.ts).
  useEffect(() => (anchor.current ? installTouchTaps(anchor.current) : undefined), []);

  const close = (refocus = false) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };

  // The paged sheet sits outside the message box, so it gets its own taps (the same fix, in case Safari drops them
  // there too); a tap the browser does click is not counted twice.
  const pagedRef = useCallback((el: HTMLDivElement | null) => {
    panel.current = el;
    return el ? installTouchTaps(el) : undefined;
  }, []);

  useLayoutEffect(() => {
    if (!open || paged || !panel.current) return;
    const place = () => {
      const el = panel.current;
      if (!el) return;
      if (narrow) {
        el.style.width = el.style.height = ""; // the sheet's own size (prompts.css)
        pin(el, 0, window.innerHeight);
        if (scrim.current) pin(scrim.current, 0, window.innerHeight);
        return;
      }
      const b = button.current!.getBoundingClientRect();
      const width = Math.min(WIDTH, window.innerWidth - 2 * GAP);
      el.style.width = `${width}px`;
      el.style.height = `${Math.max(200, Math.min(HEIGHT, b.top - 2 * GAP))}px`;
      setOnePane(width < TWO_PANES);
      pin(el, Math.max(GAP, Math.min(b.right - width, window.innerWidth - width - GAP)), b.top - GAP);
    };
    place();
    panel.current.focus({ preventScroll: true }); // keyboard users land in the list, where Esc closes it
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, narrow, paged]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !button.current?.contains(t)) close();
    };
    // Deleting a saved prompt removes the row that had focus, so focus falls back to the page and Esc would no longer
    // reach the panel. Esc with nothing focused still closes the list; Esc elsewhere stays the app's.
    const esc = (e: KeyboardEvent) => {
      const at = document.activeElement;
      if (e.key === "Escape" && (!at || at === document.body)) close(true);
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const list = (
    <BlockActions.Provider value={actions}>
      <PromptList store={store} narrow={narrow} onePane={narrow || onePane} onClose={(refocus) => close(refocus)} />
    </BlockActions.Provider>
  );

  return (
    // Hermes wraps the chat in a menu that opens on a 0.7s touch hold or a right click. To React the sheet sits in
    // the message box, wherever it is drawn, so a still finger on the ✦ or in the sheet opened that menu unseen, and
    // it took the next tap, which closed the sheet. A finger's press and a right click stop here; a mouse press goes on.
    <span ref={anchor} className="hb-prompts-anchor"
      onPointerDown={(e) => { if (e.pointerType !== "mouse") e.stopPropagation(); }}
      onContextMenu={(e) => e.stopPropagation()}>
      <button ref={button} type="button" className={`hb-pr-spark${open ? " hb-pr-on" : ""}${narrow ? " hb-pr-narrow" : ""}`}
        aria-label="Prompt ideas" title="Prompt ideas" aria-haspopup="dialog" aria-expanded={open}
        onClick={() => {
          setOpen((was) => !was);
          if (spinning) setAgain((was) => !was);
          setSpinning(true);
        }}>
        <svg className={spinning ? `hb-pr-glyph hb-pr-spin${again ? " hb-pr-again" : ""}` : "hb-pr-glyph"}
          viewBox="0 0 16 16" aria-hidden="true"
          onAnimationEnd={() => setSpinning(false)}>
          <path d="M8 1.2c.4 3.3 1.5 4.4 4.8 4.8-3.3.4-4.4 1.5-4.8 4.8-.4-3.3-1.5-4.4-4.8-4.8 3.3-.4 4.4-1.5 4.8-4.8z" />
          <path d="M12.8 10.2c.2 1.4.7 1.9 2.1 2.1-1.4.2-1.9.7-2.1 2.1-.2-1.4-.7-1.9-2.1-2.1 1.4-.2 1.9-.7 2.1-2.1z" />
        </svg>
      </button>
      {open && paged && Layer && (
        <Layer label="Prompt ideas" onClose={() => close(true)}>
          <div ref={pagedRef} className="hb-prompts-anchor hb-pr-panel hb-pr-sheet hb-pr-paged"
            aria-label="Prompt ideas" tabIndex={-1}>
            {list}
          </div>
        </Layer>
      )}
      {open && narrow && !paged && <div ref={scrim} className="hb-pr-scrim" onClick={() => close()} />}
      {open && !paged && (
        <div ref={panel} className={`hb-pr-panel${narrow ? " hb-pr-sheet" : ""}`} role="dialog"
          aria-label="Prompt ideas" tabIndex={-1}
          onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); close(true); } }}>
          {list}
        </div>
      )}
    </span>
  );
}
