// @vitest-environment node
// The plugin bundles only its own code. Hermes gives plugins react, react/jsx-runtime and its SDK and nothing else
// (no react-dom, so no portals): build.mjs refuses a bundle that pulls in anything from outside src/. This test runs
// the same bundling in memory, with the externals read from build.mjs itself, so a stray import fails here, in the
// test run, and not only at `npm run build`.
//   src/core/info/ItemPeek.tsx imports createPortal from "react-dom" → inputs include node_modules/react-dom/… → fails
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { describe, expect, it } from "vitest";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("the plugin bundle", () => {
  it("holds nothing from outside src/ besides the externals Hermes provides", async () => {
    const sources = import.meta.glob("../build.mjs", { query: "?raw", import: "default", eager: true });
    const script = Object.values(sources as Record<string, string>)[0];
    const external = JSON.parse(/external: (\[[^\]]*\])/.exec(script)![1]) as string[];
    expect(external).toEqual(["react", "react/jsx-runtime", "@hermes/plugin-sdk"]);
    const result = await build({
      absWorkingDir: web,
      entryPoints: ["src/plugin.tsx"],
      bundle: true,
      format: "esm",
      jsx: "automatic",
      target: "es2022",
      external,
      loader: { ".css": "text" },
      metafile: true,
      write: false,
      logLevel: "silent",
    });
    const outside = Object.keys(result.metafile.inputs).filter((path) => !path.startsWith("src/"));
    expect(outside).toEqual([]);
  }, 30_000);
});
