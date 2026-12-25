/** What is in a gun, what there is to put in it, and what that does to whoever it hits.
 * `skirmish.json`'s `rounds` says what each kind is. */
import { burnable, metal } from "./dangers";
import { gunOf, roundOf, ROUNDS, takesOf, type GunId, type RoundId } from "./rules";
import type { Fighter, Rounds, Skirmish } from "./types";
import { youIn } from "./who";

/** What one of their guns is loaded with. */
export const inGun = (f: Pick<Fighter, "gun" | "guns" | "holds">, i = f.gun): RoundId =>
  f.holds?.[i] ?? takesOf(f.guns[i]!)[0]!;

/** What an ordinary hit does before anybody's armor. Nothing at all, for one of them. */
export function dealt(gun: GunId, round: RoundId): readonly [number, number] {
  const { damage, does, rails, stream } = gunOf(gun);
  const { times = 1, dose } = roundOf(round);
  if (dose) return dose;
  return rails || stream || does
    ? damage
    : [Math.round(damage[0] * times), Math.round(damage[1] * times)];
}
/** The same to somebody in particular, and how much their armor counts. */
export function bite(
  gun: GunId,
  round: RoundId,
  target: Fighter,
  /** How much harder than usual, for somebody who never saw it coming. */
  times = 1,
): { range: readonly [number, number]; armor: number } {
  if (times !== 1) {
    const { range, armor } = bite(gun, round, target);
    return { range: [Math.round(range[0] * times), Math.round(range[1] * times)], armor };
  }
  const { damage, does, rails, stream, chrome } = gunOf(gun);
  if (chrome && metal(target)) return { range: chrome, armor: 0 };
  if (rails || does) return { range: damage, armor: 0 };
  if (stream) return { range: damage, armor: target.armor };
  const { armor = 1, pierces, dose } = roundOf(round);
  return { range: dealt(gun, round), armor: pierces || dose ? 0 : target.armor * armor };
}
/** Whether that would do anything at all to them, and why not when it would not. */
export function wastedOn(gun: GunId, round: RoundId, target: Fighter): string | null {
  const { does } = gunOf(gun);
  if (does === "acid" && !target.armor) return "They have nothing on to eat through.";
  if (does === "scream" && !burnable(target)) return "It has no ears.";
  if (roundOf(round).sleeps && !burnable(target)) return "It doesn't sleep.";
  if (roundOf(round).dose && !burnable(target)) return "There's no blood in it to poison.";
  return null;
}

/** How many of a kind there are to put in one of their guns, as that gun counts them. Some are
 * never short of the ordinary sort. */
export function spareFor(state: Skirmish, kind: RoundId, i = youIn(state).gun): number {
  const per = state.spare?.per[i];
  const own = takesOf(youIn(state).guns[i]!)[0] === kind;
  if (!per) return own ? Infinity : 0;
  return Math.max(0, Math.ceil((state.spare!.rounds[kind] ?? 0) / per - 1e-6));
}
/** Every kind there is any of that goes in the gun in hand, what is in it already first. */
export function choices(state: Skirmish): { id: RoundId; n: number }[] {
  const you = youIn(state);
  const gun = you.guns[you.gun];
  if (!gun) return [];
  const now = inGun(you);
  const takes = takesOf(gun);
  return ROUNDS.filter((id) => takes.includes(id))
    .map((id) => ({ id, n: spareFor(state, id) }))
    .filter(({ id, n }) => n > 0 || (id === now && you.loaded[you.gun]! > 0))
    .sort((a, b) => Number(b.id === now) - Number(a.id === now));
}
/** What a reload is of, when nobody has said: more of the same, or the ordinary kind, or
 * whatever there is. */
export function nextRound(state: Skirmish): RoundId | null {
  const you = youIn(state);
  if (!you.guns[you.gun]) return null;
  const now = inGun(you);
  if (spareFor(state, now)) return now;
  const can = choices(state).filter(({ id, n }) => n > 0 && (state.scope || !roundOf(id).finds));
  return (can.find((c) => c.id === "basic") ?? can[0])?.id ?? null;
}
/** Rounds a reload would put in the gun in hand. A different kind replaces what is there. */
export function refill(state: Skirmish, kind: RoundId | null = nextRound(state)): number {
  const you = youIn(state);
  const gun = you.guns[you.gun];
  if (!gun || !kind) return 0;
  const { magazine } = gunOf(gun);
  const want = kind === inGun(you) ? magazine - you.loaded[you.gun]! : magazine;
  return Math.min(want, spareFor(state, kind));
}
/** Put it in. What was there of another kind goes back where it came from. */
export function load(state: Skirmish, kind: RoundId) {
  const you = youIn(state);
  const i = you.gun;
  const now = inGun(you);
  const got = refill(state, kind);
  const per = state.spare?.per[i];
  const rounds: Rounds = { ...state.spare?.rounds };
  if (kind !== now) {
    if (per) rounds[now] = (rounds[now] ?? 0) + you.loaded[i]! * per;
    you.loaded[i] = 0;
    you.holds = you.guns.map((_, n) => (n === i ? kind : inGun(you, n)));
  }
  you.loaded[i]! += got;
  if (per) rounds[kind] = Math.max(0, (rounds[kind] ?? 0) - got * per);
  if (state.spare) state.spare = { ...state.spare, rounds };
}
export const roundsLeft = (rounds: Rounds) => Object.values(rounds).reduce((n, r) => n + r, 0);
