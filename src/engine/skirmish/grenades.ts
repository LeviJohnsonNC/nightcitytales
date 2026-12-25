/** Things that are thrown. `skirmish.json`'s `grenades` says what each kind does; this does it,
 * to whoever is there, the player and their own side included. */
import { coverMaxHp } from "../cover";
import { centreOf, tileKey, type Tile } from "../grid";
import { cloudsIn } from "./clouds";
import { areaOf, burnable, metal } from "./dangers";
import { groundOf, lobs } from "./ground";
import { metresOf, soak } from "./odds";
import { blaze } from "./room";
import { GRENADES, grenadeOf, SKIRMISH, type GrenadeId } from "./rules";
import { gunIn, type Turn } from "./turn";
import type { Bag, Fighter, Skirmish } from "./types";

const G = SKIRMISH.grenade;

/** The kinds in a bag, in the order they are always listed, and how many of each. */
export const bagged = (bag: Bag) =>
  GRENADES.flatMap((id) => ((bag[id] ?? 0) > 0 ? [{ id, n: bag[id]! }] : []));
export const inBag = (bag: Bag) => bagged(bag).reduce((n, g) => n + g.n, 0);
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
/** Everybody one of them would do anything to. */
export const caughtBy = (state: Skirmish, at: Tile, id: GrenadeId) => {
  const kind = grenadeOf(id);
  return blastArea(state, at, kind.radius, !!kind.breaks).people.filter(
    (who) => kind.chrome || kind.breaks || burnable(state.fighters[who]!),
  );
};

export function blast(turn: Turn, at: Tile, by: "hand" | "launcher", id: GrenadeId) {
  const { state, you } = turn;
  const kind = grenadeOf(id);
  const { damage, radius } = by === "hand" ? kind : SKIRMISH.roleMoves.fixer;
  const caught = blastArea(state, at, radius, !!kind.breaks);
  const people = caught.people.map((who) => state.fighters[who]!);
  const near = (f: Fighter) => metresOf(f.tile, at) <= G.near;
  const slept: string[] = [];
  /** What it does to somebody, before anybody falls over. */
  const does = (f: Fighter): number => {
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
    turn.hurt(f, done, you);
    return [{ id: f.id, damage: done, hp: f.hp }];
  });
  const cover = caught.cover.flatMap((c) => turn.breakCover(c.id, G.cover, you) ?? []);
  turn.say({
    type: "blast",
    id: you.id,
    from: you.tile,
    at,
    hurt,
    cover,
    by,
    kind: id,
    ...(slept.length && { slept }),
  });
  const gently = !kind.kills && (kind.straight || kind.chrome || kind.sleeps);
  for (const { id: who, damage: done } of hurt) {
    const f = state.fighters[who]!;
    turn.settleDown(f, you, gently ? { whole: true } : {});
    if (slept.includes(who)) f.dozing = true;
    else if (f.side === "them" && !kind.straight && done >= f.hpMax * SKIRMISH.stagger.share)
      turn.stagger(f, at, tileKey(f.tile) !== tileKey(at));
  }
  for (const f of people) {
    if (f.down || f.side === "nobody") continue;
    if (kind.blinds && burnable(f)) {
      if (near(f) && f.id !== "you") turn.stagger(f, at, false);
      turn.trouble(f, "blind");
    }
    if (kind.sleeps && burnable(f)) {
      turn.stagger(f, at, false);
      if (f.id === "you") state.actions = 0;
    }
    if (kind.chrome) {
      if (f.id === "you") state.locked ||= state.fitted.length > 0;
      else if (metal(f)) turn.stagger(f, at, false);
      else if (gunIn(f)) turn.trouble(f, "jammed");
    }
  }
  const area = () => [...areaOf(state.arena, [{ id: "", tile: at }], radius).values()];
  if (kind.burns) blaze(turn, area(), at, you);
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
  if (cloudsIn(turn.state, "gas").has(tileKey(who.tile))) turn.trouble(who, "blind");
}
