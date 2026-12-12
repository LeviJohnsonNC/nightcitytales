import {
  besideGridRect,
  extractionStatus,
  playerCombatant,
  officeExtractionGround,
  officeSecurityDoor,
  ONE_ACTION,
  reachableTiles,
  rectContains,
  shotObstacles,
  tileKey,
  tileOf,
  type Arena,
  type Point,
  type SecurityDoorCommand,
} from "@/engine";
import { EncounterChangedError, saveLiveEncounter } from "@/features/campaign/encounterState";
import { finishCombatAction, owesASave, snapshotFor, type CombatBundle } from "./combatOps";
import { publishCombatFrames } from "./combatPlayback";
import { spendSceneAction } from "./evidenceCombat";
import { spendTurn } from "./encounterModel";

function securityDoorAction(bundle: CombatBundle, requested?: SecurityDoorCommand) {
  const live = bundle.encounter;
  const frozen = live?.layout?.arena;
  const extraction = frozen?.environment?.extraction;
  const layout = extraction ?? live?.sceneContext?.evidence;
  const door = frozen && officeSecurityDoor(frozen, layout?.securityDoorZone);
  if (!live?.origin || !frozen || !layout || !door) return null;
  const escort = extraction && extractionStatus(extraction, live.state, live.data);
  const player = playerCombatant(live.state);
  const runner = player && live.data[player.id];
  if (!player || !runner || (extraction && !escort)) return null;
  const status = { player, runner, escort };
  const closed = runner.officeSecurityDoorClosed === true;
  const command = requested ?? (closed ? "open" : "close");
  const actors = Object.values(live.state.combatants).flatMap((actor) => {
    const at = live.data[actor.id]?.position;
    return !actor.defeated && at ? [{ actor, at }] : [];
  });
  const { turn } = snapshotFor(bundle);
  const refusal = (() => {
    if ((command === "close") === closed)
      return `The security door is already ${closed ? "closed" : "open"}.`;
    if (live.state.status !== "active" || !turn.isPlayerTurn || player.hp <= 0 || owesASave(bundle))
      return "Wait until you can act.";
    if (!besideGridRect(runner.position, door.rect)) return "Move beside the marked security door.";
    if (
      command === "close" &&
      Object.values(live.data).some(({ position }) => rectContains(door.rect, position))
    )
      return "Someone is in the doorway.";
    if (turn.actionUsed) return "Action spent. Operating the door costs one Action.";
    return null;
  })();
  return { live, frozen, layout, status, actors, command, closed, refusal };
}

export function officeSecurityDoorPreview(bundle: CombatBundle, requested?: SecurityDoorCommand) {
  const action = securityDoorAction(bundle, requested);
  if (!action) return null;
  const { live, frozen, layout, status, actors, command, closed, refusal } = action;
  const destinations =
    live.sceneContext?.evidence &&
    !status.runner.evidenceTakenRound &&
    !status.runner.dispatch?.handoff?.success
      ? [{ label: "Transfer desk", squares: live.sceneContext.evidence.pickup }, ...layout.exits]
      : layout.exits;
  const before = officeExtractionGround(frozen, closed, layout.securityDoorZone);
  const after = officeExtractionGround(frozen, command === "close", layout.securityDoorZone);
  const hostiles = actors.filter(({ actor }) => actor.side === "hostile");
  const subject = (id: string, name: string, at: Point) => {
    const occupied = actors.filter(({ actor }) => actor.id !== id).map(({ at }) => at);
    const routes = (arena: Arena) => {
      const field = reachableTiles({
        arena,
        cover: live.cover,
        from: tileOf(arena, at),
        allowance: Infinity,
        occupied,
      });
      return destinations.map(({ squares }) => {
        const cost = Math.min(
          ...squares.map((square) => field.get(tileKey(tileOf(arena, square)))?.cost ?? Infinity),
        );
        return Number.isFinite(cost) ? cost : null;
      });
    };
    const exposure = (arena: Arena) =>
      hostiles.filter(
        ({ at: hostile }) => shotObstacles(arena, hostile, at, live.cover).length === 0,
      ).length;
    const current = routes(before);
    const proposed = routes(after);
    return {
      id,
      name,
      exposure: hostiles.length ? { before: exposure(before), after: exposure(after) } : null,
      routes: destinations.map(({ label }, i) => ({
        label,
        before: current[i]!,
        after: proposed[i]!,
      })),
    };
  };
  return {
    command,
    refusal,
    subjects: [
      subject(status.player.id, "You", status.runner.position),
      ...(live.sceneContext?.evidence
        ? actors
            .filter(
              ({ actor }) => actor.side === "neutral" && live.data[actor.id]?.key === "dispatcher",
            )
            .map(({ actor, at }) => subject(actor.id, actor.name, at))
        : []),
      ...(status.escort?.standing
        ? [
            subject(
              status.escort.contact.id,
              status.escort.contact.name,
              status.escort.escort.position,
            ),
          ]
        : []),
    ],
  };
}

export async function commitOfficeSecurityDoor(
  bundle: CombatBundle,
  version: number,
  command: SecurityDoorCommand,
  commandId?: string,
) {
  if (bundle.encounter?.version !== version) throw new EncounterChangedError();
  const action = securityDoorAction(bundle, command);
  if (!action || action.refusal)
    throw new Error(action?.refusal ?? "There is no security door here.");
  const { live, status } = action;
  if (live.sceneContext?.evidence) {
    await spendSceneAction(bundle, live, command, commandId ?? crypto.randomUUID());
    return;
  }
  const { player, runner } = status;
  const data = { ...runner, turn: spendTurn(runner.turn, live.state.round, ONE_ACTION) };
  if (command === "close") data.officeSecurityDoorClosed = true;
  else delete data.officeSecurityDoorClosed;
  const saved = await saveLiveEncounter({ ...live, data: { ...live.data, [player.id]: data } });
  const text =
    command === "close" ? "You closed the security door." : "You opened the security door.";
  publishCombatFrames(bundle.campaign.id, [
    { live: saved, kind: "status", actorId: player.id, text },
  ]);
  await finishCombatAction(bundle, saved, bundle.beat?.id ?? null, [text]);
}
