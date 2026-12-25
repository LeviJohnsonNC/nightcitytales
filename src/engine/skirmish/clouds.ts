/** What hangs in the air: smoke, which is hard to shoot through, and gas, which nobody can see
 * in. Neither stops anybody, or anything. */
import { centreOf, tileKey, type Tile } from "../grid";
import type { CloudKind } from "./rules";
import type { Cloud, Skirmish } from "./types";

const known = new WeakMap<readonly Cloud[], Record<CloudKind, Set<string>>>();
/** The squares there is any of it over. */
export function cloudsIn({ clouds }: Pick<Skirmish, "clouds">, kind: CloudKind): Set<string> {
  let sets = known.get(clouds);
  if (!sets) {
    const over = (k: CloudKind) =>
      new Set(clouds.filter((c) => c.kind === k).flatMap((c) => c.tiles.map(tileKey)));
    known.set(clouds, (sets = { smoke: over("smoke"), gas: over("gas") }));
  }
  return sets[kind];
}
/** Whether there is smoke anywhere between two people, or round either of them. */
export function smoked(state: Pick<Skirmish, "clouds">, a: Tile, b: Tile): boolean {
  if (!state.clouds.length) return false;
  const smoke = cloudsIn(state, "smoke");
  if (!smoke.size) return false;
  if (smoke.has(tileKey(a)) || smoke.has(tileKey(b))) return true;
  const [from, to] = [centreOf(a), centreOf(b)];
  const { x, y } = centreOf({ col: 0, row: 0 });
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * 2);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const col = Math.floor((from.x + (to.x - from.x) * t) / (x * 2));
    const row = Math.floor((from.y + (to.y - from.y) * t) / (y * 2));
    if (smoke.has(tileKey({ col, row }))) return true;
  }
  return false;
}
