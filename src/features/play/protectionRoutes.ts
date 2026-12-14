import { battlefieldFor, playerCombatant, samePoint, type Point } from "@/engine";
import { gripOn } from "@/engine/closeContact";
import { pickupRace } from "@/engine/evacuationOpposition";
import { interventionEffect } from "./intervention";
import {
  answerChallenge,
  type Approach,
  type interventionPreview,
  protectedPeople,
  protectionStops,
} from "@/engine/intervention";
import type { ReachField } from "@/engine/grid";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { crewRoute } from "./crewRoute";
import { dispatcherTurn } from "./dispatchRoute";

export type Outlook = {
  id: string;
  name: string;
  path: Point[];
  label: string;
  arrives: boolean;
  threat: string | null;
  cost?: number;
  blocked: boolean;
  waiting?: string;
};

export function afterStop(live: LiveEncounter, at: Point) {
  const actor = playerCombatant(live.state)!;
  return { ...live, data: { ...live.data, [actor.id]: { ...live.data[actor.id]!, position: at } } };
}

export function gripWarning(live: LiveEncounter) {
  const field = { ...live, arena: battlefieldFor(live) };
  const held = live.state.order.find((id) => gripOn(field, id));
  return held
    ? "Moving releases " +
        live.state.combatants[held]!.name +
        ". Returning won’t restore your grip."
    : null;
}

/** Predict the next activation in the current snapshot only. Do not issue
 * a signal or a handoff and never advance somebody else's initiative. */
export function outlook(live: LiveEncounter, id: string): Outlook {
  const runner = live.data[playerCombatant(live.state)!.id]!;
  const base = {
    id,
    name: live.state.combatants[id]!.name,
    path: [live.data[id]!.position],
    label: "",
    arrives: false,
    blocked: false,
    threat: null,
  };
  const layout = live.sceneContext?.evacuation;
  if (layout) {
    if (!runner.evacuationSignal) return { ...base, waiting: "Waiting for your signal" };
    const route = crewRoute(live, id, layout, runner.evacuationSignal);
    if (!route) return { ...base, blocked: true };
    return {
      ...base,
      path: route.path,
      label: route.label,
      arrives: route.arrives,
      cost: route.cost,
      threat:
        route.race === "enforcer first"
          ? "Enforcer acts first"
          : route.race === "at risk"
            ? "Pickup at risk"
            : route.lookoutRisk
              ? "Lookout can read the run"
              : route.exposed
                ? "Exposed stop"
                : null,
    };
  }
  const step = dispatcherTurn(live, id);
  if (!step) return { ...base, waiting: "Waiting at the transfer desk" };
  return {
    ...base,
    path: step.path,
    arrives: !!step.escaped,
    label: step.label ?? step.destination ?? (step.makingRoom ? "Making room" : "Exit"),
    blocked: step.path.length <= 1 && !step.escaped,
    threat: step.fallback ? step.fallback + " blocked" : null,
  };
}

export function describeOutlook(r: Outlook) {
  if (r.waiting) return r.waiting;
  if (r.blocked) return "No open route";
  return [r.label, r.arrives ? "in reach next turn" : "still travelling", r.threat]
    .filter(Boolean)
    .join(" · ");
}

function change(before: Outlook, after: Outlook) {
  if (after.waiting && before.waiting) return;
  if (after.waiting) return { risk: false, text: "Stays at the desk" };
  if (before.waiting)
    return {
      risk: after.blocked,
      text: after.blocked ? "No open route" : "Leaves the desk · " + after.label,
    };
  if (!before.blocked && after.blocked) return { risk: true, text: "You’d block the route" };
  if (before.blocked && !after.blocked)
    return { risk: false, text: "You open a path to " + after.label };
  if (after.blocked) return;
  if (before.label !== after.label) return { risk: true, text: before.label + " → " + after.label };
  if (before.arrives !== after.arrives)
    return after.arrives
      ? { risk: false, text: after.label + " comes within reach" }
      : { risk: true, text: "You’d delay arrival at " + after.label };
  if (before.threat !== after.threat)
    return {
      risk: !!after.threat,
      text: after.threat ?? "Threat reduced on the next leg",
    };
  if (before.cost !== undefined && after.cost !== undefined && before.cost !== after.cost) {
    const risk = after.cost > before.cost;
    return { risk, text: (risk ? "Longer" : "Shorter") + " route to " + after.label };
  }
  if (
    before.path.length !== after.path.length ||
    before.path.some((p, i) => !samePoint(p, after.path[i]!))
  )
    return { risk: false, reroute: true, text: "Reroutes toward " + after.label };
  return;
}

export function routeChanges(live: LiveEncounter, at: Point) {
  if (!live.sceneContext?.evacuation && !live.sceneContext?.evidence) return [];
  const next = afterStop(live, at);
  return protectedPeople({ ...live, arena: battlefieldFor(live) })
    .flatMap(({ id }) => {
      const before = outlook(live, id),
        after = outlook(next, id);
      const delta = change(before, after);
      return delta ? [{ ...delta, before, after }] : [];
    })
    .sort((a, b) => Number(b.risk) - Number(a.risk));
}

export function protectivePositions(
  live: LiveEncounter,
  reach: ReachField,
  personId: string,
  targetId?: string,
) {
  const base = outlook(live, personId);
  const options = protectionStops(
    { ...live, arena: battlefieldFor(live) },
    reach,
    personId,
    targetId,
  ).map((stop) => {
    const after = outlook(afterStop(live, stop.at), personId);
    const delta = change(base, after);
    return { ...stop, after, delta };
  });
  const safe = options.filter((o) => !o.delta?.risk && !o.after.blocked);
  const pick = [
    safe.find((s) => s.delta && !s.delta.reroute),
    // A midpoint may use the whole Move. Offer the cheapest sightline
    // first so the player can step away after drawing attention.
    safe.filter((s) => s.clear || s.approach).sort((a, b) => a.cost - b.cost)[0],
    safe.find((s) => s.between),
    ...(!targetId ? [safe[0]] : []),
    options.find((s) => s.clear || s.approach || s.between),
  ];
  return [...new Set(pick)].filter((s) => !!s).slice(0, 2);
}

// Compare only these two activations against today's occupancy. Applying the
// guard's step before a faster civilian would incorrectly free a doorway.
export function forecastWin(
  live: LiveEncounter,
  check: NonNullable<ReturnType<typeof interventionPreview>>,
  method: Approach,
) {
  if (check.reason) return;
  const { target, person } = check;
  const { saved } = interventionEffect(live, check, method, true);
  const first = pickupRace(saved.state, target.id, person.id, false) === "enforcer first";
  const answer = first && answerChallenge({ ...saved, arena: battlefieldFor(saved) }, target.id);
  const path = answer ? answer.path : [];
  const snapshot = answer
    ? {
        ...saved,
        data: { ...saved.data, [target.id]: { ...saved.data[target.id]!, position: path.at(-1)! } },
      }
    : saved;
  const after = outlook(snapshot, person.id);
  return { first, path, after, delta: change(outlook(live, person.id), after) };
}
