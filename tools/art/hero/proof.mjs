import { fileURLToPath } from "node:url";
import { writeFile, readFile } from "node:fs/promises";

const root = fileURLToPath(new URL(".", import.meta.url));
const output = process.argv[2];
if (!output || !output.endsWith(".html")) throw Error("Provide an output path ending in .html");
const built = await Bun.build({
  entrypoints: [root + "study.ts"],
  format: "iife",
  target: "browser",
  minify: true,
});
if (!built.success) throw built.logs[0];
const js = await built.outputs[0].text();
const art = await Promise.all(
  ["head", "outfit", "crown", "hide", "hands", "hardware"].map(
    async (file) =>
      "data:image/webp;base64," + (await readFile(root + file + ".webp")).toString("base64"),
  ),
);
const page = await readFile(root + "viewer.html", "utf8");
await writeFile(
  output,
  page.replace("<!-- study -->", () => `<script>window.art=${JSON.stringify(art)};${js}</script>`),
);
