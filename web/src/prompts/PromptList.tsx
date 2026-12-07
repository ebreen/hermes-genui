// The ✦ list: shipped templates and the user's saved prompts, in two tabs. A tap on a row puts its text in the message
// box through the same fill the boards use (BlockActions), then the list closes; nothing is ever sent. "+" opens one
// plain box to paste a prompt; a saved prompt can be edited or deleted (with a "Keep / Delete" in its row).
// Nothing here touches the desktop app: the lists come from the plugin backend (store), the pick goes through
// BlockActions, and the doorway (the ✦ button, a phone's sheet) is the caller's. So a standalone page could reuse it.
import { useContext, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { BlockActions } from "../host/actions";

export type Template = { text: string; kind?: string };
export type PromptLists = { templates: Template[]; mine: string[]; shown?: boolean };

/** The plugin backend's two routes: GET /prompts and PUT /prompts/mine (the whole list; answers with it as saved). */
export type PromptStore = {
  load(): Promise<PromptLists>;
  save(mine: string[]): Promise<string[]>;
};

// The server's limits (core/prompts/store.py), so the box stops where the save would be refused.
export const MAX_PROMPTS = 50;
export const MAX_CHARS = 2000;
// The routes arrive with the plugin's backend, which Hermes loads only when it starts: until then they answer 404.
export const NOT_YET = "Prompts aren't available yet. Restart Hermes after updating the plugin.";
export const LOAD_FAILED = "Couldn't load prompts. Close the list and try again.";

type Props = {
  store: PromptStore;
  /** Closes the list: after a pick, and from a sheet's ✕. */
  onClose(): void;
  /** A phone or narrow window: bigger targets, the row buttons always shown, Save and Cancel at the top. */
  narrow?: boolean;
};

type Editing = { index: number | null; text: string };

/** "Plan a [3]-day trip" → "Plan a ", <span class="hb-pr-blank">[3]</span>, "-day trip" */
export function withBlanks(text: string): ReactNode[] {
  return text.split(/(\[[^\]\n]+\])/).map((part, i) =>
    i % 2 ? <span className="hb-pr-blank" key={i}>{part}</span> : part);
}

/** The app's REST door fails with "404: Not Found" (or an error carrying status 404) for a route it doesn't know. */
const isMissing = (e: unknown) =>
  (e as { status?: unknown })?.status === 404 || (e instanceof Error && /(^|\D)404(\D|$)/.test(e.message));

const why = (e: unknown) => (e instanceof Error && e.message ? `: ${e.message}` : ".");

export function PromptList({ store, onClose, narrow = false }: Props) {
  const { fill } = useContext(BlockActions);
  const [lists, setLists] = useState<PromptLists | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<"templates" | "mine">("templates");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let live = true;
    store.load().then((got) => live && setLists({ templates: got?.templates ?? [], mine: got?.mine ?? [] }))
      .catch((e) => live && setLoadError(isMissing(e) ? NOT_YET : LOAD_FAILED));
    return () => { live = false; };
  }, [store]);

  const isEditing = editing !== null;
  useEffect(() => { if (isEditing) box.current?.focus(); }, [isEditing]);

  const mine = lists?.mine ?? [];
  const pick = (text: string) => { fill(text); onClose(); };

  // Saves the whole list; the server's answer (each prompt trimmed) becomes the list shown.
  const commit = async (next: string[]): Promise<boolean> => {
    setSaving(true);
    setError(null);
    try {
      const saved = await store.save(next);
      setLists((was) => ({ templates: was?.templates ?? [], mine: Array.isArray(saved) ? saved : next }));
      return true;
    } catch (e) {
      setError(`Couldn't save${why(e)}`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (!editing || !editing.text.trim()) return;
    const text = editing.text.trim();
    const next = editing.index === null ? [text, ...mine] : mine.map((p, i) => (i === editing.index ? text : p));
    if (await commit(next)) {
      setEditing(null);
      setTab("mine");
    }
  };

  const remove = async (index: number) => {
    if (await commit(mine.filter((_, i) => i !== index))) setConfirming(null);
  };

  const cancel = () => { setEditing(null); setError(null); };
  const startNew = () => { setConfirming(null); setError(null); setEditing({ index: null, text: "" }); };

  const onBoxKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); cancel(); }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void save(); }
  };

  const cls = `hb-prompts${narrow ? " hb-pr-narrow" : ""}`;

  if (editing) {
    const canSave = Boolean(editing.text.trim()) && !saving;
    const title = editing.index === null ? "New prompt" : "Edit prompt";
    const cancelBtn = <button type="button" className="hb-pr-btn" onClick={cancel}>Cancel</button>;
    const saveBtn = (
      <button type="button" className="hb-pr-btn hb-pr-primary" disabled={!canSave} onClick={() => void save()}>
        Save
      </button>
    );
    return (
      <div className={cls}>
        {/* On a phone the keyboard covers the bottom of the sheet, so Cancel and Save sit at the top. */}
        <div className="hb-pr-addhead">
          {narrow && cancelBtn}
          <span>{title}</span>
          {narrow && saveBtn}
        </div>
        <textarea ref={box} className="hb-pr-box" aria-label={title} maxLength={MAX_CHARS} value={editing.text}
          placeholder="Paste or type a prompt. Put the parts you change in [brackets]."
          onChange={(e) => setEditing({ ...editing, text: e.target.value })} onKeyDown={onBoxKey} />
        {error && <div className="hb-pr-error" role="alert">{error}</div>}
        {!narrow && (
          <div className="hb-pr-addfoot">
            <span className="hb-pr-hint"><kbd>⌘↵</kbd> saves · <kbd>Esc</kbd> goes back</span>
            {cancelBtn}
            {saveBtn}
          </div>
        )}
      </div>
    );
  }

  const full = mine.length >= MAX_PROMPTS;
  return (
    <div className={cls}>
      <div className="hb-pr-tabs">
        <span className="hb-pr-tablist" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "templates"} className="hb-pr-tab"
            onClick={() => setTab("templates")}>Templates</button>
          <button type="button" role="tab" aria-selected={tab === "mine"} className="hb-pr-tab"
            onClick={() => setTab("mine")}>My prompts{mine.length > 0 ? <span className="hb-pr-count">{mine.length}</span> : null}</button>
        </span>
        <span className="hb-pr-grow" />
        <button type="button" className="hb-pr-icon" aria-label="New prompt" disabled={!lists || full}
          title={full ? `${MAX_PROMPTS} saved prompts is the most` : "New prompt"} onClick={startNew}>+</button>
        {narrow && <button type="button" className="hb-pr-icon" aria-label="Close" onClick={onClose}>✕</button>}
      </div>
      <div className="hb-pr-list" role="tabpanel">
        {loadError ? <div className="hb-pr-empty">{loadError}</div>
          : !lists ? <div className="hb-pr-empty">Loading…</div>
          : tab === "templates" ? lists.templates.map((t, i) => (
            <div className="hb-pr-row" key={i}>
              <button type="button" className="hb-pr-pick" onClick={() => pick(t.text)}>
                <span className="hb-pr-clamp">{withBlanks(t.text)}</span>
              </button>
              {t.kind && <span className="hb-pr-kind">{t.kind}</span>}
            </div>
          ))
          : mine.length === 0 ? (
            <div className="hb-pr-empty">
              Nothing saved yet. Paste a prompt you like and it stays here.
              <div><button type="button" className="hb-pr-btn" onClick={startNew}>+ New prompt</button></div>
            </div>
          )
          : mine.map((text, i) => (
            <div className={`hb-pr-row${confirming === i ? " hb-pr-confirming" : ""}`} key={`${i}:${text}`}>
              <button type="button" className="hb-pr-pick" onClick={() => pick(text)}>
                <span className="hb-pr-clamp">{withBlanks(text)}</span>
              </button>
              {confirming === i ? (
                <>
                  <button type="button" className="hb-pr-btn" disabled={saving} onClick={() => setConfirming(null)}>
                    Keep
                  </button>
                  <button type="button" className="hb-pr-btn hb-pr-danger" disabled={saving}
                    onClick={() => void remove(i)}>Delete</button>
                </>
              ) : (
                <>
                  <button type="button" className="hb-pr-icon hb-pr-rowact" aria-label="Edit" title="Edit"
                    onClick={() => { setError(null); setEditing({ index: i, text }); }}>{PENCIL}</button>
                  <button type="button" className="hb-pr-icon hb-pr-rowact" aria-label="Delete" title="Delete"
                    onClick={() => setConfirming(i)}>{BIN}</button>
                </>
              )}
            </div>
          ))}
      </div>
      {error && <div className="hb-pr-error" role="alert">{error}</div>}
    </div>
  );
}

const svg = (d: string) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const PENCIL = svg("M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4");
const BIN = svg("M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3");
