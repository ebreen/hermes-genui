import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Blocks } from "../../core/Blocks";
import { HostCapsContext } from "../../core/info/context";
import { readBlocks } from "../../core/readBlocks";
import * as exportLib from "../../lib/export";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const EVENT = { type: "calendar_add", title: "Keynote, day 1", start: "2027-03-12T10:00", place: "Hall A" };
const draw = (caps = { remoteImages: true, openOutside: true }) =>
  render(
    <HostCapsContext.Provider value={caps}><Blocks blocks={readBlocks([EVENT])} /></HostCapsContext.Provider>,
  ).container;

describe("calendar_add", () => {
  it("names the event and saves its .ics file when the button is pressed", async () => {
    const save = vi.spyOn(exportLib, "saveBlob").mockImplementation(() => {});
    const c = draw();
    expect(c.textContent).toContain("Keynote, day 1");
    expect(c.textContent).toContain("Hall A");
    fireEvent.click(screen.getByRole("button", { name: "Add to calendar" }));
    expect(save).toHaveBeenCalledTimes(1);
    const [blob, name] = save.mock.calls[0];
    expect(name).toBe("Keynote, day 1.ics");
    expect(blob.type).toContain("text/calendar");
    const text = await blob.text();
    expect(text).toContain("SUMMARY:Keynote\\, day 1");
    expect(text).toMatch(/UID:[0-9a-f]+@hermes-genui/);
  });
  it("draws nothing when the host cannot open things outside", () => {
    const c = draw({ remoteImages: true, openOutside: false });
    expect(c.querySelector(".hb-cal-add")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
