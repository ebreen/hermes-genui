// The ✦ list and its button: a pick goes through the boards' fill and closes the list; saved prompts are added,
// edited and deleted through the backend's whole-list save; the list has no Hide (only Settings turns the button
// off); a missing route says to restart Hermes; a phone gets a bottom sheet with Save and Cancel at the top.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BlockActions } from "../host/actions";
import { PromptButton, type Viewport } from "./PromptButton";
import { LOAD_FAILED, NOT_YET, PromptList, type PromptLists } from "./PromptList";

afterEach(cleanup);

const TEMPLATES = [
  { text: "Plan a [3]-day trip to [Lisbon] as a timeline", kind: "timeline" },
  { text: "Turn [these notes] into [5] key-point cards", kind: "cards" },
];

function fakeStore(mine: string[] = [], failSave = false, loadError?: Error) {
  let saved = [...mine];
  return {
    load: vi.fn(async (): Promise<PromptLists> => {
      if (loadError) throw loadError;
      return { templates: TEMPLATES, mine: saved };
    }),
    save: vi.fn(async (next: string[]) => {
      if (failSave) throw new Error("prompt 1 is empty");
      saved = next.map((p) => p.trim());
      return saved;
    }),
  };
}

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

async function drawList(opts: { mine?: string[]; narrow?: boolean; failSave?: boolean; loadError?: Error } = {}) {
  const store = fakeStore(opts.mine, opts.failSave, opts.loadError);
  const fill = vi.fn();
  const send = vi.fn(async () => "sent" as const);
  const onClose = vi.fn();
  const wrap = (node: ReactNode) => <BlockActions.Provider value={{ send, fill }}>{node}</BlockActions.Provider>;
  render(wrap(<PromptList store={store} onClose={onClose} narrow={opts.narrow} />));
  await settle();
  return { store, fill, send, onClose };
}

describe("the prompt list", () => {
  it("shows the shipped templates with their blanks marked and the kind of board", async () => {
    await drawList();
    const row = screen.getByRole("button", { name: /Plan a \[3\]-day trip/ });
    expect([...row.querySelectorAll(".hb-pr-blank")].map((b) => b.textContent)).toEqual(["[3]", "[Lisbon]"]);
    expect(screen.getByText("timeline")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Templates" }).getAttribute("aria-selected")).toBe("true");
  });

  it("puts a picked template in the message box through the boards' fill, never sends, and closes", async () => {
    const { fill, send, onClose } = await drawList();
    fireEvent.click(screen.getByRole("button", { name: /Turn \[these notes\]/ }));
    expect(fill).toHaveBeenCalledWith("Turn [these notes] into [5] key-point cards");
    expect(send).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("says what My prompts is for while it is empty", async () => {
    await drawList();
    fireEvent.click(screen.getByRole("tab", { name: /My prompts/ }));
    expect(screen.getByText(/Nothing saved yet/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "+ New prompt" })).toBeTruthy();
  });

  it("counts saved prompts on the tab, but shows no 0", async () => {
    await drawList();
    expect(screen.getByRole("tab", { name: /My prompts/ }).textContent).toBe("My prompts");
    cleanup();
    await drawList({ mine: ["One", "Two"] });
    expect(screen.getByRole("tab", { name: /My prompts/ }).textContent).toBe("My prompts2");
  });

  it("saves a pasted prompt on top of the others and lands on My prompts", async () => {
    const { store, fill } = await drawList({ mine: ["Older prompt"] });
    fireEvent.click(screen.getByRole("button", { name: "New prompt" }));
    const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true); // nothing typed yet
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "   " } });
    expect(save.disabled).toBe(true); // only spaces
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "  Plan my [week]  " } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save" })); });
    expect(store.save).toHaveBeenCalledWith(["Plan my [week]", "Older prompt"]);
    expect(screen.getByRole("tab", { name: /My prompts/ }).getAttribute("aria-selected")).toBe("true");
    const rows = screen.getAllByRole("button", { name: /prompt|Plan/ }).filter((b) => b.className === "hb-pr-pick");
    expect(rows.map((r) => r.textContent)).toEqual(["Plan my [week]", "Older prompt"]);
    fireEvent.click(rows[0]);
    expect(fill).toHaveBeenCalledWith("Plan my [week]");
  });

  it("saves with ⌘↵ and goes back with Esc", async () => {
    const { store } = await drawList();
    fireEvent.click(screen.getByRole("button", { name: "New prompt" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Draft" } });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(store.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "New prompt" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Kept" } });
    await act(async () => { fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter", metaKey: true }); });
    expect(store.save).toHaveBeenCalledWith(["Kept"]);
  });

  it("edits a saved prompt in place", async () => {
    const { store } = await drawList({ mine: ["First", "Second"] });
    fireEvent.click(screen.getByRole("tab", { name: /My prompts/ }));
    fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[1]);
    const box = screen.getByRole("textbox") as HTMLTextAreaElement;
    expect(box.value).toBe("Second");
    fireEvent.change(box, { target: { value: "Second, better" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save" })); });
    expect(store.save).toHaveBeenCalledWith(["First", "Second, better"]);
  });

  it("asks Keep or Delete in the row before deleting", async () => {
    const { store } = await drawList({ mine: ["First", "Second"] });
    fireEvent.click(screen.getByRole("tab", { name: /My prompts/ }));
    fireEvent.click(screen.getAllByRole("button", { name: "Delete" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Keep" }));
    expect(store.save).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Keep" })).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Delete" })[0]);
    const row = screen.getByRole("button", { name: "Keep" }).closest(".hb-pr-row") as HTMLElement;
    await act(async () => { fireEvent.click(within(row).getByRole("button", { name: "Delete" })); });
    expect(store.save).toHaveBeenCalledWith(["Second"]);
    expect(screen.queryByText("First")).toBeNull();
  });

  it("keeps the box open and says why when the save is refused", async () => {
    await drawList({ failSave: true });
    fireEvent.click(screen.getByRole("button", { name: "New prompt" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save" })); });
    expect(screen.getByRole("alert").textContent).toBe("Couldn't save: prompt 1 is empty");
    expect(screen.getByRole("textbox")).toBeTruthy();
  });

  it("has no Hide and no footer: only the Settings switch turns the button off", async () => {
    await drawList();
    expect(screen.queryByRole("button", { name: /Hide/ })).toBeNull();
    expect(screen.queryByText(/Settings/)).toBeNull();
    expect(document.querySelector(".hb-pr-foot")).toBeNull();
  });

  it("says to restart Hermes when the routes are not there yet (404), and to try again otherwise", async () => {
    await drawList({ loadError: new Error("404: Not Found") });
    expect(screen.getByText(NOT_YET)).toBeTruthy();
    expect(NOT_YET).toBe("Prompts aren't available yet. Restart Hermes after updating the plugin.");
    cleanup();
    await drawList({ loadError: Object.assign(new Error("Not Found"), { status: 404 }) });
    expect(screen.getByText(NOT_YET)).toBeTruthy();
    cleanup();
    await drawList({ loadError: new Error("500: Internal Server Error") });
    expect(screen.getByText(LOAD_FAILED)).toBeTruthy();
    expect(LOAD_FAILED).toBe("Couldn't load prompts. Close the list and try again.");
  });

  it("on a phone puts Cancel and Save above the box, where the keyboard cannot cover them", async () => {
    const { onClose } = await drawList({ narrow: true });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "New prompt" }));
    const save = screen.getByRole("button", { name: "Save" });
    const box = screen.getByRole("textbox");
    expect(save.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel" }).closest(".hb-pr-addhead")).toBeTruthy();
  });
});

function viewport(narrow: boolean): Viewport {
  return { get: () => ({ narrow }), listen: () => () => {} };
}

async function drawButton(opts: { narrow?: boolean; spin?: boolean } = {}) {
  const fill = vi.fn();
  render(<div><PromptButton store={fakeStore()} fill={fill} viewport={viewport(Boolean(opts.narrow))}
    spin={() => Boolean(opts.spin)} /><p>outside</p></div>);
  return { fill, spark: screen.getByRole("button", { name: "Prompt ideas" }) };
}

describe("the ✦ button", () => {
  it("opens the list above it and closes on ✦ again, Esc, or a tap outside", async () => {
    const { spark } = await drawButton();
    fireEvent.click(spark);
    await settle();
    expect(screen.getByRole("dialog", { name: "Prompt ideas" }).className).toBe("hb-pr-panel");
    expect(spark.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(spark);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(spark);
    await settle();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(spark);
    fireEvent.click(spark);
    await settle();
    fireEvent.pointerDown(screen.getByText("outside"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("still closes on Esc after focus fell back to the page (a deleted row had it)", async () => {
    const { spark } = await drawButton();
    fireEvent.click(spark);
    await settle();
    (document.activeElement as HTMLElement).blur();
    expect(document.activeElement).toBe(document.body);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(spark);
  });

  it("leaves Esc alone when focus is somewhere else in the app", async () => {
    const { spark } = await drawButton();
    render(<input aria-label="elsewhere" />);
    fireEvent.click(spark);
    await settle();
    const other = screen.getByRole("textbox", { name: "elsewhere" });
    other.focus();
    fireEvent.keyDown(other, { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("puts a pick in the message box through the fill it was given and closes", async () => {
    const { spark, fill } = await drawButton();
    fireEvent.click(spark);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: /Plan a \[3\]-day trip/ }));
    expect(fill).toHaveBeenCalledWith("Plan a [3]-day trip to [Lisbon] as a timeline");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens as a bottom sheet over a dimmed page on a phone", async () => {
    const { spark } = await drawButton({ narrow: true });
    fireEvent.click(spark);
    await settle();
    expect(screen.getByRole("dialog").className).toBe("hb-pr-panel hb-pr-sheet");
    fireEvent.click(document.querySelector(".hb-pr-scrim")!);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("rests muted like the composer's other icons and wears the accent only while open", async () => {
    const { spark } = await drawButton();
    expect(spark.className).toBe("hb-pr-spark");
    expect(spark.querySelector("svg.hb-pr-glyph")).toBeTruthy(); // a drawn icon, sized like the host's, not a text glyph
    fireEvent.click(spark);
    expect(spark.className).toBe("hb-pr-spark hb-pr-on");
    fireEvent.click(spark);
    expect(spark.className).toBe("hb-pr-spark");
  });

  it("turns once when asked to, and not otherwise", async () => {
    await drawButton({ spin: true });
    expect(document.querySelector(".hb-pr-spin")).toBeTruthy();
    cleanup();
    await drawButton();
    expect(document.querySelector(".hb-pr-spin")).toBeNull();
  });

  it("drops the turn after a second even if the animation never reports its end", async () => {
    vi.useFakeTimers();
    try {
      await drawButton({ spin: true });
      expect(document.querySelector(".hb-pr-spin")).toBeTruthy();
      act(() => { vi.advanceTimersByTime(1000); });
      expect(document.querySelector(".hb-pr-spin")).toBeNull();
      expect(document.querySelector(".hb-pr-glyph")).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("the turn's keyframes give no start frame that could stick and keep no fill", () => {
    const css = Object.values(import.meta.glob("./prompts.css", { query: "?raw", import: "default", eager: true }))[0] as string;
    const frames = /@keyframes hb-pr-turn \{([\s\S]*?)\n\}/.exec(css)![1];
    expect(frames).not.toMatch(/from|(^|\D)0%\s*\{|scale/);
    expect(css).toMatch(/\.hb-pr-glyph\.hb-pr-spin \{[^}]*animation:[^;]* 1 none;/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.hb-pr-glyph\.hb-pr-spin \{ animation: none; \}/);
  });
});
