/** Carry a confrontation from an ordinary Life scene onto a battlefield.
 *
 * The room, furniture and doors are the Adventure composer's. What differs is
 * who is there and where they stand: people already talking start within reach
 * of each other, and whoever was beside them is still beside them. */
import type { AuthoredScene } from "./authoredScene";
import { composeAdventureScene } from "./adventureScene";
import { rangeMetres, type Point } from "./battlefield";
import type { CombatGoal } from "./combatGoal";
import { shotObstacles } from "./cover";
import { centreOf, reachableTiles, tileOf } from "./grid";
import { readSceneManifest } from "./persistentScene";
import type { SceneContext, SceneFacts } from "./sceneFacts";
import type { Arena } from "./battlefield";

export type LifeConfrontation = {
  /** Campaign plus the pressure's own id. A reworded retry is the same scene. */
  identity: string;
  locationKey: string;
  recipe: NonNullable<SceneFacts["locationType"]>;
  /** The part of the recipe that stands in for the room they were in. */
  zone: string;
  label: string;
  narration: string;
  goal: CombatGoal;
  hostile: { id: string; name: string; threat: string };
  bystanders: { id: string; name: string }[];
  objects: SceneFacts["objects"];
  entrance: SceneFacts["entrances"][number];
};

/** Talking distance, in metres. Close enough for a conversation over music. */
const TALKING = { min: 4, max: 6 };
const BESIDE = { min: 4, max: 12 };
/** Nobody watching starts behind either of them, in metres off the line. */
const OUT_OF_THE_WAY = 3;
const offLine = (p: Point, a: Point, b: Point) =>
  Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / rangeMetres(a, b);

export function composeLifeConfrontation(input: LifeConfrontation): AuthoredScene {
  const scene = composeAdventureScene({
    identity: input.identity,
    locationKey: input.locationKey,
    name: input.label,
    facts: {
      locationType: input.recipe,
      label: input.label,
      crowd: "none",
      entities: input.bystanders.map((p) => ({ ...p, role: "patron" as const })),
      objects: input.objects,
      entrances: [input.entrance],
      relationships: [],
    },
    enemies: [{ key: input.hostile.id, name: input.hostile.name, profile: input.hostile.threat }],
  });
  if (!scene?.context) throw new Error("This room can’t be put on a battlefield.");
  const { arena } = scene.layout;
  const zones = arena.environment!.zones;
  const inside = (p: Point, kind: string) =>
    zones.some(
      (z) =>
        z.kind === kind &&
        p.x > z.rect.x &&
        p.x < z.rect.x + z.rect.width &&
        p.y > z.rect.y &&
        p.y < z.rect.y + z.rect.height,
    );
  const floor = [
    ...reachableTiles({
      arena,
      cover: {},
      from: tileOf(arena, arena.playerStart),
      allowance: 1000,
    }).keys(),
  ]
    .map((key) => {
      const [col, row] = key.split(",").map(Number);
      return centreOf({ col: col!, row: row! });
    })
    .filter((p) => inside(p, input.zone) && !inside(p, "doorway"))
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const clear = (a: Point, b: Point) => shotObstacles(arena, a, b, {}).length === 0;
  const between = (a: Point, b: Point, { min, max }: typeof TALKING) => {
    const metres = rangeMetres(a, b);
    return metres >= min && metres <= max && clear(a, b);
  };
  for (const player of floor)
    for (const hostile of floor) {
      if (!between(player, hostile, TALKING)) continue;
      const taken = [player, hostile];
      const placed = input.bystanders.map(() => {
        const spot = floor.find(
          (p) =>
            taken.every((o) => rangeMetres(p, o) >= BESIDE.min) &&
            offLine(p, player, hostile) >= OUT_OF_THE_WAY &&
            between(p, player, BESIDE) &&
            between(p, hostile, BESIDE),
        );
        if (spot) taken.push(spot);
        return spot;
      });
      if (placed.some((p) => !p)) continue;
      arena.playerStart = player;
      arena.hostileSlots = [hostile];
      scene.actors = scene.actors.map((actor) => ({
        ...actor,
        position:
          actor.id === input.hostile.id
            ? hostile
            : placed[input.bystanders.findIndex((b) => b.id === actor.id)]!,
      }));
      scene.anchor = "life-v1:" + input.identity;
      scene.narration = input.narration;
      scene.context.goal = input.goal;
      return readSceneManifest({ version: 1, scene });
    }
  throw new Error("There is no room here for the people involved.");
}

/** The way out the scene established. Leaving is the player's own choice, so
 * it exists only for fights that began in Life and only through a real door. */
export function confrontationExit(
  arena: Arena,
  context: SceneContext | undefined,
  origin: unknown,
  at: Point,
): { label: string; reached: boolean; metres: number } | null {
  const from = origin as {
    phase?: unknown;
    source?: { manifest?: { scene?: { anchor?: unknown } } };
  };
  const anchor = from?.source?.manifest?.scene?.anchor;
  if (from?.phase !== "life" || typeof anchor !== "string" || !anchor.startsWith("life-v1:"))
    return null;
  const entrance = context?.entrances[0];
  const zone = arena.environment?.zones.find((z) => z.id === entrance?.targetId);
  const label = context?.facts.entrances.find((e) => e.id === entrance?.id)?.label;
  if (!zone || !label) return null;
  const { rect } = zone;
  const dx = Math.max(rect.x - at.x, 0, at.x - rect.x - rect.width);
  const dy = Math.max(rect.y - at.y, 0, at.y - rect.y - rect.height);
  // In the doorway, or on a square that touches it.
  return { label, reached: dx + dy <= 1, metres: Math.round(dx + dy) };
}
