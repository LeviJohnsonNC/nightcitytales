import {
  besideGridRect,
  extractionStatus,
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
import { spendTurn } from "./encounterModel";

function securityDoorAction(bundle: CombatBundle, requested?: SecurityDoorCommand) {
  const live = bundle.encounter;
  const frozen = live?.layout?.arena;
  const layout = frozen?.environment?.extraction;
  const door = frozen && officeSecurityDoor(frozen);
  if (!live?.origin || !frozen || !layout || !door) return null;
  const status = extractionStatus(layout, live.state, live.data);
  if (!status) return null;
  const { player, runner } = status;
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
    if (command === "close" && actors.some(({ at }) => rectContains(door.rect, at)))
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
  const before = officeExtractionGround(frozen, closed);
  const after = officeExtractionGround(frozen, command === "close");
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
      return layout.exits.map(({ squares }) => {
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
      routes: layout.exits.map(({ label }, i) => ({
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
      ...(status.standing
        ? [subject(status.contact.id, status.contact.name, status.escort.position)]
        : []),
    ],
  };
}

export async function commitOfficeSecurityDoor(
  bundle: CombatBundle,
  version: number,
  command: SecurityDoorCommand,
) {
  if (bundle.encounter?.version !== version) throw new EncounterChangedError();
  const action = securityDoorAction(bundle, command);
  if (!action || action.refusal)
    throw new Error(action?.refusal ?? "There is no security door here.");
  const { live, status } = action;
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
