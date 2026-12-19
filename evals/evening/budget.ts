// Count an attempt before dispatch, including failures. A private directory
// shared by the baseline, the candidate and disposable browser sessions.
import { writeFileSync, mkdirSync } from "node:fs";
export function charge(label: string, limit = 240) {
  const root = process.env["E"];
  if (!root) throw new Error("Set E to a private run directory.");
  const dir = root + "/calls";
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  for (let n = 1; n <= limit; n++) {
    try {
      writeFileSync(dir + "/" + n, JSON.stringify({ label, at: new Date().toISOString() }), {
        flag: "wx",
        mode: 0o600,
      });
      return;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    }
  }
  throw new Error("Evening evaluation budget exhausted.");
}
