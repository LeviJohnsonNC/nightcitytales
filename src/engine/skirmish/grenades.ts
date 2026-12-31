/** Things that are thrown. `skirmish.json`'s `grenades` says what each kind does; this does it,
 * to whoever is there, the player and their own side included. */
import { byCard, holds } from "./cards";
import { coverMaxHp } from "../cover";
import { centreOf, tileKey, type Tile } from "../grid";
import { cloudsIn } from "./clouds";
import { areaOf, burnable, metal } from "./dangers";
import { groundOf, lobs } from "./ground";
import { metresOf, soak } from "./odds";
import { blaze } from "./room";
import { GRENADES, grenadeOf, SKIRMISH, type GrenadeId, type TraitId } from "./rules";
import { isFitted, itemsIn } from "./items";
import { gunIn, type Turn } from "./turn";
import { ownMove } from "./who";
import type { Bag, Fighter, Skirmish, SkirmishEvent } from "./types";

const G = SKIRMISH.grenade;

/** The kinds in a bag, in the order they are always listed, and how many of each. */
export const bagged = (bag: Bag) =>
  GRENADES.flatMap((id) => ((bag[id] ?? 0) > 0 ? [{ id, n: bag[id]! }] : []));
export const inBag = (bag: Bag) => bagged(bag).reduce((n, g) => n + g.n, 0);
/** How far one of them goes from here, and how much of a turn it takes: out of a hand, out of a
 * launcher, or straight out of a tube. */
export const rangeOf = (state: Pick<Skirmish, "launcher">, id: GrenadeId) =>
  grenadeOf(id).range ?? (state.launcher ? G.far : G.range);
/** One that holds more than one puts the first of them out for nothing, once a turn. */
export const costOfThrow = (
  state: Pick<Skirmish, "launcher" | "quick" | "cards" | "threw">,
  id: GrenadeId,
) => grenadeOf(id).actions ?? (easily(state) || (state.launcher?.twice && !state.quick) ? 0 : 1);
/** The first one of a fight, for somebody who has got good at them. */
export const easily = (state: Pick<Skirmish, "cards" | "threw">) =>
  holds(state, "easy_throw") && !state.threw;
/** Which of them a throw is of: the one asked for, or the first there is. */
export const thrown = (state: Pick<Skirmish, "grenades">, what?: GrenadeId): GrenadeId | null =>
  what ?? bagged(state.grenades)[0]?.id ?? null;

/** Everybody and everything something going off there would catch. */
export function blastArea(
  state: Skirmish,
  at: Tile,
  radius: number = grenadeOf("frag").radius,
  breaks = true,
) {
  const ground = groundOf(state.arena, state.cover);
  const middle = centreOf(at);
  return {
    people: state.order.filter((id) => {
      const f = state.fighters[id]!;
      return !f.down && metresOf(f.tile, at) <= radius && lobs(ground, at, f.tile);
    }),
    cover: (breaks ? (state.arena.cover ?? []) : []).filter((piece) => {
      const { rect, id } = piece;
      const dx = Math.max(rect.x - middle.x, 0, middle.x - rect.x - rect.width);
      const dy = Math.max(rect.y - middle.y, 0, middle.y - rect.y - rect.height);
      return Math.hypot(dx, dy) < radius - 0.6 && (state.cover[id] ?? 0) < coverMaxHp(piece);
    }),
  };
}
/** Whoever has been told to stand clear of what the player throws, and does. */
const clearOf = (state: Skirmish, id: string) =>
  holds(state, "stand_clear") && state.fighters[id]!.side === "you";
/** Everybody one of them would do anything to. */
export const caughtBy = (state: Skirmish, at: Tile, id: GrenadeId) => {
  const kind = grenadeOf(id);
  return blastArea(state, at, kind.radius, !!kind.breaks).people.filter(
    (who) => !clearOf(state, who) && (kind.chrome || kind.breaks || burnable(state.fighters[who]!)),
  );
};

/** Something goes off there. `who`: whoever's doing it was. */
export function blast(
  turn: Turn,
  at: Tile,
  by: Extract<SkirmishEvent, { type: "blast" }>["by"],
  id: GrenadeId,
  who: Fighter = turn.you,
) {
  const { state } = turn;
  const kind = grenadeOf(id);
  const { damage, radius } = by === "launcher" ? ownMove(state, "fixer") : kind;
  const caught = blastArea(state, at, radius, !!kind.breaks);
  const mine = who.id === "you" && (by === "hand" || by === "tube");
  const clear = mine ? caught.people.filter((id) => clearOf(state, id)) : [];
  const people = caught.people.filter((id) => !clear.includes(id)).map((id) => state.fighters[id]!);
  const near = (f: Fighter) => metresOf(f.tile, at) <= G.near;
  const slept: string[] = [];
  /** What it does to somebody, before anybody falls over. */
  const does = (f: Fighter): number => {
    // Nobody walks away from wearing one.
    if (by === "tank" && tileKey(f.tile) === tileKey(at)) return f.hp;
    if (kind.straight && spared(state, f, "lungs")) return 0;
    if (kind.sleeps && burnable(f) && f.id !== "you" && f.hp <= f.hpMax * kind.sleeps) {
      slept.push(f.id);
      return f.hp;
    }
    if (kind.chrome) return metal(f) ? soak(turn.between(kind.chrome), f.armor) : 0;
    if (!damage || (kind.straight && !burnable(f))) return 0;
    const rolled = turn.between(damage);
    if (kind.straight) return rolled;
    return soak(Math.max(1, Math.round(rolled * (near(f) ? 1 : G.edge))), f.armor);
  };
  const hurt = people.flatMap((f) => {
    const done = does(f);
    if (!done) return [];
    turn.hurt(f, done, who);
    return [{ id: f.id, damage: done, hp: f.hp }];
  });
  const cover = caught.cover.flatMap((c) => turn.breakCover(c.id, G.cover, who) ?? []);
  turn.say({
    type: "blast",
    id: who.id,
    from: who.tile,
    at,
    hurt,
    cover,
    by,
    kind: id,
    ...(slept.length && { slept }),
  });
  if (clear.length) byCard(turn, "stand_clear");
  const gently = !kind.kills && (kind.straight || kind.chrome || kind.sleeps);
  // Theirs, going off in their own time, is nobody's to be quick about.
  const reaction = by === "floor" && who.side === "them";
  for (const { id, damage: done } of hurt) {
    const f = state.fighters[id]!;
    const spares = slept.includes(id);
    turn.settleDown(f, who, { reaction, spares, ...(gently && { whole: true }) });
    if (spares) f.dozing = true;
    else if (f.side === "them" && !kind.straight && done >= f.hpMax * SKIRMISH.stagger.share)
      turn.stagger(f, at, tileKey(f.tile) !== tileKey(at));
  }
  for (const f of people) {
    if (f.down || f.side === "nobody") continue;
    if (kind.blinds && burnable(f)) {
      if (near(f) && f.id !== "you") turn.stagger(f, at, false);
      // What gets past somebody's eyes may still get them by the ears.
      const [eyes, ears] = [!spared(state, f, "flash"), !spared(state, f, "ears")];
      if (eyes || (kind.deafens && ears)) turn.trouble(f, eyes ? "blind" : "deaf");
      else turn.say({ type: "immune", id: f.id, to: "flash" });
    }
    if (f.id === "you" && (kind.sleeps || kind.straight) && spared(state, f, "lungs"))
      turn.say({ type: "immune", id: f.id, to: "gas" });
    else if (kind.sleeps && burnable(f)) {
      turn.stagger(f, at, false);
      if (f.id === "you") state.actions = 0;
    }
    if (kind.chrome) {
      if (f.id === "you") {
        if (spared(state, f, "shielded")) turn.say({ type: "immune", id: f.id, to: "emp" });
        else state.locked ||= wired(state);
      } else if (metal(f)) turn.stagger(f, at, false);
      else if (gunIn(f)) turn.trouble(f, "jammed");
    }
  }
  const area = () => [...areaOf(state.arena, [{ id: "", tile: at }], radius).values()];
  if (kind.burns) blaze(turn, area(), at, who);
  if (kind.cloud) {
    const tiles = area().filter((t) => turn.floor(t));
    state.clouds = [...state.clouds, { kind: kind.cloud, tiles, left: kind.rounds! }];
    turn.say({ type: "cloud", kind: kind.cloud, at, tiles });
    for (const f of people) if (f.side !== "nobody") choke(turn, f);
  }
}
/** Whoever is standing in gas can see nothing until they are out of it and have had a turn. */
export function choke(turn: Turn, who: Fighter) {
  if (who.down || who.dazed === "blind" || !burnable(who)) return;
  if (!cloudsIn(turn.state, "gas").has(tileKey(who.tile))) return;
  if (spared(turn.state, who, "lungs")) turn.say({ type: "immune", id: who.id, to: "gas" });
  else turn.trouble(who, "blind");
}
/** Whether that is the player, with something that sees to it. */
const spared = (state: Skirmish, f: Fighter, by: TraitId) =>
  f.id === "you" && !!state.traits?.includes(by);
/** Whether there is anything in the player to lock them out of. */
export const wired = (state: Skirmish) =>
  state.fitted.length > 0 || itemsIn(state).some(({ id, n }) => n > 0 && isFitted(id));
