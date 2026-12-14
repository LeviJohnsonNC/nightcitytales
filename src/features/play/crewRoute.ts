import {
  battlefieldFor,
  crewStatus,
  playerCombatant,
  combatMoveSquares,
  evacuationPath,
  onSquare,
  type EvacuationLayout,
  type Signal,
} from "@/engine";
import {
  LAST_CALL_ENFORCER,
  LAST_CALL_LOOKOUT,
  observeCrewMove,
  canReport,
  reportSighting,
  pickupAt,
  pickupRace,
  type Pickup,
} from "@/engine/evacuationOpposition";
import type { ContactChoice } from "@/engine/closeContact";
import type { LiveEncounter } from "@/features/campaign/encounterState";

export function rescueOpponent(live: LiveEncounter, key: string) {
  return Object.values(live.state.combatants).find(
    (a) => a.side === "hostile" && !a.defeated && a.hp > 0 && live.data[a.id]?.key === key,
  );
}

/** Read the same order in the HUD and on initiative. Dropping the enforcer
 * frees the pickup immediately, including the gap before its next turn. */
export function crewOpposition(live: LiveEncounter | null | undefined) {
  const layout = live?.sceneContext?.evacuation;
  if (!live || !layout) return null;
  const enforcer = rescueOpponent(live, LAST_CALL_ENFORCER);
  if (!enforcer) return null;
  const stats = live.data[enforcer.id]!;
  const order = stats.intercept;
  if (!order) return null;
  const pickup = pickupAt(layout, order.target);
  if (order.phase === "contesting" && !onSquare(pickup.squares, stats.position)) return null;
  return { ...order, enforcerId: enforcer.id, label: pickup.label };
}

/** Forecast only the immediate change. A crew member still takes their
 * own turn, and a newly open pickup is no guarantee of safe arrival. */
export function contactRoute(live: LiveEncounter, choice: ContactChoice) {
  const layout = live.sceneContext?.evacuation;
  if (!layout) return;
  const { kind, targetId, to } = choice;
  const person = live.data[targetId];
  if (!person) return;
  const order = crewOpposition(live);
  if (order?.source === "lookout" && order.phase !== "spent" && order.enforcerId === targetId) {
    const dislodged =
      kind === "shove" &&
      to &&
      order.phase === "contesting" &&
      !onSquare(pickupAt(layout, order.target).squares, to);
    if (kind === "grab" || kind === "restrain" || kind === "yield" || dislodged)
      return { stop: true, text: "Interception at " + order.label + " called off." };
  }
  const actor = playerCombatant(live.state);
  const signal = actor && live.data[actor.id]?.evacuationSignal;
  if (kind !== "assist" || !to || !signal || live.state.combatants[targetId]?.side !== "neutral")
    return;
  const after = { ...live, data: { ...live.data, [targetId]: { ...person, position: to } } };
  const route = crewRoute(after, targetId, layout, signal);
  if (!route) return { stop: false, text: "No open route to the signaled pickup from there." };
  return {
    stop: false,
    text:
      route.label +
      " · " +
      (route.race === "enforcer first"
        ? "enforcer acts first"
        : route.arrives
          ? "in reach next turn"
          : "more than one Move away") +
      ".",
  };
}

/** Re-evaluate occupancy at each initiative slot, including the player's stop. */
export function crewRoute(
  live: LiveEncounter,
  id: string,
  layout: EvacuationLayout,
  signal: Signal,
) {
  const actor = live.state.combatants[id];
  const person = live.data[id];
  if (!actor || !person || actor.defeated || actor.hp <= 0 || actor.side !== "neutral") return null;
  const others = Object.values(live.state.combatants).filter(
    (a) => a.id !== id && !a.defeated && live.data[a.id],
  );
  const order = crewOpposition(live);
  const arena = battlefieldFor(live);
  const route = evacuationPath({
    layout,
    signal,
    arena,
    ...(order?.phase === "contesting" ? { contested: order.target } : {}),
    from: person.position,
    cover: live.cover,
    allowance: combatMoveSquares(person.move, actor.woundState),
    occupied: others.map((a) => live.data[a.id]!.position),
    hostiles: others.filter((a) => a.side === "hostile").map((a) => live.data[a.id]!.position),
  });
  if (!route) return null;
  const lookout =
    canReport(order) &&
    rescueOpponent(live, LAST_CALL_ENFORCER) &&
    rescueOpponent(live, LAST_CALL_LOOKOUT);
  const sighting = lookout
    ? observeCrewMove({
        layout,
        arena,
        cover: live.cover,
        lookout: live.data[lookout.id]!.position,
        path: route.path,
      })
    : null;
  const race =
    order?.source === "lookout" && order.phase === "warned" && order.label === route.label
      ? pickupRace(live.state, order.enforcerId, id, route.arrives)
      : null;
  const lookoutRisk = reportSighting(order, sighting)?.target ?? null;
  return { ...route, sighting, lookoutRisk, race };
}

/** Recheck actual occupancy on each guarding turn. Even one worker pinned
 * away from the fallback makes a sustained hold unfair. */
export function alternativeOpen(live: LiveEncounter, layout: EvacuationLayout, held: Pickup) {
  const other = held === "primary" ? "secondary" : "primary";
  return Object.values(live.state.combatants).every(
    (c) =>
      c.side !== "neutral" || c.defeated || c.hp <= 0 || !!crewRoute(live, c.id, layout, other),
  );
}

/** Before a first call, favor the pickup that is reachable by more people.
 * Never silently redirect an explicit preview or a saved command. */
export function crewPreview(live: LiveEncounter | null | undefined, preview: Signal | null) {
  const layout = live?.sceneContext?.evacuation;
  if (!layout || !live)
    return { activeSignal: undefined, selectedSignal: "primary" as const, plans: [] };
  const crew = crewStatus(layout, Object.values(live.state.combatants), live.data);
  const player = playerCombatant(live.state);
  const activeSignal = player ? live.data[player.id]?.evacuationSignal : undefined;
  const selected = preview ?? activeSignal;
  const plan = (signal: Signal) => ({
    activeSignal,
    selectedSignal: signal,
    plans: crew.map((person) =>
      person.actorId ? crewRoute(live, person.actorId, layout, signal) : null,
    ),
  });
  const first = plan(selected ?? "primary");
  if (selected || first.plans.every(Boolean)) return first;
  const other = plan("secondary");
  return other.plans.filter(Boolean).length > first.plans.filter(Boolean).length ? other : first;
}
