// Modules the bundler provides: the Hermes plugin SDK (supplied by the app at runtime) and CSS imported as text.
declare module "@hermes/plugin-sdk" {
  export const TRANSCRIPT_DIRECTIVE_AREA: string;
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
  /** Settings → Plugins' switch row; absent on older apps (read it off the namespace, never as a named import). */
  export const ToggleRow: import("react").ComponentType<{
    checked: boolean;
    label: string;
    description?: import("react").ReactNode;
    onChange(on: boolean): void;
  }> | undefined;
}

declare module "*.css" {
  const text: string;
  export default text;
}
