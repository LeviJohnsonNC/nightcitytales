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

/** How near somebody with no part in it has to be, out on a street, to be in the picture. */
const NEARBY = 8;
/** Where everybody worth framing is. Out in the open a crowd is scattered down the block,
 * and stepping back for all of it left the fight itself too small to follow. */
export function framedActors(encounter: LiveEncounter): Point[] {
  const here = Object.values(encounter.state.combatants).flatMap((actor) => {
    const at = encounter.data[actor.id]?.position;
    return !actor.defeated && at ? [{ actor, at }] : [];
  });
  const player = here.find(({ actor }) => actor.isPlayer);
  if (!player || !battlefieldFor(encounter).environment?.outdoors) return here.map(({ at }) => at);
  return here
    .filter(
      ({ actor, at }) =>
        actor.side !== "neutral" || Math.hypot(at.x - player.at.x, at.y - player.at.y) < NEARBY,
    )
    .map(({ at }) => at);
}

export function framingPoints(encounter: LiveEncounter | null) {
  if (!encounter) return [];
  const points = framedActors(encounter);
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
