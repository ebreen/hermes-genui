// Modules the bundler provides: the Hermes plugin SDK (supplied by the app at runtime) and CSS imported as text.
declare module "@hermes/plugin-sdk" {
  export const TRANSCRIPT_DIRECTIVE_AREA: string;
  /** The app's dialog (Radix, drawn at page level), lent to the ✦ phone sheet; missing on older apps. */
  export const Dialog: import("react").ComponentType<any> | undefined;
  export const DialogContent: import("react").ComponentType<any> | undefined;
  export const DialogTitle: import("react").ComponentType<any> | undefined;
  /** The app's curated verbs: the composer draft API (see the SDK's "Composer draft API"), navigate and two state atoms. */
  export const host: {
    composer?: {
      submit(sessionId: string | null, text: string): boolean;
      insertText(sessionId: string | null, text: string, opts?: { mode?: "block" | "inline" | "prefix" }): Promise<boolean>;
      focus(sessionId: string | null): void;
    };
    navigate?: (path: string) => void;
    /** Read-only app state atoms (nanostores); only these two are used, for the ✦ button. */
    state?: {
      focusedSessionId?: { get(): string | null };
      viewport?: { get(): { width: number; height: number; narrow: boolean }; listen(fn: () => void): () => void };
    };
  };
}

declare module "*.css" {
  const text: string;
  export default text;
}
