/** Who is still up, who is against whom, and how far any of them can get. */
import type { ReachField, Tile } from "../grid";
import { groundOf } from "./ground";
import { reach } from "./reach";
import { firesIn } from "./dangers";
import {
  bladeOf,
  gunOf,
  mannerOf,
  roleCostOf,
  roleMoveOf,
  SKIRMISH,
  specOf,
  type CharacterId,
} from "./rules";
import type { Fighter, Skirmish } from "./types";

export const youIn = (state: Pick<Skirmish, "fighters">): Fighter => state.fighters["you"]!;
/** How much of it the next one is worth: the last of a fight may be less than the rest. */
export const partNow = (state: Pick<Skirmish, "who" | "rank" | "special">): number => {
  const move = roleMoveOf(state.who, state.rank);
  return "part" in move && state.special <= 1 ? move.part : 1;
};
/** The actions it takes them this time. */
export const costNow = (
  state: Pick<Skirmish, "who" | "rank" | "special" | "round" | "paid">,
): number => {
  // Nobody can be on the phone to two banks at once.
  const slower = partNow(state) < 1 || state.paid === state.round;
  if (slower && state.who === "tech") return 2;
  return slower && state.who === "exec" ? 1 : roleCostOf(state.who, state.rank);
};
/** Off the aim of a turret that was thrown together. */
const THROWN = 4;
/** What only their Role can do, as somebody of their Rank has it, the next time they do it. */
export function ownMove<W extends CharacterId>(state: Skirmish, who: W) {
  const move = roleMoveOf(who, state.rank);
  const part = partNow(state);
  if (state.who !== who || part === 1) return move;
  const some = (n: number) => Math.round(n * part);
  return {
    ...move,
    ...("damage" in move && { damage: move.damage.map(some) }),
    ...("turret" in move && {
      turret: { ...move.turret, hp: some(move.turret.hp), skill: move.turret.skill - THROWN },
    }),
  };
}
export const standing = (state: Skirmish, side: Fighter["side"]) =>
  state.order.map((id) => state.fighters[id]!).filter((f) => f.side === side && !f.down);
/** Whether more of them are still on the way. */
export const moreComing = ({ waves }: Pick<Skirmish, "waves">) => !!waves?.length;
/** What they are, for anything that is true of all of their kind. */
export const kindOfFoe = (f: Fighter) =>
  f.role === "you" || f.role === "bystander" ? null : specOf(f.role);
/** How they go about it. */
export const mannerIn = (f: Fighter) =>
  f.role === "you" || f.role === "bystander" ? null : mannerOf(f.role);
/** Up in the air, over everything but the walls and the tallest of what is standing about. */
export const flies = (f: Fighter) => !!kindOfFoe(f)?.machine;

/** The shield on the player's other arm: how much of it is left, and whether it is out of the
 * way because what they are holding takes both of them. Null when there never was one. */
export function wardOf(state: Skirmish): { left: number; away: boolean } | null {
  if (state.ward === undefined) return null;
  const you = youIn(state);
  const gun = you.guns[you.gun];
  const away =
    !state.traits?.includes("arms") &&
    (gun
      ? SKIRMISH.kit.ward.bothHands.includes(gunOf(gun).kind)
      : !!you.blade && !!bladeOf(you.blade).bothHands);
  return { left: state.ward, away };
}
export const wardUp = (state: Skirmish) => {
  const ward = wardOf(state);
  return !!ward && ward.left > 0 && !ward.away;
};

/** Every square somebody can get to for so many actions, and the way there. Nobody but the
 * player runs through a fire, and it costs them more to. */
export function reachOf(state: Skirmish, who: Fighter, actions: number): ReachField {
  const over = flies(who);
  const taken = state.order
    .map((id) => state.fighters[id]!)
    .filter((f) => f.id !== who.id && !f.down)
    .map((f) => f.tile);
  const { fires } = state;
  const braves = who.id === "you";
  return reach(
    groundOf(state.arena, state.cover),
    who.tile,
    who.move * actions,
    over || braves || !fires.length ? taken : [...taken, ...fires.map((f) => f.tile)],
    over,
    braves && fires.length
      ? { tiles: firesIn(state), cost: SKIRMISH.dangers.fire.slow }
      : undefined,
  );
}
/** How far everywhere is from somebody, people aside. */
export const walkTo = (state: Skirmish, tile: Tile, over = false): ReachField =>
  reach(groundOf(state.arena, state.cover), tile, 99, [], over);

/** Whoever somebody would shoot at. Not their own side, unless somebody else has their
 * hands. */
export const rivals = (state: Skirmish, who: Fighter) =>
  who.turned
    ? standing(state, who.side).filter((f) => f.id !== who.id)
    : // Nobody goes for somebody they have lost sight of.
      standing(state, who.side === "you" ? "them" : "you").filter(
        (f) => f.role !== "you" || !state.hidden,
      );
/** They came for the player, or for whoever the player is looking after. Anybody else is in
 * the way, and whoever is giving them trouble is more in the way than most. */
export const rank = (f: Fighter) =>
  f.wanted
    ? -1
    : f.role === "you"
      ? 0
      : f.role === "minded" || isMate(f)
        ? 0.5
        : f.role === "turret"
          ? 2
          : 1;
const MATES = new Set<string>(["trigger", "bruiser", "sawbones", "wirehead"]);
export const isMate = (f: Fighter) => MATES.has(f.role);
/** Whoever they go after when there is nobody to shoot. */
export const prey = (state: Skirmish, who: Fighter, closest: Fighter) => {
  if (who.side !== "them" || who.turned) return closest;
  return standing(state, "you").find((f) => f.wanted) ?? (state.hidden ? closest : youIn(state));
};
