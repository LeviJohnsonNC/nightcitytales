import { fileURLToPath } from "node:url";
import { writeFile, readFile } from "node:fs/promises";
const root = fileURLToPath(new URL(".", import.meta.url));
const built = await Bun.build({
  entrypoints: [root + "study.ts"],
  format: "iife",
  target: "browser",
  minify: true,
});
if (!built.success) throw built.logs[0];
const js = await built.outputs[0].text();
const art = await Promise.all(
  ["head", "outfit", "crown", "hide"].map(
    async (file) =>
      "data:image/webp;base64," + (await readFile(root + file + ".webp")).toString("base64"),
  ),
);
await writeFile(
  process.argv[2],
  `<!doctype html><html><head><meta charset="utf-8"><title>Study</title><style>*{margin:0}body{background:radial-gradient(ellipse at 86% 74%,#123449,transparent 57%),radial-gradient(ellipse at 8% 34%,#552326,#100e16 70%);overflow:hidden}canvas{display:block;width:100vw;height:100vh;touch-action:none}</style></head><body><canvas></canvas><script>window.art=${JSON.stringify(art)};${js}</script></body></html>`,
);
