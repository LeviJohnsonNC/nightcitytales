/** Telling somebody it is over. `skirmish.json`'s `talk` says what makes them believe it. */
import { rollDie } from "../dice";
import { isPuppet } from "./bosses";
import { byCard, holds } from "./cards";
import { groundOf, sees } from "./ground";
import { metresOf } from "./odds";
import { SKIRMISH } from "./rules";
import { gunIn, type Turn } from "./turn";
import type { Fighter, Odds, Skirmish } from "./types";
import { flies, kindOfFoe, moreComing, standing, youIn } from "./who";

const T = SKIRMISH.talk;

/** Whether there is anything in it for somebody to listen. */
export const listens = (state: Skirmish, foe: Fighter): boolean =>
  !foe.down &&
  foe.side === "them" &&
  !foe.told &&
  !foe.turned &&
  !flies(foe) &&
  !foe.boss &&
  !isPuppet(foe) &&
  (beaten(state, foe) || (holds(state, "hear_me_out") && foe.hp < foe.hpMax / 2));
const beaten = (state: Skirmish, foe: Fighter) =>
  foe.trouble === "dropped" || (standing(state, "them").length === 1 && !moreComing(state));

/** The chance they put it down, and what it is made of. */
export function talkOdds(state: Skirmish, foe: Fighter, luck = 0): Odds {
  const you = youIn(state);
  const fallen = state.order.filter((id) => {
    const f = state.fighters[id]!;
    return f.side === "them" && f.down && f.id !== foe.id;
  }).length;
  const parts = [
    { label: "What you say", tenths: T.base + (state.talk ?? T.at) - T.at },
    { label: "Badly hurt", tenths: foe.hp < foe.hpMax / 2 ? T.hurt : 0 },
    {
      label: "Looking down a barrel",
      tenths: gunIn(you) && you.loaded[you.gun]! > 0 ? T.gun : 0,
    },
    { label: "Their friends are on the floor", tenths: Math.min(T.most, fallen * T.fallen) },
    { label: "Nothing in their hands", tenths: foe.trouble === "dropped" ? T.empty : 0 },
    { label: "Paid to stay", tenths: kindOfFoe(foe)?.nerve ? 0 : -T.trained },
    { label: "Luck", tenths: luck },
  ].filter((p, i) => !i || p.tenths);
  const tenths = Math.max(
    1,
    Math.min(
      10,
      parts.reduce((n, p) => n + p.tenths, 0),
    ),
  );
  const metres = Math.round(metresOf(you.tile, foe.tile));
  return { tenths, need: 11 - tenths, shield: "none", coverId: null, metres, parts };
}
export function talkRefusal(state: Skirmish, id: string): string | null {
  const foe = state.fighters[id];
  if (!foe || foe.down || foe.side !== "them") return "Nobody there.";
  if (flies(foe)) return "It is not listening.";
  if (foe.boss || isPuppet(foe)) return "They are past listening.";
  if (foe.told) return "They have heard it, and they're still here.";
  if (!listens(state, foe)) return "Not while they think they're winning.";
  const { tile } = youIn(state);
  if (metresOf(tile, foe.tile) > T.metres) return "Too far off to talk.";
  return sees(groundOf(state.arena, state.cover), tile, foe.tile) ? null : "They have to see you.";
}
export function talkDown(turn: Turn, foe: Fighter, luck = 0) {
  const { state, you } = turn;
  const odds = talkOdds(state, foe, luck);
  if (!beaten(state, foe)) byCard(turn, "hear_me_out");
  const roll = rollDie(10, turn.rng);
  const won = roll >= odds.need;
  foe.told = true;
  if (won) {
    foe.down = foe.gaveUp = true;
    foe.staggered = false;
    foe.burning = foe.sick = foe.marks = null;
  }
  const { tenths, need } = odds;
  turn.say({ type: "talk", id: you.id, targetId: foe.id, tenths, need, roll, won });
  if (!won) return;
  turn.free(foe.id);
  turn.check();
}
