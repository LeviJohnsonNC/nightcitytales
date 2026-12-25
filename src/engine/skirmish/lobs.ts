/** Their grenades. One lands beside whoever it is for and lies there for the whole of the
 * player's turn, so it is never a surprise: it asks them to be somewhere else, or to send it
 * back. */
import { pathTo, tileKey, tilesFor, type Tile } from "../grid";
import { areaOf, stops } from "./dangers";
import { blast, blastArea } from "./grenades";
import { groundOf, lobs } from "./ground";
import { metresOf } from "./odds";
import { grenadeOf, SKIRMISH, specOf } from "./rules";
import type { Shot } from "./spots";
import type { Turn } from "./turn";
import type { Fighter, Lob, Plan, Skirmish } from "./types";
import { reachOf, rivals, standing, youIn } from "./who";

const T = SKIRMISH.grenade.theirs;

/** The first few of them who have one keep it. */
export function belts(people: Fighter[]) {
  let left: number = T.most;
  const seen = new Map<string, number>();
  for (const f of people) {
    if (f.side !== "them" || f.role === "you" || f.role === "bystander") continue;
    const { throws } = specOf(f.role);
    if (!throws || left-- < 1) continue;
    const nth = seen.get(f.role) ?? 0;
    seen.set(f.role, nth + 1);
    f.belt = typeof throws === "string" ? throws : throws[nth % throws.length]!;
  }
}
export const lobArea = (state: Pick<Skirmish, "arena">, lob: Pick<Lob, "at" | "kind">) =>
  areaOf(state.arena, [{ id: "", tile: lob.at }], grenadeOf(lob.kind).radius);

/** Somebody with one, and nothing better to do about whoever has dug themselves in. */
export function lobAt(
  state: Skirmish,
  who: Fighter,
  target: Fighter,
  best: Shot | null,
): Plan | null {
  const kind = who.belt;
  if (!kind || who.turned || who.pinnedBy || state.round < T.from || state.lobs?.length)
    return null;
  const { radius, damage } = grenadeOf(kind);
  const crowd = rivals(state, who).filter((f) => metresOf(f.tile, target.tile) <= radius).length;
  if ((best?.odds.tenths ?? 0) > T.poor && crowd < 2) return null;
  const ground = groundOf(state.arena, state.cover);
  const taken = new Set(
    Object.values(state.fighters).flatMap((f) => (f.down ? [] : [tileKey(f.tile)])),
  );
  const beside = tilesFor(state.arena).filter(
    (t) =>
      metresOf(t, target.tile) <= T.reach &&
      !ground.blocked.has(tileKey(t)) &&
      !taken.has(tileKey(t)) &&
      lobs(ground, t, target.tile) &&
      blastArea(state, t, radius, false).people.every(
        (id) => id === who.id || state.fighters[id]!.side !== who.side,
      ),
  );
  if (!beside.length) return null;
  const near = reachOf(state, who, 1);
  // From here, or from as few steps off as it takes.
  const from = [{ tile: who.tile, cost: 0 }, ...stops(state, who, near)].sort(
    (a, b) => a.cost - b.cost,
  );
  let at: Tile | undefined;
  const spot = from.find(({ tile }) => {
    const metres = metresOf(tile, target.tile);
    if (metres > T.metres || metres <= radius + 3) return false;
    at = beside
      .filter((t) => metresOf(t, tile) > radius && lobs(ground, tile, t))
      .sort((a, b) => metresOf(a, tile) - metresOf(b, tile))[0];
    return !!at;
  });
  if (!spot || !at) return null;
  return {
    id: who.id,
    targetId: target.id,
    kind: "lob",
    path: pathTo(near, spot.tile) ?? [who.tile],
    odds: null,
    damage: damage ?? null,
    area: [...lobArea(state, { at, kind }).values()],
    lob: { kind, at },
  };
}
export function lobbed(turn: Turn, who: Fighter, { kind, at }: Pick<Lob, "kind" | "at">) {
  const { state } = turn;
  const id = `${who.id}_${state.round}`;
  delete who.belt;
  state.lobs = [...(state.lobs ?? []), { id, kind, at, by: who.id }];
  turn.say({ type: "lob", id: who.id, lob: id, kind, from: who.tile, at });
}
/** All of them, as their side's turn begins. */
export function goOffLobs(turn: Turn) {
  const { state } = turn;
  for (const lob of state.lobs ?? []) {
    if (state.outcome) return;
    state.lobs = state.lobs!.filter((l) => l !== lob);
    blast(turn, lob.at, "floor", lob.kind, state.fighters[lob.by]!);
  }
}

/** Where one would go back to: whoever threw it, or the nearest of them still up. */
export function backTo(state: Skirmish, id: string): { lob: Lob; at: Tile } | null {
  const lob = state.lobs?.find((l) => l.id === id);
  if (!lob) return null;
  const by = state.fighters[lob.by]!;
  if (!by.down) return { lob, at: by.tile };
  const { tile } = youIn(state);
  const near = standing(state, "them").sort(
    (a, b) => metresOf(a.tile, tile) - metresOf(b.tile, tile),
  )[0];
  return near ? { lob, at: near.tile } : null;
}
export function returnRefusal(state: Skirmish, id: string): string | null {
  const back = backTo(state, id);
  if (!back) return "There is nothing to send back.";
  const { tile } = youIn(state);
  if (metresOf(tile, back.lob.at) > T.reach) return "Get beside it first.";
  if (metresOf(tile, back.at) > SKIRMISH.grenade.far) return "They are too far away.";
  return lobs(groundOf(state.arena, state.cover), tile, back.at)
    ? null
    : "There's a wall in the way.";
}
export function sendBack(turn: Turn, id: string) {
  const { state, you } = turn;
  const { lob, at } = backTo(state, id)!;
  state.lobs = state.lobs!.filter((l) => l !== lob);
  turn.say({ type: "return", id: you.id, lob: id, from: lob.at, at });
  blast(turn, at, "floor", lob.kind, you);
}
