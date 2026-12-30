/** Somebody worth a fight to themselves. `skirmish.json`'s `bosses` has the numbers.
 *
 * Everything a boss does can be seen coming: what is marked on the floor goes up as their
 * next turn begins, so whoever is standing on it has the whole of theirs to be elsewhere. */
import { tileKey, tilesFor, type Tile } from "../grid";
import { areaOf, coverIn } from "./dangers";
import { groundOf, lobs } from "./ground";
import { metresOf, soak } from "./odds";
import { SKIRMISH } from "./rules";
import type { Turn } from "./turn";
import type { Fighter, Omen, Skirmish } from "./types";
import { rank, rivals } from "./who";

const B = SKIRMISH.bosses;
export type BossSpec = {
  bars: number;
  does: "leap" | "pulse";
  every: readonly number[];
  many: readonly number[];
  wakes?: readonly number[];
  box?: number;
};
export const bossOf = (role: Fighter["role"]): BossSpec | null =>
  (B.kinds as unknown as Record<string, BossSpec | undefined>)[role] ?? null;
/** What makes somebody one: their bars, and whatever is on their back. */
export function crown(who: Fighter, strength = 0): Fighter {
  const spec = bossOf(who.role);
  if (!spec) return who;
  const hp = Math.round(who.hp * (1 + Math.max(0, strength) * B.stronger));
  return {
    ...who,
    hp,
    hpMax: hp,
    boss: { bar: 0, bars: spec.bars, ...(spec.box && { box: spec.box }) },
  };
}
export const lastBar = ({ boss }: Fighter) => !boss || boss.bar >= boss.bars - 1;
/** The Hit Points one hit cannot take them past. */
export const barEnds = ({ boss, hpMax }: Fighter) =>
  boss ? Math.round((hpMax * (boss.bars - 1 - boss.bar)) / boss.bars) : 0;
/** Whether they are hurt enough to be finished by hand. */
export const finishes = (who: Fighter) => lastBar(who) && who.hp <= who.hpMax * B.finish;
export const boxed = (who: Fighter) => (who.boss?.box ?? 0) > 0;
/** The ones somebody else is running. */
export const isPuppet = (who: Fighter) => who.role === "puppet" || who.role === "marionette";

/** They have been taken through one. */
export function nextBar(turn: Turn, who: Fighter, by: Fighter, byHand = false) {
  const { state } = turn;
  who.boss = { ...who.boss!, bar: who.boss!.bar + 1 };
  delete who.boss.spent;
  who.trouble = who.dazed = who.pinnedBy = null;
  who.turned = who.staggered = false;
  state.omens = state.omens?.filter((o) => o.by !== who.id) ?? [];
  turn.say({ type: "phase", id: who.id, bar: who.boss.bar });
  if (by.id === "you" && !state.rushed) {
    state.rushed = true;
    state.actions += SKIRMISH.rush.actions;
    turn.say({ type: "rush", id: by.id });
  } else if (by.id === "you" && byHand) turn.another();
}
/** One more good hit on what is on their back. */
export function hitTheBox(turn: Turn, who: Fighter, hard: boolean) {
  const left = Math.max(0, who.boss!.box! - (hard ? 2 : 1));
  who.boss = { ...who.boss!, box: left };
  turn.say({ type: "box", id: who.id, left });
  if (!left) letGo(turn, who);
}
/** Everybody they had hold of goes down where they stand. */
export function letGo(turn: Turn, who: Fighter) {
  const { state } = turn;
  const held = state.order.map((id) => state.fighters[id]!).filter((f) => isPuppet(f));
  const up = held.filter((f) => !f.down);
  for (const f of held) {
    f.beyond = true;
    if (f.down) continue;
    f.down = f.dozing = true;
    f.marks = null;
    turn.free(f.id);
  }
  // And nobody else is coming who is only coming because they are told to.
  state.waves = (state.waves ?? []).flatMap((w) => {
    const foes = w.foes.filter((f) => f.role !== "puppet" && f.role !== "marionette");
    return foes.length ? [{ ...w, foes }] : [];
  });
  if (up.length) turn.say({ type: "drop", id: who.id, ids: up.map((f) => f.id) });
}

/** What they leave marked, and whoever they get back up, as their turn ends. */
export function bossEnds(turn: Turn, who: Fighter) {
  const { state } = turn;
  const spec = bossOf(who.role);
  if (!spec || who.down || state.outcome) return;
  const { bar } = who.boss!;
  wake(turn, who, boxed(who) ? (spec.wakes?.[bar] ?? 0) : 0);
  const waited = (who.boss!.spent ?? spec.every[bar]! - 1) + 1;
  who.boss = { ...who.boss!, spent: waited };
  if (waited < spec.every[bar]!) return;
  const at = targetsOf(state, who, spec.many[bar]!);
  if (!at.length) return;
  who.boss.spent = 0;
  const kind = B[spec.does];
  const made: Omen[] = at.map((tile, i) => ({
    id: `${who.id}_${state.round}_${i}`,
    by: who.id,
    what: spec.does,
    at: tile,
    tiles: [...areaOf(state.arena, [{ id: "", tile }], kind.metres).values()],
  }));
  state.omens = [...(state.omens ?? []), ...made];
  turn.say({ type: "omen", id: who.id, what: spec.does, omens: made });
}
/** Whoever they are after first, and then somebody else, or the best square to run to. */
function targetsOf(state: Skirmish, who: Fighter, many: number): Tile[] {
  const near = rivals(state, who).sort(
    (a, b) => rank(a) - rank(b) || metresOf(a.tile, who.tile) - metresOf(b.tile, who.tile),
  );
  const first = near[0]?.tile;
  if (!first) return [];
  const all = [first];
  const { metres } = B[bossOf(who.role)!.does];
  for (const { tile } of near.slice(1))
    if (all.length < many && all.every((t) => metresOf(t, tile) > metres)) all.push(tile);
  if (all.length >= many) return all;
  const ground = groundOf(state.arena, state.cover);
  const away = tilesFor(state.arena)
    .filter(
      (t) =>
        !ground.blocked.has(tileKey(t)) &&
        lobs(ground, first, t) &&
        metresOf(t, first) > metres * 1.4 &&
        metresOf(t, first) < metres * 2.4,
    )
    .sort((a, b) => metresOf(b, who.tile) - metresOf(a, who.tile))[0];
  return away ? [...all, away] : all;
}
export const wakeable = (f: Fighter) => isPuppet(f) && f.down && !f.gone && !f.beyond;
function wake(turn: Turn, who: Fighter, many: number) {
  const { state } = turn;
  const up = state.order
    .map((id) => state.fighters[id]!)
    .filter(wakeable)
    .sort((a, b) => metresOf(a.tile, who.tile) - metresOf(b.tile, who.tile))
    .slice(0, many)
    .map((f) => {
      f.woken = (f.woken ?? 0) + 1;
      turn.getUp(f, B.wakes);
      f.beyond = f.woken >= B.most;
      return { id: f.id, at: f.tile, hp: f.hp };
    });
  if (up.length) turn.say({ type: "wake", id: who.id, up });
}

/** Everything marked goes up, as their side's turn begins. */
export function goOffOmens(turn: Turn) {
  const { state } = turn;
  for (const omen of state.omens ?? []) {
    if (state.outcome) return;
    state.omens = state.omens!.filter((o) => o !== omen);
    const who = state.fighters[omen.by]!;
    if (who.down || who.staggered) continue;
    goesUp(turn, omen, who);
  }
}
/** Where that leaves them. Right on top of somebody is right beside them. */
export function landing(state: Skirmish, { what, at }: Pick<Omen, "what" | "at">, who: Fighter) {
  if (what !== "leap" || who.down || who.staggered) return who.tile;
  const { blocked } = groundOf(state.arena, state.cover);
  const taken = new Set(
    Object.values(state.fighters).flatMap((f) =>
      f.down || f.id === who.id ? [] : tileKey(f.tile),
    ),
  );
  const open = tilesFor(state.arena).filter(
    (t) => !blocked.has(tileKey(t)) && !taken.has(tileKey(t)),
  );
  return open.reduce((a, b) => (metresOf(b, at) < metresOf(a, at) - 1e-9 ? b : a), who.tile);
}
function goesUp(turn: Turn, { what, at, tiles, id }: Omen, who: Fighter) {
  const { state } = turn;
  const { damage, metres } = B[what];
  const from = who.tile;
  who.tile = landing(state, { what, at }, who);
  const area = new Set(tiles.map(tileKey));
  const caught = state.order
    .map((f) => state.fighters[f]!)
    .filter((f) => !f.down && f.id !== who.id && area.has(tileKey(f.tile)));
  const hurt = caught.map((f) => {
    const done = soak(turn.between(damage), f.armor);
    turn.hurt(f, done, who);
    if (f.id === "you") state.tally.struck++;
    return { id: f.id, damage: done, hp: f.hp };
  });
  const cover =
    what === "leap"
      ? coverIn(state, [at], metres).flatMap(
          (c) => turn.breakCover(c.id, SKIRMISH.grenade.cover, who) ?? [],
        )
      : [];
  turn.say({
    type: "slam",
    id: who.id,
    omen: id,
    what,
    from,
    to: who.tile,
    at,
    tiles,
    hurt,
    cover,
  });
  for (const f of caught) {
    turn.settleDown(f, who, { reaction: true });
    if (f.down) continue;
    if (what === "pulse") turn.trouble(f, "deaf");
    else if (f.id !== "you") turn.stagger(f, at, tileKey(f.tile) !== tileKey(at));
  }
}
