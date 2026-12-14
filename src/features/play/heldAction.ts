import {
  battlefieldFor,
  BRAWLING_WEAPON,
  currentCombatant,
  distractionBreaksWatch,
  watchRisk,
  firstOpening,
  performAttack,
  playerCombatant,
  rangeMetres,
  seededRng,
  singleShotDV,
  chooseWatch,
  combatMoveSquares,
  watchingSquares,
  weaponProfile,
  type Point,
  type Watch,
  type WeaponRangeType,
} from "@/engine";
import { crewOpposition, crewRoute } from "./crewRoute";
import { LAST_CALL_LOOKOUT } from "@/engine/evacuationOpposition";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { attackEvent } from "@/features/campaign/combatLog";
import { othersStanding } from "./dispatchRoute";
import { evasionFor } from "./encounterModel";
import type { CombatFrame } from "./combatPlayback";
import { attackImpact } from "./combatBeat";

function sight(live: LiveEncounter, id: string) {
  const stats = live.data[id]!;
  return {
    arena: battlefieldFor(live),
    cover: live.cover,
    from: stats.position,
    rangeType: stats.rangeType as WeaponRangeType | null,
  };
}

/** This decision is made on the sentry's own turn, without a player route.
 * Give authored calls, witness responses and a contested pickup priority. */
export function declareWatch(live: LiveEncounter): Watch | null {
  const { state, data, sceneContext } = live;
  const actor = currentCombatant(state);
  const player = playerCombatant(state);
  if (
    !live.origin ||
    !actor ||
    actor.side !== "hostile" ||
    actor.hp <= 0 ||
    !player ||
    player.defeated ||
    player.hp <= 0 ||
    state.order.indexOf(player.id) <= state.activeIndex
  )
    return null;
  const guard = data[actor.id],
    runner = data[player.id];
  if (
    !runner ||
    !guard?.rangeType ||
    !guard.damageDice ||
    guard.watch ||
    Object.values(data).some((d) => d.watch?.round === state.round)
  )
    return null;
  const view = sight(live, actor.id);
  const rescue = sceneContext?.evacuation;
  const office = sceneContext?.evidence;
  const manifest = view.arena.environment?.manifest;
  const exits = (layout: { exits: { label: string; squares: Point[] }[] }) =>
    layout.exits.map((e) => ({ label: e.label, points: e.squares }));
  const objectives =
    rescue && guard.key === LAST_CALL_LOOKOUT && !runner.evacuationDecoy
      ? [
          ...(runner.evacuationSignal ? [] : [{ label: rescue.station, points: rescue.controls }]),
          ...exits(rescue),
        ]
      : office && !runner.dispatch
        ? [
            ...(runner.evidenceTakenRound
              ? []
              : [{ label: "Transfer desk", points: office.pickup }]),
            ...exits(office),
          ]
        : manifest
          ? [
              runner.manifestTakenRound
                ? { label: "Loading exit", points: manifest.exit }
                : { label: "Manifest rack", points: manifest.pickup },
            ]
          : [];
  const watch = chooseWatch(
    view,
    runner.position,
    combatMoveSquares(runner.move, player.woundState),
    othersStanding(live, player.id),
    objectives,
  );
  return watch ? { round: state.round, ...watch } : null;
}

export function activeWatch(live: LiveEncounter) {
  const player = playerCombatant(live.state);
  if (!live.origin || !player || player.defeated || live.state.status !== "active") return null;
  const runner = live.data[player.id];
  for (const id of live.state.order) {
    const actor = live.state.combatants[id],
      guard = live.data[id],
      watch = guard?.watch;
    if (
      !watch ||
      watch.spent ||
      watch.round !== live.state.round ||
      !guard.rangeType ||
      actor?.side !== "hostile" ||
      actor.hp <= 0 ||
      actor.defeated
    )
      continue;
    if (
      runner?.evacuationDecoy?.success ||
      distractionBreaksWatch(runner?.dispatch, id, live.state.round)
    )
      continue;
    const zone = watchingSquares(sight(live, id), watch);
    if (zone.length) return { actor, zone, label: watch.label };
  }
  return null;
}

type Movement = CombatFrame & { actorId: string; path: Point[] };

/** A route is already paid for. Resolve at the crossing, then finish the route.
 * Playback gets intermediate positions, persistence only gets the final one. */
export function releaseOnMove(
  move: Movement,
  campaignId: string,
  beatId: string | null,
  commandId?: string,
  submittedAt?: number,
) {
  const { live, actorId, path } = move;
  const { state, data } = live;
  const runner = state.combatants[actorId];
  const player = playerCombatant(state);
  if (
    !player ||
    !runner ||
    runner.defeated ||
    currentCombatant(state)?.id !== actorId ||
    path.length < 2
  )
    return;
  const held = !runner.isPlayer ? data[player.id]?.held : undefined;
  const guard = runner.isPlayer ? activeWatch(live) : null;
  if (
    !guard &&
    (!held || held.round !== state.round || held.targetId !== actorId || runner.side !== "hostile")
  )
    return;
  const actor = guard?.actor ?? player;
  const stats = data[actor.id]!;
  if (actor.defeated || actor.id === runner.id) return;
  const profile = held ? weaponProfile(held.weaponId, actor.body) : null;
  const view = sight(live, actor.id);
  if (profile) view.rangeType = profile.rangeType;
  const risk = guard ? watchRisk(path, guard.zone, actor, stats) : null;
  const index = held ? firstOpening(view, path, held.trigger) : (risk?.step ?? -1);
  if (index < 1) return;
  const at = path[index]!;
  const dv =
    risk?.dv ?? (view.rangeType ? singleShotDV(view.rangeType, rangeMetres(view.from, at)) : null);
  const weapon = profile?.name ?? stats.weaponName;
  const damageDice = profile?.damageDice ?? stats.damageDice;
  if (!damageDice || (dv === null && !profile?.melee)) return;
  // Board and typed Moves already carry a random UUID. A manual retry must
  // rebuild exactly the same command payload, including the roll.
  const rng = commandId ? seededRng(parseInt(commandId.slice(0, 8), 16)) : undefined;
  const result = performAttack(
    state,
    {
      attackerId: actor.id,
      targetId: actorId,
      damageDice,
      ...(submittedAt !== undefined ? { now: () => new Date(submittedAt) } : {}),
      statLabel: held?.statLabel ?? "REF",
      statValue: held?.statValue ?? actor.ref,
      skillLabel: held?.skillLabel ?? weapon,
      skillValue: held?.skillValue ?? stats.attackSkill,
      ...(dv === null
        ? {
            melee: {
              defense: evasionFor(runner, data[actorId]),
              halfArmor: profile?.itemId !== BRAWLING_WEAPON,
            },
          }
        : { dv }),
    },
    rng,
  );
  const ammo = held?.ammo;
  const event = attackEvent(campaignId, result, {
    encounterId: live.id,
    playerTarget: runner.isPlayer,
    attackerName: actor.name,
    playerAttack: actor.isPlayer,
    targetName: runner.name,
    weapon,
    beatId,
    reaction: { round: state.round, at },
    ...(result.targetWoundState ? { targetWoundState: result.targetWoundState } : {}),
    ...(ammo
      ? {
          ammo: {
            inventoryId: ammo.inventoryId,
            before: ammo.ammoLoaded + 1,
            after: ammo.ammoLoaded,
          },
        }
      : {}),
  });
  event.summary = `Held Action · ${actor.name} → ${runner.name} · ${event.summary}`;
  const updated = { ...stats };
  if (held) delete updated.held;
  if (guard) updated.watch = { ...stats.watch!, spent: true };
  const after = result.state.combatants[actorId]!;
  // A wound sustained during the mover's turn is checked at the NEXT turn start.
  const nextState =
    after.woundState === "mortal" && runner.woundState !== "mortal"
      ? {
          ...result.state,
          combatants: {
            ...result.state.combatants,
            [actorId]: { ...after, deathSaveRound: state.round },
          },
        }
      : result.state;
  const next = { ...live, state: nextState, data: { ...data, [actor.id]: updated } };
  const order = held && crewOpposition(live);
  const layout = live.sceneContext?.evacuation;
  const signal = data[player.id]?.evacuationSignal;
  const consequence = (() => {
    if (guard) return guard.actor.name + "’s watch is spent.";
    if (
      order &&
      order.enforcerId === actorId &&
      order.source === "lookout" &&
      order.phase !== "spent" &&
      !crewOpposition(next) &&
      layout &&
      signal
    ) {
      const clear = Object.values(state.combatants)
        .filter(
          (c) =>
            c.side === "neutral" &&
            crewRoute(live, c.id, layout, signal)?.race === "enforcer first" &&
            crewRoute(next, c.id, layout, signal),
        )
        .map((c) => c.name);
      return (
        "Interception stopped at " +
        order.label +
        "." +
        (clear.length ? " Route open for " + clear.join(", ") + "." : "")
      );
    }
    if (after.defeated || after.hp <= 0) return runner.name + " is down.";
    if (after.woundState !== runner.woundState)
      return runner.name + " is now " + after.woundState + ".";
    return "";
  })();
  if (consequence) event.summary += " " + consequence;
  const crossing = (snapshot: LiveEncounter) => ({
    ...snapshot,
    data: { ...snapshot.data, [actorId]: { ...data[actorId]!, position: at } },
  });
  const impact = attackImpact(result, runner.hp, after.hp);
  const line =
    `${actor.name} reacts to ${runner.name} · ${weapon} · ${impact}` +
    (consequence ? " · " + consequence : "");
  const more = index < path.length - 1;
  const frames: CombatFrame[] = [
    {
      ...move,
      live: crossing(live),
      path: path.slice(0, index + 1),
      ...(more ? { text: runner.name + " crosses into view." } : {}),
    },
    {
      live: crossing(next),
      kind: "attack",
      actorId: actor.id,
      targetId: actorId,
      targetHpBefore: runner.hp,
      hit: result.attack.hit,
      attackStyle: profile?.melee ? "melee" : "ranged",
      weaponRange: view.rangeType,
      impact,
      text: line,
      beat: { kind: "intercept", label: "Held Action", face: at },
    },
  ];
  if (more) frames.push({ ...move, live: next, path: path.slice(index) });
  return {
    live: next,
    frames,
    event,
    line,
    ammo: ammo ? { inventoryId: ammo.inventoryId, loaded: ammo.ammoLoaded } : null,
  };
}
