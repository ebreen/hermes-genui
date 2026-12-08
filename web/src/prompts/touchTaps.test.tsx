// iPhone Safari delivers a tap inside Hermes's message box as touch and pointer events but drops the click that a
// <button> waits for (Hermes works around the same thing for its own editor: composer/touch-text-entry.ts). Seen on a
// real iPhone (iOS 18.7, Safari): pointerdown, touchstart, pointerup and touchend reached the ✦; mousedown and click
// never came. Everything of ours lives inside that message box (plugins get no portals), so a short, still touch
// counts as the tap for the ✦ and for everything in its list, and the browser's own click, when it does come, is
// not counted a second time.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { installTouchTaps } from "./touchTaps";

afterEach(cleanup);

/** A finger: pointerdown, then pointerup after `ms`, `move` px away; no click unless `click`. */
function touch(el: Element, opts: { move?: number; ms?: number; click?: boolean; type?: string } = {}) {
  const at = (type: string, x: number) => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(e, { pointerType: opts.type ?? "touch", pointerId: 7, clientX: x, clientY: 10, button: 0 });
    el.dispatchEvent(e);
  };
  at("pointerdown", 10);
  if (opts.move) at("pointermove", 10 + opts.move);
  const now = Date.now();
  vi.setSystemTime(now + (opts.ms ?? 80));
  at("pointerup", 10 + (opts.move ?? 0));
  if (opts.click) (el as HTMLElement).click();
}

function Harness({ onTap, onField }: { onTap: () => void; onField?: () => void }) {
  return (
    <div data-testid="root">
      <button type="button" onClick={onTap}><svg aria-hidden="true"><path d="M0 0" /></svg>✦</button>
      <div role="option" aria-selected="false" onClick={onTap}>Row</div>
      <label>Place <input aria-label="Place" onFocus={onField} /></label>
      <button type="button" disabled onClick={onTap}>Off</button>
    </div>
  );
}

function draw(onField?: () => void) {
  const onTap = vi.fn();
  render(<Harness onTap={onTap} onField={onField} />);
  const stop = installTouchTaps(screen.getByTestId("root"));
  return { onTap, stop };
}

describe("touch taps inside the message box", () => {
  afterEach(() => vi.useRealTimers());

  it("counts a short, still touch as the tap when the click never comes (iPhone Safari)", () => {
    vi.useFakeTimers();
    const { onTap } = draw();
    touch(document.querySelector("path")!); // the finger lands on the ✦ glyph, as on the iPhone
    expect(onTap).toHaveBeenCalledTimes(1);
    touch(screen.getByRole("option"));
    expect(onTap).toHaveBeenCalledTimes(2);
  });

  it("does not count the browser's own click a second time when it does come", () => {
    vi.useFakeTimers();
    const { onTap } = draw();
    touch(screen.getByRole("button", { name: "✦" }), { click: true });
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it("lets a later click through again (a keyboard press, or a tap after a pause)", () => {
    vi.useFakeTimers();
    const { onTap } = draw();
    const spark = screen.getByRole("button", { name: "✦" });
    touch(spark);
    vi.setSystemTime(Date.now() + 1000);
    spark.click();
    expect(onTap).toHaveBeenCalledTimes(2);
  });

  it("a key press right after a tap is the keyboard's own, and goes through", () => {
    vi.useFakeTimers();
    const { onTap } = draw();
    const spark = screen.getByRole("button", { name: "✦" });
    touch(spark);  // no browser click came for it
    vi.setSystemTime(Date.now() + 200);
    spark.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    spark.click();  // the click Enter makes
    expect(onTap).toHaveBeenCalledTimes(2);
  });

  it("leaves scrolls, long presses, mouse and pen-less mice to the browser", () => {
    vi.useFakeTimers();
    const { onTap } = draw();
    const spark = screen.getByRole("button", { name: "✦" });
    touch(spark, { move: 24 }); // a scroll through the list
    touch(spark, { ms: 900 }); // a long press belongs to iOS
    touch(spark, { type: "mouse" }); // a mouse gets its click as always
    expect(onTap).not.toHaveBeenCalled();
  });

  it("focuses a field's box on a tap, so the keyboard comes up", () => {
    vi.useFakeTimers();
    const onField = vi.fn();
    draw(onField);
    touch(screen.getByText("Place"));
    expect(onField).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Place" }));
  });

  it("does nothing on a disabled button, and stops when removed", () => {
    vi.useFakeTimers();
    const { onTap, stop } = draw();
    touch(screen.getByRole("button", { name: "Off" }));
    stop();
    act(() => touch(screen.getByRole("button", { name: "✦" })));
    expect(onTap).not.toHaveBeenCalled();
  });
});
