// What the details panel tells the blocks drawn inside it, and what the host can do (Tasks 7, 8 and 10 read these).
import { createContext } from "react";
import type { DrawChildren } from "../types";

/** True for a block drawn inside details, so it draws no ⓘ of its own. */
export const InInfo = createContext(false);

/** How the details panel draws a list of blocks (the board's own drawing), or null outside the board. */
export const DrawBlocks = createContext<DrawChildren | null>(null);

/** What the host showing the board can do. Both are true unless the host says otherwise. */
export type HostCaps = { remoteImages: boolean; openOutside: boolean };
export const HostCapsContext = createContext<HostCaps>({ remoteImages: true, openOutside: true });
