// Registers the `::blocks{id="..."}` transcript directive and scopes each board's composer and REST calls to its own
// chat (#98, #126). Kept separate from plugin.tsx (which imports @hermes/plugin-sdk) so tests can exercise the real
// directive wiring directly, the same way live/register.tsx and prompts/register.tsx do.
import type { ReactNode } from "react";
import { sessionRest, type HostRest, type Rest, type SendOptions, type SendResult } from "./actions";
import { BlockTag } from "./BlockTag";
import { SpokenActions } from "./spoken";

export type TagRenderProps = {
  attrs: Record<string, string>;
  sessionId?: string;
  streaming: boolean;
};

export type TagCtx = {
  rest: HostRest;
  register: (c: {
    id: string;
    area: string;
    data: { name: string; render: (props: TagRenderProps) => ReactNode };
  }) => unknown;
};

type Deps = {
  area: string;
  sendIn: (sessionId?: string) => (text: string, opts?: SendOptions) => Promise<SendResult>;
  fillIn: (sessionId?: string) => (text: string) => void;
};

export function registerBlocksTag(ctx: TagCtx, { area, sendIn, fillIn }: Deps): void {
  // One REST function per chat, kept across renders: board effects list `rest` in their deps (core/blockState.ts,
  // core/LivingBoards.tsx), so a new function on every host re-render would ask the server again each time.
  const rests = new Map<string, Rest>();
  const restIn = (sessionId?: string) => {
    const key = sessionId ?? "";
    let rest = rests.get(key);
    if (!rest) {
      rest = sessionRest((path, init) => ctx.rest(path, init), sessionId);
      rests.set(key, rest);
    }
    return rest;
  };
  ctx.register({
    id: "hermes-genui-tag",
    area,
    data: {
      name: "blocks",
      render: ({ attrs, sessionId, streaming }) => {
        const rest = restIn(sessionId);
        return (
          <SpokenActions
            value={{ send: sendIn(sessionId), fill: fillIn(sessionId), rest, blockId: attrs?.id, sessionScope: sessionId }}
          >
            <BlockTag id={attrs?.id} streaming={Boolean(streaming)} load={(blockId) => rest(`/blocks/${blockId}`)} />
          </SpokenActions>
        );
      },
    },
  });
}
