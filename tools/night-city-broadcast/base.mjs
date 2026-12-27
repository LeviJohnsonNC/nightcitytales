// Local comparison server. Feed the eight pre-existing presentation modules
// straight from the verified base to the same Vite transforms and fixtures.
// No checkout, index changes or temporary source files.
import { execFileSync } from "node:child_process";
import { relative } from "node:path";
import { createServer } from "vite";

const base = "bfc761da7f3c027c9b8a586f9db05f9d76a8bda3";
const modules = new Map(
  [
    "home/HomeView.tsx",
    "home/stage/painter.ts",
    "home/stage/shaders.ts",
    "home/stage/stage.ts",
    "life/AtHome.tsx",
    "life/ScreamsheetSheet.tsx",
    "play/courtyard/composedEnvironment.ts",
    "play/courtyard/openMasses.ts",
  ].map((file) => {
    const path = "src/features/" + file;
    return [path, execFileSync("git", ["show", base + ":" + path], { encoding: "utf8" })];
  }),
);
const app = await createServer({
  server: { host: "127.0.0.1", port: Number(process.env.PW_PORT ?? "5815"), strictPort: true },
  plugins: [
    {
      name: "broadcast-before",
      enforce: "pre",
      load(id) {
        const file = relative(process.cwd(), id.split("?")[0]);
        if (modules.has(file)) console.log("Before", file);
        return modules.get(file);
      },
    },
  ],
});
await app.listen();
app.printUrls();
