// Puts the ✦ button in the message box (the composer's own button row, "composer.actions"). Whether it shows is the
// plugin's own "Show ✦ prompt ideas" setting (plugin.yaml's config_schema, on by default), which lives on the same
// Settings → Plugins → Hermes GenUI page as the plugin's other settings. The backend reports it with the lists
// (GET /prompts → {"shown": false, ...}), and the button asks each time the message box appears, so a change shows
// as soon as you go back to a chat. The plugin registers no settings page of its own: one would fold those other
// settings away into an "Agent settings" sub-page. Whether the first turn was seen is kept per device (ctx.storage).
import { useEffect, useState, type ReactNode } from "react";
import { type PageLayer, PromptButton, type Viewport } from "./PromptButton";
import type { PromptLists, PromptStore } from "./PromptList";

export const PROMPTS_AREA = "composer.actions";
export const SPIN_SEEN_KEY = "promptButtonSpinSeen";

type Contribution = { id: string; area: string; title?: string; render?: () => ReactNode };

export type PromptsCtx = {
  rest: (path: string, init?: { method?: string; body?: unknown }) => Promise<unknown>;
  register: (c: Contribution) => () => void;
  storage?: { get(key: string, fallback?: unknown): unknown; set(key: string, value: unknown): void };
};

type Deps = {
  /** The boards' fill, aimed at the chat the user is in. */
  fill(text: string): void;
  viewport?: Viewport;
  /** The app's page-level dialog, for the phone sheet (PromptButton.tsx). */
  layer?: PageLayer;
};

export function registerPrompts(ctx: PromptsCtx, { fill, viewport, layer }: Deps): void {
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
      // no storage: the turn shows again after a restart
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

  ctx.register({
    id: "hermes-genui-prompts", area: PROMPTS_AREA, title: "Prompt ideas",
    render: () => <PromptSlot store={store} fill={fill} viewport={viewport} spin={takeSpin} layer={layer} />,
  });
}

type SlotProps = { store: PromptStore; fill(text: string): void; viewport?: Viewport; spin(): boolean; layer?: PageLayer };

/** The button, once the backend says the setting is on. Nothing is drawn while it is asked, so a switched-off button
 *  never flashes; a backend that can't answer (too old, or unreachable) leaves the button on, where its list says
 *  what to do. */
export function PromptSlot({ store, ...rest }: SlotProps) {
  const [shown, setShown] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    store.load().then(
      (lists) => { if (live) setShown(lists?.shown !== false); },
      () => { if (live) setShown(true); },
    );
    return () => { live = false; };
  }, [store]);
  return shown ? <PromptButton store={store} {...rest} /> : null;
}
