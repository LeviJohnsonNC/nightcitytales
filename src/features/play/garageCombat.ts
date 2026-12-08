import {
  battlefieldFor,
  garageEnemyIntent,
  GARAGE_LOOKOUT,
  GARAGE_RAIDER,
  combatMoveSquares,
  shotObstacles,
  type Arena,
  type Point,
  type WeaponRangeType,
  type GarageEnemyIntent,
  garageHoldoutRefusal,
  garageHoldoutStatus,
  playerCombatant,
  standingGarageHostiles,
  type GarageCommand,
} from "@/engine";
import { saveLiveEncounter, type LiveEncounter } from "@/features/campaign/encounterState";
import { owesASave, snapshotFor, type CombatBundle } from "./combatOps";

export function garageActions(live: LiveEncounter, canAct: boolean) {
  const layout = battlefieldFor(live).environment?.garageHoldout;
  const player = playerCombatant(live.state);
  const data = player && live.data[player.id];
  if (!layout || !player || !data) return null;
  const status = garageHoldoutStatus(
    layout,
    data.garageRepairRounds ?? 0,
    standingGarageHostiles(live.state, live.data),
  );
  return {
    ...status,
    layout,
    player,
    data,
    refusal: (command: GarageCommand) =>
      garageHoldoutRefusal(
        {
          layout,
          position: data.position,
          ready: status.ready,
          canAct: canAct && player.hp > 0,
        },
        command,
      ),
  };
}

export type VisibleGaragePlan = GarageEnemyIntent & {
  id: string;
  name: string;
  lookout: boolean;
  at: Point;
};

export function visibleGaragePlans(
  arena: Arena,
  live: LiveEncounter,
  objective: ReturnType<typeof garageActions>,
) {
  if (!objective?.layout.lookout || live.state.status !== "active") return [];
  return live.state.order.flatMap((id): VisibleGaragePlan[] => {
    const actor = live.state.combatants[id];
    const data = live.data[id];
    const at = data?.position;
    if (
      !actor ||
      actor.defeated ||
      actor.side !== "hostile" ||
      !at ||
      (data.key !== GARAGE_LOOKOUT && data.key !== GARAGE_RAIDER) ||
      shotObstacles(arena, objective.data.position, at, live.cover).length > 0
    )
      return [];
    const plan = garageEnemyIntent({
      arena,
      cover: live.cover,
      layout: objective.layout,
      ready: objective.ready,
      key: data.key,
      from: at,
      rangeType: data.rangeType as WeaponRangeType | null,
      allowance: combatMoveSquares(data.move, actor.woundState),
      occupied: Object.values(live.state.combatants).flatMap((other) =>
        other.id !== id && !other.defeated && live.data[other.id]
          ? [live.data[other.id]!.position]
          : [],
      ),
    });
    return plan
      ? [{ ...plan, id, name: actor.name, lookout: data.key === GARAGE_LOOKOUT, at }]
      : [];
  });
}

export async function commitGarageExit(bundle: CombatBundle, command: GarageCommand) {
  const live = bundle.encounter;
  if (!live?.origin || live.state.status !== "active")
    throw new Error("The garage fight has ended.");
  const actions = garageActions(
    live,
    snapshotFor(bundle).turn.isPlayerTurn === true && !owesASave(bundle),
  );
  if (!actions) throw new Error("There is no garage exit here.");
  const refusal = actions.refusal(command);
  if (refusal) throw new Error(refusal);
  await saveLiveEncounter({
    ...live,
    state: { ...live.state, status: "resolved" },
    ...(command === "escaped"
      ? {
          data: { ...live.data, [actions.player.id]: { ...actions.data, garageEscaped: true } },
        }
      : {}),
  });
}
