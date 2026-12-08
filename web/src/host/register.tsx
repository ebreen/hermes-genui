// Registers the `::blocks{id="..."}` transcript directive and scopes each board's composer and REST calls to its own
// chat (#98, #126). Kept separate from plugin.tsx (which imports @hermes/plugin-sdk) so tests can exercise the real
// directive wiring directly, the same way live/register.tsx and prompts/register.tsx do.
import type { ReactNode } from "react";
import { sessionRest, type HostRest, type SendOptions, type SendResult } from "./actions";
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
  const restIn = (sessionId?: string) => sessionRest((path, init) => ctx.rest(path, init), sessionId);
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
