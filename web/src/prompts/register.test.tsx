// Where the ✦ button lives and what turns it off: composer.actions, shown unless the plugin's own "Show ✦ prompt
// ideas" setting (reported by GET /prompts as shown: false) is off. The plugin registers no settings page of its own,
// so the plugin's other settings stay on one page. The first turn is kept per device in ctx.storage.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PROMPTS_AREA, registerPrompts, SPIN_SEEN_KEY, type PromptsCtx } from "./register";

afterEach(cleanup);

function fakeCtx(opts: { stored?: Record<string, unknown>; shown?: boolean; fail?: boolean } = {}) {
  const live = new Map<string, { area: string; render?: () => ReactNode }>();
  const stored: Record<string, unknown> = { ...opts.stored };
  const ctx: PromptsCtx & { registerSettingsPage: ReturnType<typeof vi.fn> } = {
    rest: vi.fn(async (path: string) => {
      if (opts.fail) throw new Error("404");
      return path === "/prompts"
        ? { templates: [{ text: "T" }], mine: [], ...(opts.shown === undefined ? {} : { shown: opts.shown }) }
        : {};
    }),
    register: vi.fn((c) => {
      live.set(c.id, c);
      return () => { live.delete(c.id); };
    }),
    storage: { get: (k, fallback) => (k in stored ? stored[k] : fallback), set: (k, v) => { stored[k] = v; } },
    registerSettingsPage: vi.fn(),
  };
  return { ctx, live, stored };
}

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const button = (live: Map<string, { area: string; render?: () => ReactNode }>) => live.get("hermes-genui-prompts");
const spark = () => screen.queryByRole("button", { name: "Prompt ideas" });

describe("registerPrompts", () => {
  it("puts the ✦ in the composer's button row and turns it once per device", async () => {
    const { ctx, live, stored } = fakeCtx();
    registerPrompts(ctx, { fill: () => {} });
    expect(button(live)?.area).toBe(PROMPTS_AREA);
    render(<>{button(live)!.render!()}</>);
    await settle();
    expect(document.querySelector(".hb-pr-spin")).toBeTruthy();
    expect(stored[SPIN_SEEN_KEY]).toBe(true);
    cleanup();
    render(<>{button(live)!.render!()}</>);
    await settle();
    expect(document.querySelector(".hb-pr-spin")).toBeNull();
  });

  it("registers no settings page of its own, so the plugin's other settings stay on one page", () => {
    const { ctx } = fakeCtx();
    registerPrompts(ctx, { fill: () => {} });
    expect(ctx.registerSettingsPage).not.toHaveBeenCalled();
  });

  it("draws nothing while it asks, and nothing at all when the setting is off", async () => {
    const { ctx, live } = fakeCtx({ shown: false, stored: { [SPIN_SEEN_KEY]: true } });
    registerPrompts(ctx, { fill: () => {} });
    render(<>{button(live)!.render!()}</>);
    expect(spark()).toBeNull(); // still asking: no flash
    await settle();
    expect(spark()).toBeNull();
  });

  it("shows the button when the setting is on, or when the backend can't say", async () => {
    for (const opts of [{ shown: true }, {}, { fail: true }]) {
      const { ctx, live } = fakeCtx({ ...opts, stored: { [SPIN_SEEN_KEY]: true } });
      registerPrompts(ctx, { fill: () => {} });
      render(<>{button(live)!.render!()}</>);
      await settle();
      expect(spark()).toBeTruthy();
      cleanup();
    }
  });

  it("reads and saves the lists through the plugin's routes", async () => {
    const { ctx, live } = fakeCtx({ stored: { [SPIN_SEEN_KEY]: true } });
    registerPrompts(ctx, { fill: () => {} });
    render(<>{button(live)!.render!()}</>);
    await settle();
    fireEvent.click(spark()!);
    await settle();
    expect(ctx.rest).toHaveBeenCalledWith("/prompts");
    fireEvent.click(screen.getByRole("button", { name: "New prompt" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Mine" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save" })); });
    expect(ctx.rest).toHaveBeenCalledWith("/prompts/mine", { method: "PUT", body: { mine: ["Mine"] } });
  });
});
