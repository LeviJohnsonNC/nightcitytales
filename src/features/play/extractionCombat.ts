import {
  battlefieldFor,
  extractionStatus,
  extractionFollowPath,
  combatMoveSquares,
  shotObstacles,
  type ExtractionCommand,
  type Point,
} from "@/engine";
import { type LiveEncounter } from "@/features/campaign/encounterState";

export function extractionActions(live: LiveEncounter, canAct: boolean) {
  const arena = battlefieldFor(live);
  const layout = arena.environment?.extraction;
  if (!layout) return null;
  const status = extractionStatus(layout, live.state, live.data);
  if (!status) return null;
  const { player, contact, escort, exit, standing, adjacent, canLeaveTogether } = status;
  return {
    ...status,
    layout,
    refusal(command: ExtractionCommand) {
      if (!canAct || live.state.status !== "active" || player.hp <= 0) return "Wait for your turn.";
      switch (command) {
        case "follow":
          if (!standing) return `${contact.name} is down.`;
          if (escort.escortFollowing) return `${contact.name} is already following.`;
          return adjacent ? null : `Move beside ${contact.name} to ask them to follow.`;
        case "wait":
          if (!standing) return `${contact.name} is down.`;
          return escort.escortFollowing ? null : `${contact.name} is already waiting.`;
        case "leave-together":
          return canLeaveTogether ? null : `Reach an exit with ${contact.name} beside you.`;
        case "leave-alone":
          if (!exit) return "Reach a marked exit to leave.";
          return canLeaveTogether ? `${contact.name} is ready to leave with you.` : null;
      }
    },
    preview(toward: Point) {
      const occupied = Object.values(live.state.combatants).flatMap((actor) =>
        actor.id !== player.id && actor.id !== contact.id && !actor.defeated && live.data[actor.id]
          ? [live.data[actor.id]!.position]
          : [],
      );
      const path =
        standing && escort.escortFollowing
          ? extractionFollowPath({
              arena,
              cover: live.cover,
              from: escort.position,
              toward,
              occupied,
              squares: combatMoveSquares(escort.move, contact.woundState),
            })
          : [escort.position];
      const stop = path.at(-1)!;
      const exposed = Object.values(live.state.combatants).some((actor) => {
        const data = live.data[actor.id];
        return (
          actor.side === "hostile" &&
          !actor.defeated &&
          data &&
          shotObstacles(arena, stop, data.position, live.cover).length === 0
        );
      });
      return { path, exposed };
    },
  };
}
