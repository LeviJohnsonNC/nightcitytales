import { strict as assert } from "node:assert";
import { regression, cases } from "./cases";
import { boards, buildMenu, menus, roomOf } from "./menu";
export function ceiling() {
  const initial = structuredClone(boards);
  assert.equal(regression.length, 20);
  assert.equal(new Set(cases.map((c) => c.id)).size, cases.length);
  for (const room of ["office", "garage", "life"] as const) {
    const candidates = menus[room];
    assert.equal(new Set(candidates.map((c) => c.id)).size, candidates.length);
    assert.deepEqual(buildMenu(room), candidates);
    for (const c of candidates) {
      if (c.access === "fact" || c.access === "blocked") continue;
      assert.ok(c.route && Number.isFinite(c.cost));
      assert.equal(c.access === "now", !c.reason);
    }
  }
  const table = cases.map(({ id, accepted, note }) => {
    const menu = menus[roomOf(id)];
    const [first, edit] = accepted.map((set) =>
      set
        .map((key) => {
          const effect = menu.find((c) => c.id === key);
          assert.ok(effect && effect.access !== "blocked", id + " missing " + key);
          return effect;
        })
        .sort((a, b) => (a.cost ?? 0) - (b.cost ?? 0)),
    );
    return { id, best: first?.[0] ?? null, edit: edit?.[0] ?? null, note };
  });
  assert.deepEqual(boards, initial);
  return table;
}
if (import.meta.main) console.log(JSON.stringify(ceiling(), null, 2));
