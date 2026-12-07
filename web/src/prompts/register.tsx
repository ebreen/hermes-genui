// Puts the ✦ button in the message box (the composer's own button row, "composer.actions") and, where the app has
// Settings → Plugins pages, a "Show ✦ prompt button" switch there. That switch is the only way back once the button
// is hidden, so on an app without registerSettingsPage the list offers no Hide and the button always shows.
// Whether it is hidden, and whether its first turn was seen, is kept per device (ctx.storage).
import { useState, type ComponentType, type ReactNode } from "react";
import { PromptButton, type Viewport } from "./PromptButton";
import type { PromptLists, PromptStore } from "./PromptList";

export const PROMPTS_AREA = "composer.actions";
export const HIDDEN_KEY = "promptButtonHidden";
export const SPIN_SEEN_KEY = "promptButtonSpinSeen";

type Contribution = { id: string; area: string; title?: string; render?: () => ReactNode };
type SettingsPage = { id: string; title: string; icon?: string; render: () => ReactNode };
export type ToggleRowProps = { checked: boolean; label: string; description?: ReactNode; onChange(on: boolean): void };

export type PromptsCtx = {
  rest: (path: string, init?: { method?: string; body?: unknown }) => Promise<unknown>;
  register: (c: Contribution) => () => void;
  registerSettingsPage?: (page: SettingsPage) => () => void;
  storage?: { get(key: string, fallback?: unknown): unknown; set(key: string, value: unknown): void };
};

type Deps = {
  /** The boards' fill, aimed at the chat the user is in. */
  fill(text: string): void;
  viewport?: Viewport;
  /** The app's own settings switch (the SDK's ToggleRow), when it has one. */
  ToggleRow?: ComponentType<ToggleRowProps>;
};

export function registerPrompts(ctx: PromptsCtx, { fill, viewport, ToggleRow }: Deps): void {
  const canHide = typeof ctx.registerSettingsPage === "function";
  const read = (key: string) => {
    try {
      return ctx.storage?.get(key, false) === true;
    } catch {
      return false;
    }
  };
  const write = (key: string, value: boolean) => {
    try {
      ctx.storage?.set(key, value);
    } catch {
      // no storage: the choice lasts until the app restarts
    }
  };
  const store: PromptStore = {
    load: () => ctx.rest("/prompts") as Promise<PromptLists>,
    save: async (mine) => ((await ctx.rest("/prompts/mine", { method: "PUT", body: { mine } })) as PromptLists).mine,
  };

  let spinNext = !read(SPIN_SEEN_KEY);
  const takeSpin = () => {
    if (!spinNext) return false;
    spinNext = false;
    write(SPIN_SEEN_KEY, true);
    return true;
  };

  let off: (() => void) | null = null;
  const show = () => {
    if (off) return;
    off = ctx.register({
      id: "hermes-genui-prompts", area: PROMPTS_AREA, title: "Prompt ideas",
      render: () => <PromptButton store={store} fill={fill} viewport={viewport} spin={takeSpin}
        onHide={canHide ? () => setShown(false) : undefined} />,
    });
  };
  const setShown = (on: boolean) => {
    write(HIDDEN_KEY, !on);
    if (on) {
      spinNext = true; // brought back: turn once so the eye finds it
      show();
    } else {
      off?.();
      off = null;
    }
  };

  if (!(canHide && read(HIDDEN_KEY))) show();
  ctx.registerSettingsPage?.({
    id: "settings", title: "Hermes GenUI", icon: "sparkle",
    render: () => <PromptSettings shown={() => off !== null} setShown={setShown} ToggleRow={ToggleRow} />,
  });
}

const LABEL = "Show ✦ prompt button";
const ABOUT = "The ✦ in the message box: prompt templates and the prompts you saved. This device only.";

function PromptSettings({ shown, setShown, ToggleRow }:
  { shown: () => boolean; setShown(on: boolean): void; ToggleRow?: ComponentType<ToggleRowProps> }) {
  const [on, setOn] = useState(shown);
  const change = (next: boolean) => {
    setShown(next);
    setOn(next);
  };
  if (ToggleRow) return <ToggleRow checked={on} label={LABEL} description={ABOUT} onChange={change} />;
  return (
    <label className="hb-prompts-setting">
      <input type="checkbox" checked={on} onChange={(e) => change(e.target.checked)} />
      <span>{LABEL}<small>{ABOUT}</small></span>
    </label>
  );
}
