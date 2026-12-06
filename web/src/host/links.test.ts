import { afterEach, describe, expect, it, vi } from "vitest";
import { installLinkOpener, linkToOpen } from "./links";

function board(html: string): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = html;
  document.body.appendChild(host);
  return host;
}

function click(el: Element, init: MouseEventInit = {}, type = "click"): MouseEvent {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...init });
  el.dispatchEvent(event);
  return event;
}

function eventAt(el: Element | null): MouseEvent {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "target", { value: el });
  return event;
}

afterEach(() => { document.body.innerHTML = ""; });

describe("linkToOpen", () => {
  it("answers the https address of a link inside a board", () => {
    const host = board(`<div class="hb-blocks"><a href="https://www.booking.com/x" target="_blank"><span>Motel</span></a></div>`);
    expect(linkToOpen(eventAt(host.querySelector("span")))).toBe("https://www.booking.com/x");
  });

  it("leaves links outside a board, downloads and other schemes to the app", () => {
    const host = board(`
      <a id="outside" href="https://example.com">x</a>
      <div class="hb-blocks">
        <a id="dl" href="https://example.com/p.jpg" download="p">d</a>
        <a id="js" href="javascript:void 0">j</a>
        <a id="file" href="file:///etc/hosts">f</a>
        <a id="mail" href="mailto:a@b.c">m</a>
      </div>`);
    const at = (id: string) => linkToOpen(eventAt(host.querySelector(`#${id}`)));
    expect(at("outside")).toBeNull();
    expect(at("dl")).toBeNull();
    expect(at("js")).toBeNull();
    expect(at("file")).toBeNull();
    expect(at("mail")).toBe("mailto:a@b.c");
  });

  it("answers nothing for a click on text", () => {
    expect(linkToOpen(eventAt(board(`<div class="hb-blocks"><p>hi</p></div>`).querySelector("p")))).toBeNull();
    expect(linkToOpen(eventAt(null))).toBeNull();
  });
});

describe("installLinkOpener", () => {
  it("opens a board's link through the host and keeps the app window where it is", () => {
    const open = vi.fn(async () => true);
    const stop = installLinkOpener(document, open);
    const host = board(`<div class="hb-blocks"><a class="hb-list-row" href="https://www.trip.com/" target="_blank"><b>Ruby Frida</b></a></div>`);
    const event = click(host.querySelector("b")!);
    expect(open).toHaveBeenCalledWith("https://www.trip.com/");
    expect(event.defaultPrevented).toBe(true);
    stop();
  });

  it("opens a middle-clicked link too, but not on a right click", () => {
    const open = vi.fn(async () => true);
    const stop = installLinkOpener(document, open);
    const host = board(`<div class="hb-blocks"><a href="https://example.com/" target="_blank">x</a></div>`);
    click(host.querySelector("a")!, { button: 1 }, "auxclick");
    click(host.querySelector("a")!, { button: 2 }, "auxclick");
    expect(open).toHaveBeenCalledTimes(1);
    stop();
  });

  it("stays out of a click a block already handled, and of everything once stopped", () => {
    const open = vi.fn(async () => true);
    const stop = installLinkOpener(document, open);
    const host = board(`<div class="hb-blocks"><a href="https://example.com/">x</a></div>`);
    const a = host.querySelector("a")!;
    const handled = (e: Event) => e.preventDefault();
    a.addEventListener("click", handled);
    click(a);
    a.removeEventListener("click", handled);
    stop();
    click(a);
    expect(open).not.toHaveBeenCalled();
  });

  it("swallows a host that throws or rejects, so a tap never breaks the page", async () => {
    const throwing = installLinkOpener(document, () => { throw new Error("no bridge"); });
    const host = board(`<div class="hb-blocks"><a href="https://example.com/">x</a></div>`);
    expect(() => click(host.querySelector("a")!)).not.toThrow();
    throwing();
    const rejecting = installLinkOpener(document, () => Promise.reject(new Error("gone")));
    expect(() => click(host.querySelector("a")!)).not.toThrow();
    rejecting();
    await Promise.resolve();
  });
});
