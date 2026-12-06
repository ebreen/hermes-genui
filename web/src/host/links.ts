// Links in a board open in the user's browser. Hermes Desktop refuses every new window a page asks for — a
// `target="_blank"` link included — and opens nothing in its place (GHSA-9f4c-93c8-jc8g: only the app's own
// openExternal door may start the browser). So a list row, a card's button, a source or a table cell with a url
// looked tappable and did nothing. One listener on the document sends those clicks through the host instead.
//   click on <a href="https://www.booking.com/…" target="_blank"> inside .hb-blocks → open("https://www.booking.com/…")
//   a download link, a link outside a board, a javascript: or file: link → left to the browser and the app

/** Opens a url outside the app: ctx.os.openExternal in Hermes Desktop. May answer a promise. */
export type OpenExternal = (url: string) => unknown;

// What the app's own door accepts; anything else is not ours to open.
const SCHEMES = new Set(["http:", "https:", "mailto:"]);

/** The address a click on a board's link should open, or null when the click is not one we open. */
export function linkToOpen(event: MouseEvent): string | null {
  const target = event.target as Element | null;
  const link = target?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!link || link.hasAttribute("download") || !link.closest(".hb-blocks")) return null;
  let url: URL;
  try {
    url = new URL(link.href);
  } catch {
    return null;
  }
  return SCHEMES.has(url.protocol) ? url.href : null;
}

/**
 * Listens on `doc` for clicks and middle clicks on a board's links and hands them to `open`. Runs after the
 * blocks' own handlers (bubble phase), so a link a block already handled (defaultPrevented) is left alone.
 * Answers a function that stops listening.
 */
export function installLinkOpener(doc: Document, open: OpenExternal): () => void {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented) return;
    if (event.type === "click" ? event.button !== 0 : event.button !== 1) return;
    const url = linkToOpen(event);
    if (!url) return;
    event.preventDefault();
    try {
      Promise.resolve(open(url)).catch(() => {});
    } catch {
      // the host could not open it; the page stays as it was
    }
  };
  doc.addEventListener("click", onClick);
  doc.addEventListener("auxclick", onClick);
  return () => {
    doc.removeEventListener("click", onClick);
    doc.removeEventListener("auxclick", onClick);
  };
}
