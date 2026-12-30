/** What is under the Items button: what the player carries that is not a gun, and what they have
 * fitted that is only good for a shot or two. `skirmish.json`'s `items` has the numbers. */
import { tileKey, tilesFor, type Tile } from "../grid";
import { blast } from "./grenades";
import { groundOf, lobs, sees } from "./ground";
import { foeAt, landsOn, LOCKED } from "./kit";
import { metresOf, shotOdds } from "./odds";
import { panelAt, panelRefusal } from "./panels";
import { singe } from "./room";
import {
  bladeOf,
  GRENADES,
  itemOf,
  ITEMS,
  SKIRMISH,
  type BladeId,
  type GunId,
  type ItemId,
} from "./rules";
import { away, type Turn } from "./turn";
import type { Fighter, Odds, Skirmish, SkirmishAction } from "./types";
import { flies, youIn, isMate } from "./who";

type Use = Extract<SkirmishAction, { kind: "item" }>;
/** The ones that are part of them, and can be locked. */
const FITTED: readonly ItemId[] = ["popgun", "dart", "tube", "hand"];
export const isFitted = (id: ItemId) => FITTED.includes(id);

/** Everything there is under the button, in the order it is always listed, used up or not. */
export const itemsIn = ({ items = {} }: Pick<Skirmish, "items">) =>
  ITEMS.flatMap((id) => (items[id] === undefined ? [] : [{ id, n: items[id]! }]));

/** What one of them would put back, before it runs out of anything to put back. */
export function healsFor(state: Pick<Skirmish, "care" | "traits">, id: "hypo" | "bag"): number {
  const { hypo, bag } = SKIRMISH.items;
  const heals = id === "hypo" ? hypo.heals : bag.heals + bag.care * (state.care ?? 0);
  return Math.round(heals * (state.traits?.includes("heals") ? SKIRMISH.traits.heals : 1));
}
/** Whether something they hit people with would hold any of it. */
export const holdsVenom = (id: BladeId) => {
  const { kind } = bladeOf(id);
  return kind === "sword" || kind === "knife" || kind === "claws";
};
/** The player with one of those up instead of whatever is in their hands. */
const pointing = (state: Skirmish, id: "popgun" | "dart"): Fighter => {
  const gun = SKIRMISH.items[id].gun as GunId;
  const aim = state.handy ?? youIn(state).skill;
  return {
    ...youIn(state),
    guns: [gun],
    gun: 0,
    loaded: [1],
    holds: [id === "dart" ? "poison" : "basic"],
    aims: [aim],
    bursts: [aim],
  };
};
export const itemOdds = (
  state: Skirmish,
  id: "popgun" | "dart",
  foe: Fighter,
  luck = 0,
): Odds | null => shotOdds(state, pointing(state, id), foe, { luck });

/** Somewhere open beside the player for somebody to end up, the nearest to where they were. */
function besideYou(state: Skirmish, foe: Fighter): Tile | null {
  const you = youIn(state);
  const { blocked } = groundOf(state.arena, state.cover);
  const taken = new Set(
    Object.values(state.fighters).flatMap((f) =>
      f.down || f.id === foe.id ? [] : [tileKey(f.tile)],
    ),
  );
  return (
    tilesFor(state.arena)
      .filter(
        (t) =>
          Math.max(Math.abs(t.col - you.tile.col), Math.abs(t.row - you.tile.row)) === 1 &&
          !blocked.has(tileKey(t)) &&
          !taken.has(tileKey(t)),
      )
      .sort((a, b) => metresOf(a, foe.tile) - metresOf(b, foe.tile))[0] ?? null
  );
}

export function rabbitTargets(state: Skirmish) {
  return Object.values(state.fighters).filter(
    (f) =>
      !f.down && (f.id === "you" || (f.side === "you" && (f.id === state.mate?.id || isMate(f)))),
  );
}

export function itemRefusal(state: Skirmish, action: Use): string | null {
  const { what: id } = action;
  const left = state.items?.[id];
  if (left === undefined) return "You have nothing like that.";
  if (left < 1) return "You have used it up.";
  if (state.locked && isFitted(id)) return LOCKED;
  const { cost } = itemOf(id);
  if (state.actions < cost) return cost > 1 ? "That takes your whole turn." : "No actions left.";
  const you = youIn(state);
  const ground = groundOf(state.arena, state.cover);
  const foe = foeAt(state, action.targetId);
  switch (id) {
    case "panel":
      return panelRefusal(state, action.at);
    case "rabbit": {
      const target = rabbitTargets(state).find((f) => f.id === (action.targetId ?? "you"));
      if (!target?.pinnedBy) return "Pick yourself or a companion under a gunner’s pin.";
      if (target !== you && !sees(ground, you.tile, target.tile)) return "You need to see them.";
      return null;
    }
    case "hypo":
    case "bag":
      return you.hp < you.hpMax ? null : "You're not hurt.";
    case "poison":
    case "biotoxin":
      if (![...(state.arms ?? []).map((a) => a.blade), ...worn(state)].some(holdsVenom))
        return "You have nothing with an edge to put it on.";
      return state.coat ? "There is some on it already." : null;
    case "flare":
    case "tube": {
      if (!action.at) return "Pick where it lands.";
      const range = id === "flare" ? SKIRMISH.items.flare.range : SKIRMISH.grenade.far;
      if (metresOf(you.tile, action.at) > range) return "Too far.";
      return lobs(ground, you.tile, action.at) ? null : "There's a wall in the way.";
    }
    case "grapple":
      if (!action.at) return "Pick a square.";
      return landsOn(state, action.at, SKIRMISH.items.grapple.metres)
        ? null
        : "The line won't take you there.";
    case "popgun":
    case "dart":
      if (!foe) return "Pick somebody.";
      if (id === "popgun" && state.popped) return "Once a turn is all it does.";
      if (id === "dart" && flies(foe)) return "There's no vein in it.";
      return itemOdds(state, id, foe) ? null : "No line to them from here.";
    case "hand":
      if (!foe) return "Pick somebody.";
      if (flies(foe)) return "It is over your head.";
      if (metresOf(you.tile, foe.tile) > SKIRMISH.items.hand.metres)
        return "The line is not that long.";
      if (metresOf(you.tile, foe.tile) < 3) return "They are right here.";
      if (!sees(ground, you.tile, foe.tile)) return "No line to them from here.";
      return besideYou(state, foe) ? null : "There is nowhere for them to land.";
  }
}
/** Blades that are chrome with a button of its own. */
const worn = (state: Skirmish): BladeId[] => (state.fitted.includes("wolvers") ? ["wolvers"] : []);

export function doItem(turn: Turn, action: Use, luck = 0) {
  const { state, you } = turn;
  const { what: id } = action;
  turn.spend(itemOf(id).cost);
  state.items = { ...state.items, [id]: state.items![id]! - 1 };
  const foe = foeAt(state, action.targetId)!;
  switch (id) {
    case "rabbit": {
      const target = state.fighters[action.targetId ?? "you"]!;
      target.pinnedBy = null;
      return turn.say({ type: "freed", id: target.id, rabbit: true });
    }
    case "panel": {
      const at = action.at!;
      const panel = panelAt(state, at);
      state.arena = { ...state.arena, cover: [...(state.arena.cover ?? []), panel] };
      return turn.say({ type: "braced", id: you.id, at, coverId: panel.id });
    }
    case "hypo":
    case "bag": {
      const healed = Math.min(healsFor(state, id), you.hpMax - you.hp);
      you.hp += healed;
      return turn.say({ type: "patch", id: you.id, healed, hp: you.hp, with: id });
    }
    case "poison":
    case "biotoxin":
      state.coat = { round: id, left: SKIRMISH.items[id].hits };
      return turn.say({ type: "coat", id: you.id, round: id });
    case "flare": {
      const { rounds } = SKIRMISH.items.flare;
      const at = action.at!;
      state.flares = [...(state.flares ?? []), { tile: at, left: rounds }];
      return turn.say({ type: "flare", id: you.id, from: you.tile, at });
    }
    case "tube":
      return blast(
        turn,
        action.at!,
        "arm",
        GRENADES.find((g) => g === SKIRMISH.items.tube.grenade)!,
      );
    case "grapple": {
      const [from, to] = [you.tile, action.at!];
      you.tile = to;
      state.moved = true;
      if (you.pinnedBy) turn.free(you.pinnedBy);
      turn.say({ type: "zip", id: you.id, from, to });
      return singe(turn, you, [to]);
    }
    case "popgun":
    case "dart": {
      if (id === "popgun") state.popped = true;
      const { guns, gun, loaded, holds, aims, bursts } = you;
      Object.assign(you, pointing(state, id));
      turn.fire(you, foe, { ...(luck && { luck }), fitted: true });
      return void Object.assign(you, { guns, gun, loaded, holds, aims, bursts });
    }
    case "hand": {
      const [from, to] = [foe.tile, besideYou(state, foe)!];
      foe.tile = to;
      foe.hunkered = false;
      foe.pinnedBy = null;
      const [col, row] = away(foe.tile, you.tile);
      if (foe.facing) foe.facing = { col, row };
      turn.say({ type: "reel", id: you.id, targetId: foe.id, from, to });
      turn.stagger(foe, you.tile, false);
      return singe(turn, foe, [to]);
    }
  }
}
