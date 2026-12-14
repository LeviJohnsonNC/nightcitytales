import rules from "../data/rules/held-actions.json";
import { metresBetween, rangeMetres, type Arena, type Point } from "./battlefield";
import type { CapabilitySnapshot } from "./capability";
import { singleShotDV, type WeaponRangeType } from "./combatTables";
import { shotObstacles, type CoverDamage } from "./cover";
import { dispatchOpening, type DispatchState } from "./dispatch";
import {
  attackPercent,
  type Combatant,
  currentCombatant,
  turnDeathSaveOwed,
  type EncounterState,
} from "./encounter";
import {
  reachableTiles,
  tileOf,
  blockedTiles,
  centreOf,
  samePoint,
  tileKey,
  tilesFor,
} from "./grid";
import { withinMeleeReach } from "./melee";
import { weaponProfile } from "./weaponProfile";

export type HoldChoice = { targetId: string; trigger: "step" | "closer"; weaponId: string };
export type HeldAttack = HoldChoice & {
  round: number;
  statLabel: string;
  statValue: number;
  skillLabel: string;
  skillValue: number;
  ammo?: { inventoryId: string; expectedLoaded: number | null; ammoLoaded: number };
};
export type Watch = { round: number; label: string; zone: Point[]; spent?: boolean };

export function readHeld(raw: unknown): HeldAttack | undefined {
  const h = raw as HeldAttack | null;
  if (
    !h ||
    !Number.isInteger(h.round) ||
    typeof h.targetId !== "string" ||
    (h.trigger !== "step" && h.trigger !== "closer") ||
    typeof h.weaponId !== "string" ||
    typeof h.statLabel !== "string" ||
    typeof h.skillLabel !== "string" ||
    !Number.isFinite(h.statValue) ||
    !Number.isFinite(h.skillValue)
  )
    return;
  try {
    const profile = weaponProfile(h.weaponId);
    if (profile.magazine !== null) {
      const a = h.ammo;
      if (
        !a ||
        typeof a.inventoryId !== "string" ||
        !Number.isInteger(a.ammoLoaded) ||
        a.ammoLoaded < 0 ||
        (a.expectedLoaded !== null && !Number.isInteger(a.expectedLoaded)) ||
        a.ammoLoaded + 1 !== (a.expectedLoaded ?? profile.magazine)
      )
        return;
    } else if (h.ammo !== undefined) return;
    return h;
  } catch {
    return;
  }
}
export function readWatch(raw: unknown): Watch | undefined {
  const w = raw as Watch | null;
  if (
    w &&
    Number.isInteger(w.round) &&
    typeof w.label === "string" &&
    Array.isArray(w.zone) &&
    w.zone.every((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y)) &&
    (w.spent === undefined || typeof w.spent === "boolean")
  )
    return w;
  return undefined;
}

export function laterThreats(state: EncounterState) {
  return state.order.slice(state.activeIndex + 1).flatMap((id) => {
    const c = state.combatants[id];
    return c && c.side === "hostile" && !c.defeated && c.hp > 0 ? [c] : [];
  });
}

export function holdRefusal(
  state: EncounterState,
  snapshot: CapabilitySnapshot,
  weaponId: string,
  targetId?: string,
) {
  const actor = currentCombatant(state);
  if (
    state.status !== "active" ||
    !actor?.isPlayer ||
    actor.defeated ||
    !snapshot.turn.inCombat ||
    snapshot.turn.isPlayerTurn === false
  )
    return "Wait for your turn.";
  if (turnDeathSaveOwed(state)) return "Resolve your Death Save first.";
  if (snapshot.incapacitated) return "You cannot act right now.";
  if (snapshot.turn.actionUsed || snapshot.turn.shotsThisRound)
    return "Holding requires an unused Action.";
  const eligible = laterThreats(state);
  if (!eligible.length) return "No standing opponent acts after you this round.";
  if (targetId && !eligible.some((c) => c.id === targetId))
    return "Pick an opponent who still has a turn this round.";
  const w = snapshot.weapons.find((w) => w.itemId === weaponId);
  if (!w || w.broken || !w.damageDice || (!w.melee && !w.rangeType))
    return "Choose an available attack.";
  if (w.magazine !== null && !w.roundsLoaded) return "Reload before holding this attack.";
  return null;
}

type View = { arena: Arena; cover: CoverDamage; from: Point; rangeType: WeaponRangeType | null };
function clearAt(view: View, at: Point) {
  return (
    !samePoint(view.from, at) &&
    (view.rangeType
      ? singleShotDV(view.rangeType, rangeMetres(view.from, at)) !== null
      : withinMeleeReach(metresBetween(view.from, at))) &&
    !shotObstacles(view.arena, view.from, at, view.cover).length
  );
}

// Freeze the declared area. Losing sight can shrink the danger, never extend it
// beyond what was announced when the guard passed up their ordinary turn.
export function watchZone(view: View, objective: Point[]) {
  const blocked = blockedTiles(view.arena, view.cover);
  return tilesFor(view.arena)
    .filter((t) => !blocked.has(tileKey(t)))
    .map(centreOf)
    .filter(
      (p) =>
        objective.some((q) => metresBetween(q, p) <= rules.watchRadiusMetres) && clearAt(view, p),
    );
}

/** Don't spend a whole turn covering ground nobody could reach this round.
 * Only the current position, MOVE and public landmarks enter this decision. */
export function chooseWatch(
  view: View,
  runner: Point,
  allowance: number,
  occupied: Point[],
  objectives: { label: string; points: Point[] }[],
) {
  if (!objectives.length) return null;
  const field = reachableTiles({
    arena: view.arena,
    cover: view.cover,
    from: tileOf(view.arena, runner),
    allowance,
    occupied,
  });
  for (const objective of objectives) {
    const zone = watchZone(view, objective.points);
    if (zone.some((p) => !samePoint(p, runner) && field.has(tileKey(tileOf(view.arena, p)))))
      return { label: objective.label, zone };
  }
  return null;
}

export function watchingSquares(view: View, watch: Watch) {
  return watch.zone.filter((at) => clearAt(view, at));
}
export function distractionBreaksWatch(
  dispatch: DispatchState | undefined,
  id: string,
  round: number,
) {
  if (dispatchOpening(dispatch, round)?.guards.includes(id)) return true;
  return [
    dispatch?.lead,
    dispatch?.rift,
    dispatch?.sign,
    dispatch?.alibi,
    dispatch?.bluff,
    dispatch?.noise,
    dispatch?.intercom,
    dispatch?.reinforcements,
    dispatch?.doubt,
  ].some((a) => a?.success && a.round === round && a.observers.includes(id));
}

export function firstCrossing(path: Point[], zone: Point[]) {
  return path.findIndex((p, i) => i > 0 && zone.some((q) => samePoint(p, q)));
}

/** Price the actual first crossing, including wounds and Role modifiers. */
export function watchRisk(
  path: Point[],
  zone: Point[],
  actor: Combatant,
  stats: { position: Point; rangeType: string | null; attackSkill: number },
) {
  const step = firstCrossing(path, zone);
  if (step < 1 || !stats.rangeType) return null;
  const dv = singleShotDV(
    stats.rangeType as WeaponRangeType,
    rangeMetres(stats.position, path[step]!),
  );
  return dv === null
    ? null
    : { step, dv, chance: attackPercent(actor, actor.ref + stats.attackSkill, dv) };
}

export function firstOpening(view: View, path: Point[], trigger: HoldChoice["trigger"]) {
  return path.findIndex(
    (at, i) =>
      i > 0 &&
      (trigger === "step" || metresBetween(view.from, at) < metresBetween(view.from, path[0]!)) &&
      clearAt(view, at),
  );
}
