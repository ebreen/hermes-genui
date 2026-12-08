// The ✦ phone sheet borrows the app's dialog when the SDK has one, and none on an older app.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LAYER_CLASS, pageLayer } from "./pageLayer";

afterEach(cleanup);

type Any = Record<string, unknown> & { children?: ReactNode };
function fakeKit() {
  const content = vi.fn();
  const kit = {
    Dialog: ({ children, onOpenChange }: Any) => (
      <div data-testid="root"><button type="button" onClick={() => (onOpenChange as (o: boolean) => void)(false)}>dim</button>
        {children}</div>),
    DialogContent: (props: Any) => { content(props); return <div role="dialog" className={props.className as string}>{props.children}</div>; },
    DialogTitle: ({ children, className }: Any) => <h2 className={className as string}>{children}</h2>,
  };
  return { kit, content };
}

describe("pageLayer", () => {
  it("is missing on an app without its dialog, so the sheet stays in the message box", () => {
    expect(pageLayer({})).toBeUndefined();
    expect(pageLayer({ Dialog: () => null, DialogContent: () => null })).toBeUndefined();
  });

  it("wraps the sheet in the app's dialog, titled, without its own ✕, and closes through the dim", () => {
    const { kit, content } = fakeKit();
    const Layer = pageLayer(kit)!;
    const onClose = vi.fn();
    render(<>{Layer({ label: "Prompt ideas", onClose, children: <p>list</p> })}</>);
    expect(screen.getByRole("dialog").className).toBe(LAYER_CLASS);
    expect(screen.getByRole("heading", { name: "Prompt ideas" }).className).toBe("hb-sr");
    expect(screen.getByText("list")).toBeTruthy();
    expect(content.mock.calls[0][0].showCloseButton).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "dim" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("puts focus on the sheet, not a field, when it opens, and leaves focus alone when it closes", () => {
    const { kit, content } = fakeKit();
    const Layer = pageLayer(kit)!;
    render(<>{Layer({ label: "Prompt ideas", onClose: vi.fn(),
      children: <div className="hb-pr-paged" tabIndex={-1}><input aria-label="field" /></div> })}</>);
    const props = content.mock.calls[0][0] as { onOpenAutoFocus(e: Event): void; onCloseAutoFocus(e: Event): void };
    const opening = new Event("focus", { cancelable: true });
    props.onOpenAutoFocus(opening);
    expect(opening.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(document.querySelector(".hb-pr-paged"));
    const closing = new Event("focus", { cancelable: true });
    props.onCloseAutoFocus(closing);
    expect(closing.defaultPrevented).toBe(true);
  });
});
