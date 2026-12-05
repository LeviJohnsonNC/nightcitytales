import {
  battlefieldFor,
  centreOf,
  manifestAction,
  ONE_ACTION,
  pathTo,
  playerCombatant,
  reachableTiles,
  tileOf,
  type ManifestCommand,
  type Point,
} from "@/engine";
import { saveLiveEncounter, type LiveEncounter } from "@/features/campaign/encounterState";
import { finishCombatAction, owesASave, snapshotFor, type CombatBundle } from "./combatOps";
import { spendTurn } from "./encounterModel";

export function manifestActions(live: LiveEncounter, canAct: boolean, actionReady: boolean) {
  const layout = battlefieldFor(live).environment?.manifest;
  const player = playerCombatant(live.state);
  const data = player && live.data[player.id];
  if (!layout || !player || !data) return null;
  const taken = !!data.manifestTakenRound;
  const uncontested = !Object.values(live.state.combatants).some(
    (actor) => actor.side === "hostile" && !actor.defeated,
  );
  const input = {
    layout,
    at: data.position,
    taken,
    uncontested,
    actionReady,
    canAct: canAct && player.hp > 0,
  };
  return {
    ...input,
    player,
    data,
    refusal: (command: ManifestCommand) => manifestAction(input, command),
  };
}

export async function commitManifest(bundle: CombatBundle, command: ManifestCommand) {
  const live = bundle.encounter;
  if (!live?.origin || live.state.status !== "active")
    throw new Error("The warehouse has already closed.");
  const capability = snapshotFor(bundle);
  const actions = manifestActions(
    live,
    capability.turn.isPlayerTurn === true && !owesASave(bundle),
    !capability.turn.actionUsed,
  );
  if (!actions) throw new Error("There is no manifest here.");
  const refusal = actions.refusal(command);
  if (refusal) throw new Error(refusal);
  const { data, player, taken, layout } = actions;
  let position = data.position;
  let pickup = command === "pickup";
  if (command === "finish") {
    const arena = battlefieldFor(live);
    const occupied = Object.values(live.state.combatants).flatMap((actor) =>
      actor.id !== player.id && !actor.defeated ? [live.data[actor.id]!.position] : [],
    );
    const reach = (from: Point, points: Point[]) => {
      const field = reachableTiles({
        arena,
        cover: live.cover,
        from: tileOf(arena, from),
        allowance: 1000,
        occupied,
      });
      return points.find((point) => pathTo(field, tileOf(arena, point)));
    };
    const rack = taken ? data.position : reach(data.position, layout.pickup);
    const exit = rack && reach(rack, layout.exit);
    if (!exit) throw new Error("There is no clear route through the warehouse.");
    position = centreOf(tileOf(arena, exit));
    pickup = !taken;
  }
  const saved = await saveLiveEncounter({
    ...live,
    state: command === "pickup" ? live.state : { ...live.state, status: "resolved" },
    data: {
      ...live.data,
      [player.id]: {
        ...data,
        position,
        ...(pickup
          ? {
              manifestTakenRound: live.state.round,
              ...(command === "pickup"
                ? { turn: spendTurn(data.turn, live.state.round, ONE_ACTION) }
                : {}),
            }
          : {}),
      },
    },
  });
  if (command === "pickup" && !actions.uncontested)
    await finishCombatAction(bundle, saved, bundle.beat?.id ?? null);
}
