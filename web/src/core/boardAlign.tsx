// The two board-wide voices (core/Blocks.tsx), carried down so every block — top level or nested — resolves both
// the same way: `board` places the cards, `text` says how the words inside the blocks that carry text should read.
// Details (core/info/InfoContent.tsx) set both back to unsaid, so a board placed in the centre still reads its
// details left; a block inside them that asks for its own place keeps it.
//   <BoardAlign board="center"> … a callout with no align of its own sits centred
//   <BoardAlign> (inside details) … the same callout sits left
import { createContext, useContext, type ReactNode } from "react";
import type { Align } from "./fields";

type Voices = { board?: Align; text?: Align };

const AlignScope = createContext<Voices>({ board: undefined, text: undefined });

export function BoardAlign({ board, text, children }: Voices & { children: ReactNode }) {
  return <AlignScope.Provider value={{ board, text }}>{children}</AlignScope.Provider>;
}

/** The board's voices where a block is drawn: unsaid outside a board and inside details. */
export function useBoardAlign(): Voices {
  return useContext(AlignScope);
}
