import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The creator grows with the window by scaling its root size, which only
 * reaches type set in rem. A fixed `text-[10px]` stays tiny on a large monitor,
 * so none may come back. Components shared with the game keep their own size
 * there by reading `--type-floor` instead (set on `.chair-sheet` in creator/chair.css).
 */
describe("the creator's smallest type", () => {
  const dir = join(process.cwd(), "src/features/chargen");
  const files = readdirSync(dir).filter((name) => name.endsWith(".tsx"));

  it("is never a fixed pixel size", () => {
    const fixed = files.flatMap((name) =>
      (readFileSync(join(dir, name), "utf8").match(/text-\[[\d.]+px\]/g) ?? []).map(
        (found) => `${name}: ${found}`,
      ),
    );
    expect(files.length).toBeGreaterThan(5);
    expect(fixed).toEqual([]);
  });
});
