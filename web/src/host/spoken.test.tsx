import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useContext } from "react";
import { BlockActions, SENT_WORDS, type Actions, type SendResult } from "./actions";
import { SpokenActions } from "./spoken";

afterEach(() => { cleanup(); vi.useRealTimers(); });

function Tap({ text, force }: { text: string; force?: boolean }) {
  const { send } = useContext(BlockActions);
  return <button type="button" onClick={() => void send(text, force ? { force } : undefined)}>{text}</button>;
}

function draw(answer: SendResult, force = false) {
  const send = vi.fn(async (): Promise<SendResult> => answer);
  const value: Actions = { send, fill: vi.fn() };
  render(<SpokenActions value={value}><Tap text="Plan day 2" force={force} /></SpokenActions>);
  return send;
}

async function tap() {
  await act(async () => { fireEvent.click(screen.getByRole("button")); });
}

describe("SpokenActions", () => {
  it("says so when a tap only reached the composer", async () => {
    draw("drafted");
    await tap();
    expect(screen.getByRole("status").textContent).toBe(SENT_WORDS.drafted);
  });

  it("says so when a tap reached nothing", async () => {
    draw("closed");
    await tap();
    expect(screen.getByRole("status").textContent).toBe(SENT_WORDS.closed);
  });

  it("stays quiet when the message was sent", async () => {
    draw("sent");
    await tap();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("leaves a block that speaks for itself (force) to say it", async () => {
    draw("drafted", true);
    await tap();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("sends a double tap once", async () => {
    const send = draw("sent");
    await tap();
    await tap();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("sends the same tap again once a moment has passed", async () => {
    vi.useFakeTimers();
    const send = draw("sent");
    await tap();
    await act(async () => { vi.advanceTimersByTime(2000); });
    await tap();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("lets the note go after a while", async () => {
    vi.useFakeTimers();
    draw("failed");
    await tap();
    expect(screen.getByRole("status")).toBeTruthy();
    await act(async () => { vi.advanceTimersByTime(7000); });
    expect(screen.queryByRole("status")).toBeNull();
  });
});
