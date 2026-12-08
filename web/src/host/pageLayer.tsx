// The app's own dialog as a page layer for the ✦ phone sheet (prompts/PromptButton.tsx). Plugins get no portals, and
// on a real iPhone Safari cut a sheet drawn inside the message box down to the box. The app's dialog is drawn at page
// level, with its own dim that closes it, so the sheet gets the whole screen. An app too old to lend its dialog gets
// no layer, and the sheet stays in the box as before.
import type { ComponentType } from "react";
import type { PageLayer } from "../prompts/PromptButton";

// Loose on purpose: these are the app's components, read off the SDK at runtime, and may be missing.
type Loose = ComponentType<any> | undefined;
export type DialogKit = { Dialog?: Loose; DialogContent?: Loose; DialogTitle?: Loose };

/** The sheet's class on the app's dialog box (prompts.css lays it out as a bottom sheet). */
export const LAYER_CLASS = "hb-pr-layer";

export function pageLayer(sdk: DialogKit): PageLayer | undefined {
  const { Dialog, DialogContent, DialogTitle } = sdk;
  if (!Dialog || !DialogContent || !DialogTitle) return undefined;
  return function Layer({ label, onClose, children }) {
    return (
      <Dialog open onOpenChange={(open: boolean) => { if (!open) onClose(); }}>
        <DialogContent className={LAYER_CLASS} showCloseButton={false} aria-describedby={undefined}
          // Focus goes to the sheet itself, not a field: the message box lets go, so the keyboard drops and the
          // sheet has the screen. On close the ✦ (or Use prompt's fill) decides where focus goes.
          onOpenAutoFocus={(e: Event) => {
            e.preventDefault();
            document.querySelector<HTMLElement>(".hb-pr-paged")?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(e: Event) => e.preventDefault()}>
          <DialogTitle className="hb-sr">{label}</DialogTitle>
          {children}
        </DialogContent>
      </Dialog>
    );
  };
}
