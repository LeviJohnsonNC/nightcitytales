/** Pure helpers the tactical board draws and frames with (`CombatBoard.tsx`). */
import { battlefieldFor, playerCombatant, TILE_METRES, type Point, type Tile } from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";

export const points = (path: Point[]) => path.map((p) => `${p.x},${p.y}`).join(" ");
/** The four ground corners of one battlemat square, in metres. */
export const squareCorners = (tile: Tile): Point[] => {
  const x = tile.col * TILE_METRES,
    y = tile.row * TILE_METRES;
  return [
    { x, y },
    { x: x + TILE_METRES, y },
    { x: x + TILE_METRES, y: y + TILE_METRES },
    { x, y: y + TILE_METRES },
  ];
};

export function framingPoints(encounter: LiveEncounter | null) {
  if (!encounter) return [];
  const points = Object.values(encounter.state.combatants).flatMap((actor) =>
    !actor.defeated && encounter.data[actor.id] ? [encounter.data[actor.id]!.position] : [],
  );
  const arena = battlefieldFor(encounter);
  const evacuation = encounter.sceneContext?.evacuation;
  const office = encounter.sceneContext?.evidence;
  const objective = evacuation ?? office;
  if (objective) {
    for (const exit of objective.exits) points.push(...exit.squares);
    points.push(...objective.controls);
    if (office) points.push(...office.pickup);
  }
  const manifest = arena.environment?.manifest;
  if (manifest) points.push(...manifest.exit);
  const garage = arena.environment?.garageHoldout;
  if (garage) points.push(garage.mechanic, ...garage.board, ...garage.retreat);
  for (const exit of arena.environment?.extraction?.exits ?? []) points.push(...exit.squares);
  const player = playerCombatant(encounter.state);
  if (manifest && player && !encounter.data[player.id]?.manifestTakenRound) {
    const rack = arena.cover?.find((piece) => piece.id === manifest.rackId);
    if (rack) points.push({ x: rack.rect.x + 1, y: rack.rect.y + 1 });
  }
  return points;
}
