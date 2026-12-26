/** Slipping out of sight, and being looked for. `skirmish.json`'s `hide` says how near somebody
 * has to be to notice the player, and what they get out of not having been noticed.
 *
 * Nobody looking for them is told where they are: they go by where they last saw them, and by
 * what they cannot see from where they are standing. */
import { pathTo, tileKey, tilesFor, type Tile } from "../grid";
import { cloudsIn, smoked } from "./clouds";
import { stops } from "./dangers";
import { dimIn, flared } from "./dim";
import { groundOf, lobs, sees, shieldFrom, shieldsAt } from "./ground";
import { lungeTo } from "./kit";
import { metresOf } from "./odds";
import { SKIRMISH } from "./rules";
import type { Fighter, Plan, Skirmish } from "./types";
import { flies, reachOf, standing, walkTo, youIn } from "./who";

const H = SKIRMISH.hide;

/** Whether one of them would notice the player on a square. */
export function notices(state: Skirmish, foe: Fighter, tile: Tile = youIn(state).tile): boolean {
  if (foe.down || foe.staggered || foe.turned || foe.dazed === "blind") return false;
  const ground = groundOf(state.arena, state.cover);
  const metres = metresOf(foe.tile, tile);
  if (metres <= H.beside && lobs(ground, foe.tile, tile)) return true;
  if (!sees(ground, foe.tile, tile)) return false;
  // Nobody sees out of gas, or into it.
  const gas = state.clouds.length ? cloudsIn(state, "gas") : null;
  if (gas?.has(tileKey(tile)) || gas?.has(tileKey(foe.tile))) return false;
  let { level } = shieldFrom(ground, tile, foe.tile);
  // What is in the air sees over what is on the floor.
  if (flies(foe)) level = level === "full" ? "half" : "none";
  if (smoked(state, foe.tile, tile)) level = "full";
  if (youIn(state).burning) level = "none";
  const eyes = H.eyes[level];
  const lit = flared(state, tile);
  const quiet = (state.quiet ?? 0) + Number(!lit && dimIn(state.arena));
  return metres <= eyes[lit ? 0 : Math.min(quiet, eyes.length - 1)]!;
}
/** Whoever would notice them there, the nearest first. */
export const noticing = (state: Skirmish, tile: Tile = youIn(state).tile): Fighter | null =>
  standing(state, "them")
    .filter((f) => notices(state, f, tile))
    .sort((a, b) => metresOf(a.tile, tile) - metresOf(b.tile, tile))[0] ?? null;

export function hideRefusal(state: Skirmish): string | null {
  const you = youIn(state);
  if (state.hidden) return "They have lost you already.";
  if (you.burning) return "You are on fire.";
  if (you.pinnedBy) return "They have you pinned.";
  const by = noticing(state);
  if (!by) return null;
  return sees(groundOf(state.arena, state.cover), by.tile, you.tile)
    ? "Somebody can still see you here."
    : "Somebody is right on top of you.";
}
/** Whether somebody could be put down from hiding, without a sound. */
export const quietly = (state: Skirmish, foe: Fighter): boolean =>
  !!state.hidden &&
  !foe.down &&
  foe.side === "them" &&
  !flies(foe) &&
  !foe.boss &&
  foe.hp <= H.quietly &&
  !!lungeTo(state, foe, SKIRMISH.strike.squares);

/** How things would stand with the player on another square, by the way they would walk there. */
export function movedTo(state: Skirmish, tile: Tile): Skirmish {
  const you = youIn(state);
  const next: Skirmish = {
    ...state,
    fighters: { ...state.fighters, you: { ...you, tile, hunkered: false, pinnedBy: null } },
  };
  if (!state.hidden) return next;
  const way = pathTo(reachOf(state, you, state.actions), tile) ?? [tile];
  if (way.slice(1).some((t) => noticing(state, t))) next.hidden = null;
  return next;
}

/** Where somebody goes to look: where they last saw them, and then whatever is near there that
 * none of them can see from where they are. */
export function searchFor(state: Skirmish, who: Fighter): Plan {
  const { at } = state.hidden!;
  const ground = groundOf(state.arena, state.cover);
  const all = standing(state, "them").filter((f) => f.dazed !== "blind");
  const looked = (t: Tile) =>
    all.some(
      (f) =>
        metresOf(f.tile, t) <= H.beside ||
        (sees(ground, f.tile, t) && shieldFrom(ground, t, f.tile).level !== "full"),
    );
  const walk = walkTo(state, who.tile, flies(who));
  const goal = looked(at)
    ? tilesFor(state.arena)
        .filter(
          (t) =>
            metresOf(t, at) <= H.goals &&
            walk.has(tileKey(t)) &&
            shieldsAt(ground, t).length > 0 &&
            !looked(t),
        )
        .map((t) => ({ t, far: metresOf(t, at) + walk.get(tileKey(t))!.cost * 0.6 }))
        .sort((a, b) => a.far - b.far)[0]?.t
    : at;
  // Nobody runs round a corner with somebody on the other side of it.
  const far = reachOf(state, who, 1);
  let path = [who.tile];
  if (goal && !who.pinnedBy) {
    const left = walkTo(state, goal, flies(who));
    const to = stops(state, who, far)
      .map((r) => ({ ...r, togo: left.get(tileKey(r.tile))?.cost ?? 99 }))
      .sort((a, b) => a.togo - b.togo || a.cost - b.cost)[0];
    path = (to && pathTo(far, to.tile)) ?? path;
  }
  const found = path.findIndex((tile) => notices(state, { ...who, tile }));
  return {
    id: who.id,
    targetId: who.id,
    kind: "search",
    path: found < 0 ? path : path.slice(0, found + 1),
    odds: null,
    damage: null,
    ...(found >= 0 && { finds: true as const }),
  };
}
