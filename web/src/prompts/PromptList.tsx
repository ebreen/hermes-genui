// The ✦ list: shipped recipes (whole-board prompts) and the user's saved prompts, in two tabs. On a wide window it is
// two panes: the rows on the left, and on the right the selected row's preview (its blanks as small fields, a sketch
// of the board, the full prompt folded) with Use prompt at the bottom. Hover or ↑↓ selects, a double-click or Enter
// uses. On a phone, or a window too small for two panes, it is one pane: a tap opens the row's own screen, ‹ goes back.
// Use prompt puts the text, blanks filled in, in the message box through the boards' fill (BlockActions) and closes the
// list; nothing is ever sent. "+" opens a box to paste a prompt; a saved prompt can be edited or deleted ("Keep /
// Delete" first), and "Save a copy" copies a recipe, with your values, into My prompts.
// Nothing here touches the desktop app: the lists come from the plugin backend (store), the pick goes through
// BlockActions, and the doorway (the ✦ button, a phone's sheet) is the caller's. So a standalone page could reuse it.
import { useContext, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { BlockActions } from "../host/actions";
import {
  blanks, blockName, fillIn, fillKeepingBlanks, own, savedRecipe, splitBlanks, toRecipe, type Recipe,
} from "./recipes";
import { Sketch } from "./Sketch";

/** How long the pointer rests on a row before the preview follows it (ms). */
export const HOVER_MS = 120;

export type { Recipe } from "./recipes";
export type PromptLists = { templates: unknown[]; mine: string[]; shown?: boolean };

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
  /** Closes the list: after a pick (the message box takes focus), and from a sheet's ✕ (refocus: the ✦ takes it). */
  onClose(refocus?: boolean): void;
  /** A phone: finger-sized targets, a ✕, Save and Cancel at the top of the paste screen. */
  narrow?: boolean;
  /** One pane (the list, then a row's own screen) instead of two side by side. A phone always gets one. */
  onePane?: boolean;
};

type Tab = "recipes" | "mine";
/** A row: a recipe, or a saved prompt (with its place in the saved list). */
type Item = Recipe & { key: string; index?: number };
type Editing = { index: number | null; text: string };
type Values = Record<string, Record<string, string>>;

/** The app's REST door fails with "404: Not Found" (or an error carrying status 404) for a route it doesn't know. */
const isMissing = (e: unknown) =>
  (e as { status?: unknown })?.status === 404 || (e instanceof Error && /(^|\D)404(\D|$)/.test(e.message));

const why = (e: unknown) => (e instanceof Error && e.message ? `: ${e.message}` : ".");

const blocksLine = (r: Recipe) => r.blocks.map(blockName).join(" · ") || "Your prompt";

const meta = (item: Item) =>
  [item.blocks.length ? `${item.blocks.length} block${item.blocks.length === 1 ? "" : "s"}` : "",
    item.index !== undefined ? "saved by you" : ""].filter(Boolean).join(" · ");

/** The full prompt with the values in, each filled blank in the accent colour. */
function filledText(text: string, values: Record<string, string>): ReactNode[] {
  return splitBlanks(text).map((part, i) =>
    i % 2 ? <span className="hb-pr-blank" key={i}>{own(values, part)?.trim() || part}</span> : part);
}

export function PromptList({ store, onClose, narrow = false, onePane = narrow }: Props) {
  const { fill } = useContext(BlockActions);
  const [lists, setLists] = useState<{ recipes: Recipe[]; mine: string[] } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("recipes");
  const [sel, setSel] = useState(0);
  // One pane: the selected row's own screen is open.
  const [detail, setDetail] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // What the user typed in each prompt's blanks, while the list is open: {"r:trip": {"Mussoorie": "Goa"}}.
  const [values, setValues] = useState<Values>({});
  const root = useRef<HTMLDivElement>(null);
  const listBox = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const keyed = useRef(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => { if (hoverTimer.current) clearTimeout(hoverTimer.current); }, []);
  const uid = useId();

  useEffect(() => {
    let live = true;
    store.load().then((got) => {
      if (!live) return;
      const recipes = (Array.isArray(got?.templates) ? got.templates : []).map(toRecipe)
        .filter((r): r is Recipe => r !== null);
      setLists({ recipes, mine: Array.isArray(got?.mine) ? got.mine : [] });
    }).catch((e) => live && setLoadError(isMissing(e) ? NOT_YET : LOAD_FAILED));
    return () => { live = false; };
  }, [store]);

  const loaded = lists !== null;
  // Keyboard users land on the rows, where ↑↓ and Enter work; never taken from a field the user is already in.
  useEffect(() => {
    if (!loaded || narrow) return;
    const at = document.activeElement;
    if (!at || at === document.body || at === root.current?.parentElement) listBox.current?.focus({ preventScroll: true });
  }, [loaded, narrow]);

  const isEditing = editing !== null;
  useEffect(() => { if (isEditing) box.current?.focus(); }, [isEditing]);

  const mine = lists?.mine ?? [];
  const items: Item[] = tab === "recipes"
    ? (lists?.recipes ?? []).map((r) => ({ ...r, key: `r:${r.id}` }))
    : mine.map((text, i) => ({ ...savedRecipe(text, i), key: `m:${text}`, index: i }));
  const at = Math.min(sel, items.length - 1);
  const current = at >= 0 ? items[at] : undefined;
  const showDetail = onePane && detail && current !== undefined && !editing;

  // One pane: focus follows the screen, into a row's screen and back to the rows.
  const wasDetail = useRef(false);
  useEffect(() => {
    if (showDetail) screenRef.current?.focus({ preventScroll: true });
    else if (wasDetail.current && !editing) listBox.current?.focus({ preventScroll: true });
    wasDetail.current = showDetail;
  }, [showDetail, editing]);

  // A row picked with ↑↓ scrolls into view (a hovered one is already there).
  useEffect(() => {
    if (!keyed.current) return;
    keyed.current = false;
    listBox.current?.querySelector<HTMLElement>("[aria-selected='true']")?.scrollIntoView?.({ block: "nearest" });
  }, [at]);

  const choose = (i: number) => {
    if (i === at) return;
    setSel(i);
    setConfirming(false);
    setError(null);
  };
  const valuesOf = (item: Item) => values[item.key] ?? {};
  const setValue = (item: Item, word: string, value: string) =>
    setValues((was) => ({ ...was, [item.key]: { ...was[item.key], [word]: value } }));

  const use = (item: Item) => { fill(fillIn(item.text, valuesOf(item))); onClose(); };

  // Saves the whole list; the server's answer (each prompt trimmed) becomes the list shown.
  const commit = async (next: string[]): Promise<boolean> => {
    setSaving(true);
    setError(null);
    try {
      const saved = await store.save(next);
      setLists((was) => ({ recipes: was?.recipes ?? [], mine: Array.isArray(saved) ? saved : next }));
      return true;
    } catch (e) {
      setError(`Couldn't save${why(e)}`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  // The editor as it is now: a save that finishes after the user moved on (Cancel, a new draft) leaves it alone.
  const draft = useRef(editing);
  draft.current = editing;
  const save = async () => {
    if (!editing || !editing.text.trim()) return;
    const submitted = editing;
    const text = editing.text.trim();
    const next = editing.index === null ? [text, ...mine] : mine.map((p, i) => (i === editing.index ? text : p));
    if (await commit(next) && draft.current === submitted) {
      setTab("mine");
      setSel(submitted.index ?? 0);
      if (submitted.index === null) setDetail(false);
      setEditing(null);
    }
  };

  const saveCopy = async (item: Item) => {
    if (await commit([fillKeepingBlanks(item.text, valuesOf(item)), ...mine])) {
      setTab("mine");
      setSel(0);
      setDetail(false);
    }
  };

  const remove = async (item: Item) => {
    if (item.index === undefined) return;
    if (await commit(mine.filter((_, i) => i !== item.index))) {
      setConfirming(false);
      setDetail(false);
    }
  };

  const cancel = () => { setEditing(null); setError(null); };
  const startNew = () => {
    setConfirming(false);
    setError(null);
    setTab("mine");
    setEditing({ index: null, text: "" });
  };
  const startEdit = (item: Item) => {
    setConfirming(false);
    setError(null);
    setEditing({ index: item.index ?? null, text: item.text });
  };
  const switchTab = (to: Tab) => {
    setTab(to);
    setSel(0);
    setDetail(false);
    setEditing(null);
    setConfirming(false);
    setError(null);
  };
  const open = (i: number) => {
    choose(i);
    setEditing(null);
    if (onePane) setDetail(true);
  };

  const onBoxKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); cancel(); }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void save(); }
  };

  const onListKey = (e: KeyboardEvent) => {
    if (!items.length || editing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      keyed.current = true;
      choose((at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
    } else if (e.key === "Enter" && current) {
      e.preventDefault();
      if (onePane) setDetail(true);
      else use(current);
    }
  };

  const full = mine.length >= MAX_PROMPTS;
  const errorLine = error && <div className="hb-pr-error" role="alert">{error}</div>;

  const head = (
    <div className="hb-pr-tabs">
      <span className="hb-pr-tablist" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "recipes"} className="hb-pr-tab"
          onClick={() => switchTab("recipes")}>Recipes</button>
        <button type="button" role="tab" aria-selected={tab === "mine"} className="hb-pr-tab"
          onClick={() => switchTab("mine")}>My prompts{mine.length > 0 ? <span className="hb-pr-count">{mine.length}</span> : null}</button>
      </span>
      <span className="hb-pr-grow" />
      <button type="button" className="hb-pr-icon" aria-label="New prompt" disabled={!lists || full}
        title={full ? `${MAX_PROMPTS} saved prompts is the most` : "New prompt"} onClick={startNew}>+</button>
      {narrow && <button type="button" className="hb-pr-icon" aria-label="Close" onClick={() => onClose(true)}>✕</button>}
    </div>
  );

  // Hover selects a row only once the pointer rests on it, so crossing other rows on the way to the preview's
  // buttons (Save a copy, Use prompt) doesn't swap the preview under the pointer. A click selects at once.
  const pointAt = (i: number | null) => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = i === null || i === at ? undefined : setTimeout(() => choose(i), HOVER_MS);
  };

  // Only the selected row looks selected (hover selects it); none while a new prompt is being pasted.
  const lit = editing?.index === null ? -1 : at;
  const rows = loadError ? <div className="hb-pr-empty">{loadError}</div>
    : !lists ? <div className="hb-pr-empty">Loading…</div>
    : items.length === 0 ? (
      <div className="hb-pr-empty">
        Nothing saved yet. Paste a prompt you like and it stays here.
        <div><button type="button" className="hb-pr-btn" onClick={startNew}>+ New prompt</button></div>
      </div>
    ) : (
      <div ref={listBox} className="hb-pr-list" role="listbox" tabIndex={0}
        aria-label={tab === "recipes" ? "Recipes" : "My prompts"}
        aria-activedescendant={lit >= 0 ? `${uid}-${lit}` : undefined} onKeyDown={onListKey}
        onMouseLeave={() => pointAt(null)}>
        {items.map((item, i) => (
          <div key={item.key + i} id={`${uid}-${i}`} role="option" aria-selected={i === lit} className="hb-pr-row"
            onMouseMove={() => { if (!editing) pointAt(i); }} onClick={() => { pointAt(null); open(i); }}
            onDoubleClick={() => { if (!onePane) use(item); }}>
            <span className="hb-pr-glyph-box" aria-hidden="true">{item.glyph}</span>
            <span className="hb-pr-rowtext">
              <span className="hb-pr-title">{item.title}</span>
              <span className="hb-pr-sub">{blocksLine(item)}</span>
            </span>
          </div>
        ))}
      </div>
    );

  const preview = (item: Item) => {
    const vals = valuesOf(item);
    const words = blanks(item.text);
    return (
      <>
        {words.length > 0 && (
          <div className="hb-pr-fields">
            {words.map((word) => {
              const label = own(item.fields, word);
              const value = own(vals, word) ?? word;
              return (
                <label className="hb-pr-field" key={word}>
                  {label && <span className="hb-pr-flabel">{label}</span>}
                  <input aria-label={label || word} value={value} spellCheck={false}
                    style={{ width: `${Math.max(3, Array.from(value).length) + 2}ch` }}
                    onChange={(e) => setValue(item, word, e.target.value)}
                    onKeyDown={(e) => {
                      // A wide window: ↵ in a field uses the prompt, as the button's ↵ says.
                      if (e.key === "Enter" && !onePane && !e.nativeEvent.isComposing) { e.preventDefault(); use(item); }
                    }} />
                </label>
              );
            })}
          </div>
        )}
        <Sketch blocks={item.blocks} />
        <details className="hb-pr-fold">
          <summary>Full prompt</summary>
          <div className="hb-pr-full">{filledText(item.text, vals)}</div>
        </details>
      </>
    );
  };

  // The action bar: pinned under the preview on a wide window, stuck to the bottom of a row's screen in one pane.
  const bar = (item: Item) => (
    <div className="hb-pr-bar">
      {confirming && item.index !== undefined ? (
        <>
          <span className="hb-pr-ask">Delete this prompt?</span>
          <span className="hb-pr-grow" />
          <button type="button" className="hb-pr-btn" disabled={saving} onClick={() => setConfirming(false)}>Keep</button>
          <button type="button" className="hb-pr-btn hb-pr-danger" disabled={saving}
            onClick={() => void remove(item)}>Delete</button>
        </>
      ) : (
        <>
          {item.index === undefined ? (
            <button type="button" className="hb-pr-btn" title="Copy into My prompts to change it"
              disabled={saving || full} onClick={() => void saveCopy(item)}>Save a copy</button>
          ) : (
            <>
              {/* A save on its way may add a prompt above this one: an edit or delete by its place waits for it. */}
              <button type="button" className="hb-pr-btn" disabled={saving} onClick={() => startEdit(item)}>Edit</button>
              <button type="button" className="hb-pr-btn" disabled={saving} onClick={() => setConfirming(true)}>Delete</button>
            </>
          )}
          <span className="hb-pr-grow" />
          <button type="button" className="hb-pr-btn hb-pr-primary hb-pr-use" onClick={() => use(item)}>
            Use prompt{!onePane && <kbd aria-hidden="true">↵</kbd>}
          </button>
        </>
      )}
    </div>
  );

  const paste = (() => {
    if (!editing) return null;
    const canSave = Boolean(editing.text.trim()) && !saving;
    const title = editing.index === null ? "New prompt" : "Edit prompt";
    const cancelBtn = <button type="button" className="hb-pr-btn" onClick={cancel}>Cancel</button>;
    const saveBtn = (
      <button type="button" className="hb-pr-btn hb-pr-primary" disabled={!canSave} onClick={() => void save()}>
        Save
      </button>
    );
    return (
      <div className="hb-pr-paste">
        {/* On a phone the keyboard covers the bottom of the sheet, so Cancel and Save sit at the top. */}
        <div className="hb-pr-addhead">
          {narrow && cancelBtn}
          <span className="hb-pr-phead"><b>{title}</b>{!narrow && <span>Put the parts you change in [brackets]</span>}</span>
          {narrow && saveBtn}
        </div>
        <textarea ref={box} className="hb-pr-box" aria-label={title} maxLength={MAX_CHARS} value={editing.text}
          placeholder="Paste or type a prompt. Put the parts you change in [brackets]."
          onChange={(e) => setEditing({ ...editing, text: e.target.value })} onKeyDown={onBoxKey} />
        {errorLine}
        {!narrow && (
          <div className="hb-pr-bar">
            <span className="hb-pr-hint"><kbd>⌘↵</kbd> saves · <kbd>Esc</kbd> goes back</span>
            {cancelBtn}
            {saveBtn}
          </div>
        )}
      </div>
    );
  })();

  const cls = `hb-prompts${narrow ? " hb-pr-narrow" : ""}${onePane ? " hb-pr-onepane" : " hb-pr-split"}`;

  if (onePane) {
    // The list stays underneath (keeping its scroll); a row's screen or the paste screen slides over it.
    const covered = Boolean(editing) || showDetail;
    return (
      <div ref={root} className={cls}>
        <div className="hb-pr-under" inert={covered} aria-hidden={covered || undefined}>
          {head}
          {rows}
          {!covered && errorLine}
        </div>
        {editing ? <div className="hb-pr-screen">{paste}</div>
          : showDetail && current ? (
            <div ref={screenRef} className="hb-pr-screen" role="group" aria-label={current.title} tabIndex={-1}>
              <div className="hb-pr-dhead">
                <button type="button" className="hb-pr-icon hb-pr-back" aria-label="Back"
                  onClick={() => { setDetail(false); setConfirming(false); setError(null); }}>‹</button>
                <span className="hb-pr-phead"><b>{current.title}</b><span>{meta(current)}</span></span>
              </div>
              <div className="hb-pr-scroll">{preview(current)}{errorLine}</div>
              {bar(current)}
            </div>
          ) : null}
      </div>
    );
  }

  return (
    <div ref={root} className={cls}>
      {head}
      <div className="hb-pr-body">
        <div className="hb-pr-left">{rows}</div>
        <div className="hb-pr-pane">
          {paste ?? (current ? (
            <>
              <div className="hb-pr-scroll">
                <div className="hb-pr-phead"><b>{current.title}</b><span>{meta(current)}</span></div>
                {preview(current)}
                {errorLine}
              </div>
              {bar(current)}
            </>
          ) : lists && !loadError ? (
            <div className="hb-pr-empty">Your saved prompts show here, with their blanks as fields.</div>
          ) : null)}
        </div>
      </div>
    </div>
  );
}
