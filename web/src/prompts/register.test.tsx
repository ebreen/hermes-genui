// Where the ✦ button lives and how it comes back: composer.actions always on an app without Settings → Plugins pages
// (a stored "hidden" is ignored there, so it can never be stuck hidden); with them, the settings switch is the one
// way back. The hidden flag and the first turn are kept per device in ctx.storage.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HIDDEN_KEY, PROMPTS_AREA, registerPrompts, SPIN_SEEN_KEY, type PromptsCtx } from "./register";

afterEach(cleanup);

function fakeCtx(opts: { settings?: boolean; stored?: Record<string, unknown> } = {}) {
  const live = new Map<string, { area: string; render?: () => ReactNode }>();
  const pages: { id: string; title: string; render: () => ReactNode }[] = [];
  const stored: Record<string, unknown> = { ...opts.stored };
  const ctx: PromptsCtx = {
    rest: vi.fn(async (path: string) => (path === "/prompts" ? { templates: [{ text: "T" }], mine: [] } : {})),
    register: vi.fn((c) => {
      live.set(c.id, c);
      return () => { live.delete(c.id); };
    }),
    storage: { get: (k, fallback) => (k in stored ? stored[k] : fallback), set: (k, v) => { stored[k] = v; } },
    ...(opts.settings ? { registerSettingsPage: vi.fn((p) => { pages.push(p); return () => {}; }) } : {}),
  };
  return { ctx, live, pages, stored };
}

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const button = (live: Map<string, { area: string; render?: () => ReactNode }>) => live.get("hermes-genui-prompts");

describe("registerPrompts", () => {
  it("puts the ✦ in the composer's button row and turns it once per device", () => {
    const { ctx, live, stored } = fakeCtx();
    registerPrompts(ctx, { fill: () => {} });
    expect(button(live)?.area).toBe(PROMPTS_AREA);
    render(<>{button(live)!.render!()}</>);
    expect(document.querySelector(".hb-pr-spin")).toBeTruthy();
    expect(stored[SPIN_SEEN_KEY]).toBe(true);
    cleanup();
    render(<>{button(live)!.render!()}</>);
    expect(document.querySelector(".hb-pr-spin")).toBeNull();
  });

  it("shows the button on an app without Settings → Plugins pages even if a flag says hidden", async () => {
    const { ctx, live } = fakeCtx({ stored: { [HIDDEN_KEY]: true, [SPIN_SEEN_KEY]: true } });
    registerPrompts(ctx, { fill: () => {} });
    expect(button(live)).toBeTruthy();
    render(<>{button(live)!.render!()}</>);
    fireEvent.click(screen.getByRole("button", { name: "Prompt ideas" }));
    await settle();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Hide/ })).toBeNull();
  });

  it("turns off and back on, with one turn, only from the switch in Settings → Plugins", async () => {
    const { ctx, live, pages, stored } = fakeCtx({ settings: true, stored: { [SPIN_SEEN_KEY]: true } });
    registerPrompts(ctx, { fill: () => {} });
    expect(pages.map((p) => p.title)).toEqual(["Hermes GenUI"]);
    render(<>{button(live)!.render!()}</>);
    fireEvent.click(screen.getByRole("button", { name: "Prompt ideas" }));
    await settle();
    expect(screen.queryByRole("button", { name: /Hide/ })).toBeNull(); // no Hide in the list
    cleanup();

    render(<>{pages[0].render()}</>);
    const toggle = screen.getByRole("checkbox", { name: /Show ✦ prompt button/ }) as HTMLInputElement;
    expect(toggle.checked).toBe(true);
    fireEvent.click(toggle);
    expect(toggle.checked).toBe(false);
    expect(button(live)).toBeUndefined();
    expect(stored[HIDDEN_KEY]).toBe(true);
    fireEvent.click(toggle);
    expect(toggle.checked).toBe(true);
    expect(stored[HIDDEN_KEY]).toBe(false);
    cleanup();
    render(<>{button(live)!.render!()}</>);
    expect(document.querySelector(".hb-pr-spin")).toBeTruthy(); // brought back: the eye finds it
  });

  it("starts hidden where this device hid it, and uses the app's own switch row when there is one", () => {
    const { ctx, live, pages } = fakeCtx({ settings: true, stored: { [HIDDEN_KEY]: true } });
    const ToggleRow = vi.fn(({ label, checked }: { label: string; checked: boolean }) =>
      <span>{label}: {checked ? "on" : "off"}</span>);
    registerPrompts(ctx, { fill: () => {}, ToggleRow });
    expect(button(live)).toBeUndefined();
    render(<>{pages[0].render()}</>);
    expect(screen.getByText("Show ✦ prompt button: off")).toBeTruthy();
  });

  it("reads and saves the lists through the plugin's routes", async () => {
    const { ctx, live } = fakeCtx({ stored: { [SPIN_SEEN_KEY]: true } });
    registerPrompts(ctx, { fill: () => {} });
    render(<>{button(live)!.render!()}</>);
    fireEvent.click(screen.getByRole("button", { name: "Prompt ideas" }));
    await settle();
    expect(ctx.rest).toHaveBeenCalledWith("/prompts");
    fireEvent.click(screen.getByRole("button", { name: "New prompt" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Mine" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save" })); });
    expect(ctx.rest).toHaveBeenCalledWith("/prompts/mine", { method: "PUT", body: { mine: ["Mine"] } });
  });
});
