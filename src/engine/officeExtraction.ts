import type { Arena, Point } from "./battlefield";
import type { CoverDamage } from "./cover";
import type { EncounterState } from "./encounter";
import { playerCombatant } from "./encounter";
import {
  blockedTiles,
  centreOf,
  pathTo,
  reachableTiles,
  samePoint,
  tileKey,
  tileOf,
  TILE_METRES,
} from "./grid";

export const EXTRACTION_CONTACT = "extraction_contact";
export const OFFICE_SECURITY_DOOR = { id: "office_security_door", label: "Security door" } as const;

export type ExtractionExit = { label: string; squares: Point[] };
export type ExtractionMeeting = "work" | "service";
export type ExtractionLayout = {
  exits: ExtractionExit[];
  meeting?: ExtractionMeeting;
  securityDoorZone?: string;
};
export type SecurityDoorCommand = "close" | "open";
export type ExtractionCommand = "follow" | "wait" | "leave-together" | "leave-alone";
export type ExtractionOutcome = "escaped" | "withdrew" | "defeated";

export function readExtractionLayout(value: unknown, arena: Arena): ExtractionLayout {
  const exits = (value as { exits?: unknown } | null)?.exits;
  const blocked = blockedTiles(arena, {});
  const seen = new Set<string>();
  if (!Array.isArray(exits) || !exits.length || exits.length > 4)
    throw new Error("Invalid saved extraction exits.");
  const meeting = (value as { meeting?: unknown }).meeting;
  if (meeting !== undefined && meeting !== "work" && meeting !== "service")
    throw new Error("Invalid saved extraction meeting point.");
  const securityDoorZone = (value as { securityDoorZone?: unknown }).securityDoorZone;
  if (securityDoorZone !== undefined) {
    const environment = arena.environment;
    if (
      typeof securityDoorZone !== "string" ||
      environment?.recipe !== "office" ||
      !environment.interior?.connections.some(
        ({ zoneId, from, to }) =>
          zoneId === securityDoorZone &&
          to !== "outside" &&
          (from === "service" || to === "service"),
      )
    )
      throw new Error("Invalid saved extraction security door.");
  }
  return {
    ...(meeting ? { meeting } : {}),
    ...(typeof securityDoorZone === "string" ? { securityDoorZone } : {}),
    exits: exits.map((exit: { label?: unknown; squares?: unknown } | null) => {
      if (
        typeof exit?.label !== "string" ||
        !exit.label.trim() ||
        exit.label.length > 80 ||
        !Array.isArray(exit.squares) ||
        !exit.squares.length ||
        exit.squares.length > 8
      )
        throw new Error("Invalid saved extraction exit.");
      return {
        label: exit.label,
        squares: exit.squares.map((point: Point | null) => {
          if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y))
            throw new Error("Invalid saved extraction square.");
          const tile = tileOf(arena, point);
          const key = tileKey(tile);
          if (!samePoint(centreOf(tile), point) || blocked.has(key) || seen.has(key))
            throw new Error("Invalid saved extraction square.");
          seen.add(key);
          return centreOf(tile);
        }),
      };
    }),
  };
}

export function officeSecurityDoorIntent(input: string): SecurityDoorCommand | null {
  const match = /^(close|shut|open|reopen) (?:the )?security door[.!]*$/i.exec(input.trim());
  if (!match) return null;
  return /^(close|shut)$/i.test(match[1]!) ? "close" : "open";
}

export function officeSecurityDoor(
  arena: Arena,
  zoneId = arena.environment?.extraction?.securityDoorZone,
) {
  const environment = arena.environment;
  return environment?.zones.find((zone) => zone.id === zoneId);
}

/** A closed door uses the same collision and sightline rules as the walls around it. */
export function officeExtractionGround(arena: Arena, doorClosed: boolean, zoneId?: string): Arena {
  const environment = arena.environment;
  if (!doorClosed || !environment) return arena;
  const door = officeSecurityDoor(arena, zoneId);
  if (!door) return arena;
  return {
    ...arena,
    environment: {
      ...environment,
      structures: [
        ...environment.structures,
        {
          ...OFFICE_SECURITY_DOOR,
          rect: door.rect,
          height: TILE_METRES,
          style: "interior-wall",
          blocksMovement: true,
          blocksShots: true,
        },
      ],
    },
  };
}

export function extractionAdjacent(a: Point, b: Point) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === TILE_METRES;
}

/** Only the contact moves. Route through terrain and standing actors using their current MOVE. */
export function extractionFollowPath(input: {
  arena: Arena;
  cover: CoverDamage;
  from: Point;
  toward: Point;
  squares: number;
  occupied: Point[];
}) {
  const { arena, from, toward } = input;
  if (extractionAdjacent(from, toward)) return [from];
  const start = tileOf(arena, from);
  const field = reachableTiles({
    ...input,
    from: start,
    allowance: Infinity,
    occupied: [...input.occupied, toward],
  });
  // Find the best reachable square beside the player before cutting the route
  // to this turn's budget. A wall can make the closest-looking tile a dead end.
  const nearPlayer = [...field.values()].filter(({ tile }) =>
    extractionAdjacent(centreOf(tile), toward),
  );
  const dest = nearPlayer.reduce<(typeof nearPlayer)[number] | undefined>(
    (best, candidate) => (!best || candidate.cost < best.cost ? candidate : best),
    undefined,
  );
  const route = dest && pathTo(field, dest.tile);
  return (route ?? [start])
    .filter((tile) => field.get(tileKey(tile))!.cost <= input.squares)
    .map(centreOf);
}

type ExtractionActorData = { key: string; position: Point; escortFollowing?: true };
export function extractionStatus<T extends ExtractionActorData>(
  layout: ExtractionLayout,
  state: EncounterState,
  data: Record<string, T>,
) {
  const player = playerCombatant(state);
  const contact = Object.values(state.combatants).find(
    (actor) => data[actor.id]?.key === EXTRACTION_CONTACT,
  );
  const runner = player && data[player.id];
  const escort = contact && data[contact.id];
  if (!player || !contact || !runner || !escort) return null;

  const exit = layout.exits.find(({ squares }) =>
    squares.some((square) => samePoint(square, runner.position)),
  );
  const adjacent = extractionAdjacent(runner.position, escort.position);
  const standing = !contact.defeated && contact.hp > 0;
  return {
    player,
    runner,
    contact,
    escort,
    standing,
    exit,
    adjacent,
    canLeaveTogether: !!exit && standing && !!escort.escortFollowing && adjacent,
  };
}
