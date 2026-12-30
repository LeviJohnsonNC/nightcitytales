/** Who has had enough of it, and which way they go. */
import { pathTo, tileKey, type Tile } from "../grid";
import { isPuppet } from "./bosses";
import { CARDS, holds } from "./cards";
import { gunOf, SKIRMISH } from "./rules";
import type { Fighter, Plan, Skirmish } from "./types";
import { flies, kindOfFoe, reachOf, standing, youIn } from "./who";

/** Whether somebody has lost their stomach for it. Once it is gone it does not come back. */
export function shaken(state: Skirmish, who: Fighter): boolean {
  if (who.broken || filmed(state, who)) return true;
  const nerve = kindOfFoe(who)?.nerve;
  if (!nerve || who.side !== "them" || who.turned || !state.exit) return false;
  const { unarmed, alone } = SKIRMISH.nerve;
  const you = youIn(state);
  const gun = you.guns[you.gun];
  const looking = !who.guns.length && !!gun && !!gunOf(gun);
  const others = state.order.some((id) => id !== who.id && state.fighters[id]!.side === "them");
  const last = others && standing(state, "them").length === 1;
  return who.hp < who.hpMax * nerve * (looking ? unarmed : 1) * (last ? alone : 1);
}

/** Badly hurt with the whole city watching, which nobody stays for: paid to or not. */
export const filmed = (state: Skirmish, who: Fighter): boolean =>
  state.lit > 0 &&
  holds(state, "on_camera") &&
  who.side === "them" &&
  !who.turned &&
  !who.boss &&
  !flies(who) &&
  !isPuppet(who) &&
  !!state.exit &&
  who.hp < who.hpMax * CARDS.on_camera.share;

/** The nearest way out, and as far toward it as two actions of running go. */
export function flight(state: Skirmish, who: Fighter): Plan | null {
  if (!shaken(state, who)) return null;
  const outs = new Set(state.exit!.tiles.map(tileKey));
  const all = reachOf(state, who, 40);
  const exit = [...all.values()]
    .filter((r) => outs.has(tileKey(r.tile)))
    .sort((a, b) => a.cost - b.cost)[0];
  if (!exit) return null;
  const whole = pathTo(all, exit.tile) ?? [who.tile];
  const path = whole.filter((t) => (all.get(tileKey(t))?.cost ?? 0) <= who.move * 2);
  return {
    id: who.id,
    targetId: "you",
    kind: "flee",
    path,
    odds: null,
    damage: null,
  };
}
export const isOut = (state: Skirmish, tile: Tile) =>
  !!state.exit?.tiles.some((t) => tileKey(t) === tileKey(tile));
