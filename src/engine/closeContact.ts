import { LAST_CALL_CREW } from "./missions/lastCall";
import rules from "@/data/rules/close-contact.json";
import { type Arena, type Point, metresBetween } from "./battlefield";
import { type CoverDamage, shotObstacles } from "./cover";
import { woundActionPenalty } from "./combat";
import {
  type Combatant,
  type EncounterState,
  playerCombatant,
  currentCombatant,
  defeatCombatant,
  turnDeathSaveOwed,
} from "./encounter";
import { centreOf, reachableTiles, samePoint, tileOf } from "./grid";
import { withinMeleeReach } from "./melee";
import { opposedPercent } from "./checkOdds";
import { resolveOpposedCheck, type OpposedSide, type OpposedCheckResult } from "./opposedCheck";
import type { RNG } from "./types";

export const contactNames = {
  grab: "Grab",
  shove: "Shove",
  restrain: "Restrain",
  yield: "Demand surrender",
  assist: "Pull clear",
} as const;
export type ContactKind = keyof typeof contactNames;
export type ContactChoice = { kind: ContactKind; targetId: string; to?: Point };
export type ContactProfile = { dex: number; brawling: number; cool: number; persuasion: number };
export type Grip = { round: number; metres: number; dex: number; skill: number; tested: boolean };
export function readGrip(value: unknown): Grip | undefined {
  if (!value || typeof value !== "object") return;
  const g = value as Grip;
  if (
    ![g.round, g.metres, g.dex, g.skill].every((n) => Number.isInteger(n) && n >= 0) ||
    g.round < 1 ||
    typeof g.tested !== "boolean"
  )
    return;
  return { round: g.round, metres: g.metres, dex: g.dex, skill: g.skill, tested: g.tested };
}

type Body = {
  position: Point;
  dex?: number;
  attackSkill: number;
  grip?: Grip;
  turn?: { round: number; metresMoved: number; actionUsed: boolean; shotsThisRound: number };
  watch?: { round: number; spent?: boolean };
  contactOutcome?: "restrained" | "surrendered";
  key: string;
};
export type ContactField = {
  state: EncounterState;
  arena: Arena;
  cover: CoverDamage;
  data: Record<string, Body>;
};
function touching(field: ContactField, id: string) {
  const actor = playerCombatant(field.state);
  const from = actor && field.data[actor.id]?.position,
    to = field.data[id]?.position;
  return !!(
    from &&
    to &&
    !samePoint(from, to) &&
    withinMeleeReach(metresBetween(from, to)) &&
    !shotObstacles(field.arena, from, to, field.cover).length
  );
}

/** Only an uninterrupted grip can lock the next opponent turn. Moving out
 * and back spends metres, so it cannot resurrect an abandoned hold. */
export function gripOn(field: ContactField, id: string) {
  const p = playerCombatant(field.state),
    t = field.state.combatants[id],
    g = field.data[id]?.grip;
  if (!p || !g || p.hp <= 0 || p.defeated || !t || t.defeated || t.hp <= 0 || !touching(field, id))
    return;
  const turn = field.data[p.id]?.turn;
  if (
    !turn?.actionUsed ||
    turn.round !== g.round ||
    turn.metresMoved !== g.metres ||
    field.state.round < g.round ||
    field.state.round > g.round + 1
  )
    return;
  return g;
}
function side(
  actor: Combatant,
  statValue: number,
  skillValue: number,
  social = false,
  pressure = false,
): OpposedSide {
  const wound = woundActionPenalty(actor.woundState);
  return {
    name: actor.name,
    statLabel: social ? "COOL" : "DEX",
    statValue,
    skillLabel: social ? "Persuasion" : "Brawling",
    skillValue,
    modifiers: [
      ...(wound ? [{ label: "Wound", value: wound }] : []),
      ...(pressure ? [{ label: "Leverage", value: rules.pressureBonus }] : []),
    ],
  };
}
function resistance(field: ContactField, t: Combatant, social = false) {
  const stats = field.data[t.id]!;
  const physical = side(t, stats.dex ?? t.ref, stats.attackSkill);
  return social
    ? { ...physical, statLabel: "REF", statValue: t.ref, skillLabel: "Resolve" }
    : physical;
}
function base(s: OpposedSide) {
  return s.statValue + s.skillValue + (s.modifiers ?? []).reduce((a, b) => a + b.value, 0);
}
export function contactTargets(field: ContactField) {
  return field.state.order.flatMap((id) => {
    const c = field.state.combatants[id],
      d = field.data[id];
    if (!c || !d || c.isPlayer || c.defeated || (c.hp <= 0 && c.side === "hostile")) return [];
    // Don't reposition a stationary mechanic, witness or other scripted actor.
    if (c.side === "neutral" && !LAST_CALL_CREW.some((person) => person.id === d.key)) return [];
    return [
      {
        id,
        name: c.name,
        hostile: c.side === "hostile",
        near: touching(field, id),
        gripped: !!gripOn(field, id),
      },
    ];
  });
}
export function contactPreview(
  field: ContactField,
  profile: ContactProfile,
  choice: ContactChoice,
) {
  const { state, data, arena, cover } = field;
  const actor = currentCombatant(state),
    target = state.combatants[choice.targetId];
  const available = contactTargets(field).find((c) => c.id === choice.targetId);
  if (
    !actor?.isPlayer ||
    !target ||
    !available ||
    !data[actor.id] ||
    !Object.hasOwn(contactNames, choice.kind)
  )
    return null;
  const p = data[actor.id]!,
    t = data[target.id]!,
    from = t.position;
  const turn = p.turn?.round === state.round ? p.turn : undefined;
  const social = choice.kind === "yield";
  const assist = choice.kind === "assist";
  const shift = choice.kind === "shove" || assist;
  const locked = available.gripped && t.grip?.tested === true;
  const hurt = target.woundState === "serious";
  const exits = [
    ...reachableTiles({
      arena,
      cover,
      from: tileOf(arena, from),
      allowance: rules.shiftSquares,
      occupied: Object.values(state.combatants).flatMap((c) =>
        !c.defeated && c.id !== target.id && data[c.id] ? [data[c.id]!.position] : [],
      ),
    }).values(),
  ]
    .filter((x) => x.cost > 0)
    .map((x) => centreOf(x.tile));
  const pinned =
    !!available.near &&
    !exits.some((point) =>
      samePoint(point, { x: 2 * from.x - p.position.x, y: 2 * from.y - p.position.y }),
    );
  const edge = locked || hurt || pinned;
  const a = side(
    actor,
    social ? profile.cool : profile.dex,
    social ? profile.persuasion : profile.brawling,
    social,
    (social && edge) || (choice.kind === "restrain" && locked),
  );
  const b = resistance(field, target, social);
  const destinations = shift ? exits : [];
  const reason = (() => {
    if (actor.hp <= 0 || turnDeathSaveOwed(state)) return "You cannot act right now.";
    if (turn?.actionUsed || turn?.shotsThisRound) return "Needs an unused Action.";
    if (!available.near) return "Move within reach on a clear adjacent square first.";
    if (available.hostile === assist)
      return assist
        ? "Pull clear is for allies and shift workers."
        : "Choose an opponent for this action.";
    if (choice.kind === "restrain" && !locked && !hurt)
      return "Grab them first or wait until they are seriously wounded.";
    if (choice.kind === "grab" && locked)
      return "You already have control. Restrain them or let go.";
    if (social && !edge)
      return "Gain leverage first. Back them against an obstacle, grab them or wait until they are seriously wounded.";
    if (shift && !destinations.length) return "No clear square to move them into.";
    if (shift && (!choice.to || !destinations.some((d) => samePoint(d, choice.to!))))
      return "Choose an open landing square.";
    if (!shift && choice.to) return "This choice does not move anyone.";
    return null;
  })();
  return {
    a,
    b,
    target,
    from,
    reason,
    destinations,
    pinned,
    locked,
    hurt,
    available,
    percent: assist ? null : opposedPercent(base(a), base(b)),
  };
}

export function contactVerdict(r: OpposedCheckResult) {
  return (
    r.actor.formula +
    " vs " +
    r.opponentSide.name +
    " (" +
    r.opponent.formula +
    ") → " +
    (r.tie ? "TIE · defender wins" : r.success ? "SUCCESS" : "FAILED")
  );
}
export function contestGrip(field: ContactField, id: string, rng?: RNG) {
  const g = gripOn(field, id),
    t = currentCombatant(field.state),
    p = playerCombatant(field.state);
  if (!p || !t || t.id !== id || !g || g.tested) return;
  return resolveOpposedCheck(resistance(field, t), side(p, g.dex, g.skill), rng);
}

export function resolveContact(
  field: ContactField,
  profile: ContactProfile,
  choice: ContactChoice,
  rng: RNG,
  now: () => Date,
) {
  const preview = contactPreview(field, profile, choice);
  if (!preview || preview.reason)
    throw new Error(preview?.reason ?? "The contact opportunity has changed.");
  const { a, b, target, from } = preview;
  const { state } = field;
  const actor = currentCombatant(state)!;
  const turn = field.data[actor.id]!.turn;
  const result = choice.kind === "assist" ? null : resolveOpposedCheck(a, b, rng, { now });
  const success = result?.success ?? true;
  const outcome: Body["contactOutcome"] = success
    ? choice.kind === "restrain"
      ? "restrained"
      : choice.kind === "yield"
        ? "surrendered"
        : undefined
    : undefined;
  const grip: Grip | undefined =
    success && choice.kind === "grab"
      ? {
          round: state.round,
          dex: profile.dex,
          skill: profile.brawling,
          metres: turn?.round === state.round ? turn.metresMoved : 0,
          tested: false,
        }
      : undefined;
  const lostGrip = !success && preview.available.gripped;
  const position = success && choice.to ? choice.to : from;
  const effect = !success
    ? lostGrip
      ? "They resist and break your grip. They can act on their turn."
      : "They resist."
    : grip
      ? "Grabbed. They must try to break free on their turn."
      : outcome
        ? "They " +
          (outcome === "restrained" ? "are restrained" : "surrender") +
          ". Out of the fight alive."
        : "Moved to (" + position.x + ", " + position.y + ").";
  return {
    state: outcome ? defeatCombatant(state, target.id) : state,
    position,
    grip,
    lostGrip,
    outcome,
    contest: result,
    success,
    from,
    summary:
      contactNames[choice.kind] +
      " · " +
      target.name +
      " — " +
      effect +
      (result ? " " + contactVerdict(result) : ""),
  };
}

/** Local preview only. Preserve ambiguity and compound commands for the player. */
export function contactIntent(text: string, names: { name: string; id: string }[]) {
  const s = text.toLowerCase().trim().replace(/’/g, "'").replace(/\s+/g, " ");
  const match = s.match(
    /^(?:i |i'll |i want to )?(grab|grapple|pin down|restrain|subdue|shove|push|pull|drag|help|demand surrender from|make|tell|order|convince) (.+?)[.!]?$/,
  );
  if (!match) return;
  const [, verb, subject] = match;
  const kind: ContactKind = /^(grab|grapple)$/.test(verb!)
    ? "grab"
    : /^(pin down|restrain|subdue)$/.test(verb!)
      ? "restrain"
      : /^(push|shove)$/.test(verb!)
        ? "shove"
        : /^(pull|drag|help)$/.test(verb!)
          ? "assist"
          : "yield";
  if (
    kind === "yield" &&
    verb !== "demand surrender from" &&
    !/surrender|stand down|give up/.test(subject!)
  )
    return;
  const object = subject!.replace(/^(?:the |a )/, "");
  const startsWithName = (name: string) =>
    object.startsWith(name) && !/[\p{L}\d]/u.test(object.at(name.length) ?? "");
  const exact = names.filter((n) => startsWithName(n.name.toLowerCase()));
  const picked = exact.length
    ? exact
    : names.filter((n) => {
        const name = n.name.toLowerCase();
        return !/\d|^(?:street|night|local)\b/.test(name) && startsWithName(name.split(" ")[0]!);
      });
  if (
    !picked.length &&
    !/^(?:the |a )?(?:guard|ganger|raider|enforcer|lookout|thug|ally|worker|officer|enemy|opponent|them|him|her)\b/.test(
      subject!,
    )
  )
    return;
  const uncertain = /\b(?:and|or|then|while|if|unless|don't|not)\b|\?/.test(s);
  return {
    kind,
    targetId: picked.length === 1 && !uncertain ? picked[0]!.id : undefined,
    text,
    uncertain,
  };
}
