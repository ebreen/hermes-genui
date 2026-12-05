// @vitest-environment node
// Real-Chrome check of the ring's stage word: for each ring size x word x card width, the caption text is the full label,
// is one line (single words), and sits inside its card. Skipped (not failed) only when Chrome is not installed.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { describe, expect, it } from "vitest";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const here = dirname(fileURLToPath(import.meta.url));
const WORDS = ["BUILD", "VERIFY", "IMPLEMENT", "MAINTAIN", "LONG STAGE NAME HERE", "ALPHA BRAVO CHARLIE DELTA ECHO", "SUPERCALIFRAGILISTICEXPIALID", "SUPERCALIFRAGILISTICEXPIALIDOCIOUS"];
const WIDTHS = [240, 360, 760];

const entry = `
import { createRoot } from "react-dom/client";
import { Blocks } from ${JSON.stringify(join(here, "../../core/Blocks"))};
import { readBlocks } from ${JSON.stringify(join(here, "../../core/readBlocks"))};
import tokens from ${JSON.stringify(join(here, "../../styles/tokens.css"))};
import shared from ${JSON.stringify(join(here, "../../styles/shared.css"))};
import cardsCss from ${JSON.stringify(join(here, "cards.css"))};
const st = document.createElement("style"); st.textContent = [tokens, shared, cardsCss].join("\\n"); document.head.append(st);
const G = Number(new URLSearchParams(location.search).get("g"));
const WORDS = ${JSON.stringify(WORDS)}.slice(G * 4, G * 4 + 4);
const items = []; for (const w of WORDS) for (const size of ["sm", "md"]) items.push({ title: w + " " + size, status: "active",
  ring: { stages: ["PLAN", w, "SHIP", "RUN"], at: 1, label: w, size, tone: "good" }, metrics: [{ label: "velocity", value: "0.75/wk" }] });
const W = Number(new URLSearchParams(location.search).get("w"));
createRoot(document.getElementById("root")).render(<div style={{ width: W, padding: 0 }}><Blocks blocks={readBlocks([{ type: "cards", columns: 1, items }])} /></div>);
`;

const measure = `JSON.stringify([...document.querySelectorAll('.hb-card')].map((c) => {
  const card = c.getBoundingClientRect(), cap = c.querySelector('.hb-card-ring-caption'), svg = c.querySelector('.hb-card-ring');
  const r = document.createRange(); r.selectNodeContents(cap); const b = r.getBoundingClientRect();
  const lines = new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
  return { text: cap.textContent, title: cap.getAttribute('title'), aria: svg.getAttribute('aria-label'), svgTitle: svg.querySelector('title').textContent,
    insideText: svg.querySelector('text') ? svg.querySelector('text').textContent : '', lines, fontPx: parseFloat(getComputedStyle(cap).fontSize),
    fits: (() => { const m = document.createElement('span'); m.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + getComputedStyle(cap).font; m.textContent = cap.textContent; document.body.append(m); const t = m.getBoundingClientRect().width; m.remove(); const cs = getComputedStyle(c); return t <= c.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); })(), left: b.left - card.left, right: card.right - b.right, w: card.width };
}))`;

describe.skipIf(!existsSync(CHROME))("cards: the stage word in real Chrome", () => {
  it("is the whole label, on one line, inside the card, at every ring size and card width", async () => {
    const tmp = mkdtempSync(join(process.env.TMPDIR ?? "/Volumes/GOS_Ext_Store/HermesData/tmp", "ringchk-"));
    const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${join(tmp, "prof")}`, "--no-first-run", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
    try {
      const out = await build({ stdin: { contents: entry, resolveDir: here, loader: "tsx" }, bundle: true, write: false, jsx: "automatic", format: "iife",
        loader: { ".css": "text" }, target: "es2022", logLevel: "silent" });
      mkdirSync(tmp, { recursive: true });
      writeFileSync(join(tmp, "page.html"), `<!doctype html><meta charset=utf-8><body style="margin:0"><div id=root></div><script>${out.outputFiles[0].text.replace(/<\/script/g, "<\\/script")}</script>`);
      const port = await new Promise<number>((res, rej) => {
        let buf = ""; const t = setTimeout(() => rej(new Error("chrome did not start")), 20000);
        chrome.stderr!.on("data", (d: unknown) => { buf += d; const m = /ws:\/\/127\.0\.0\.1:(\d+)\//.exec(buf); if (m) { clearTimeout(t); res(Number(m[1])); } });
      });
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const ws = new WebSocket(list.find((t: { type: string }) => t.type === "page").webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = r; });
      let id = 0; const pend: Record<number, (v: any) => void> = {};
      ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id && pend[m.id]) pend[m.id](m.result); };
      const cdp = (method: string, params = {}) => new Promise<any>((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
      await cdp("Page.enable");
      let checked = 0; const matrix: unknown[] = [];
      for (const g of [0, 1]) for (const w of WIDTHS) {
        await cdp("Emulation.setDeviceMetricsOverride", { width: w + 40, height: 1600, deviceScaleFactor: 1, mobile: false });
        await cdp("Page.navigate", { url: `file://${join(tmp, "page.html")}?w=${w}&g=${g}` });
        await new Promise((r) => setTimeout(r, 1000));
        const res = await cdp("Runtime.evaluate", { expression: measure, returnByValue: true });
        const rows = JSON.parse(res.result.value) as any[];
        const GW = WORDS.slice(g * 4, g * 4 + 4);
        expect(rows).toHaveLength(GW.length * 2);
        rows.forEach((row, i) => {
          const word = GW[Math.floor(i / 2)], where = `${word} ${i % 2 ? "md" : "sm"} @${w}`;
          expect(Math.abs(row.w - w), where + " card width").toBeLessThanOrEqual(1);   // the card really is this wide
          expect(row.text, where).toBe(word);                    // the full label, exactly
          expect(row.title, where).toBe(word);
          expect(row.svgTitle, where).toContain(word);
          expect(row.aria, where).toContain(word);
          expect(row.insideText, where).toBe("");               // nothing inside the ring
          expect(row.fontPx, where).toBeGreaterThanOrEqual(11);
          if (!word.includes(" ") && row.fits) expect(row.lines, where).toBe(1);   // a single word that MEASURES as fitting the card content is one line
          expect(row.left, where).toBeGreaterThanOrEqual(-0.5);   // inside the card, both sides
          expect(row.right, where).toBeGreaterThanOrEqual(-0.5);
          matrix.push({ width: w, size: i % 2 ? "md" : "sm", label: word, measuredCardWidth: row.w, caption: row.text, lines: row.lines, leftInside: row.left, rightInside: row.right });
          checked++;
        });
      }
      if (process.env.MATRIX_OUT) writeFileSync(process.env.MATRIX_OUT, JSON.stringify(matrix, null, 1));
      expect(checked).toBe(WORDS.length * 2 * WIDTHS.length);
      ws.close();
    } finally {
      chrome.kill();
      await new Promise((r) => setTimeout(r, 1500));
      try { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch { /* temp dir only */ }
    }
  }, 60000);
});
