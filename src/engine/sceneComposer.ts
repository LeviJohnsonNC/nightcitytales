import {
  compositionSelection,
  compositionChoice,
  type CompositionRequirements,
} from "./sceneComposition";
import {
  compactIntersectionPrototype,
  openEntranceCourt,
  buildOccupiedCorner,
  addStreetWorkClusters,
  addPavementMarkets,
  addRepairLofts,
  addShopLamp,
  exchangeNorthFrontages,
} from "./intersectionPrograms";
/** Bounded cluster placement over semantic parcels. No model calls, free-cell scattering or retries. */
import type { Arena, Point, Rect } from "./battlefield";
import { placeSceneClusters, type Slot } from "./sceneClusters";
import { snapshotBattlefield } from "./battlefieldSnapshot";
import { reachableTiles, tileKey, tileOf } from "./grid";
import type { AuthoredScene, SceneActor } from "./authoredScene";
import { composeResidential } from "./residentialRecipe";
import { composeInterior, type SaidThings } from "./interiorRecipes";
import { PLAN_RECIPE, type RoomPlanKey } from "./roomPlans";
import { threatFor } from "./threats";
import {
  addEntranceSurrounds,
  type SceneEnvironment,
  type SceneZone,
  type ZoneKind,
  type SceneStructure,
} from "./sceneEnvironment";

const rect = (x: number, y: number, width: number, height: number): Rect => ({
  x,
  y,
  width,
  height,
});
const zone = (id: string, kind: ZoneKind, r: Rect, axis: "x" | "y" = "y"): SceneZone => ({
  id,
  kind,
  rect: r,
  axis,
});
function recipe(kind: SceneEnvironment["recipe"], variant: number) {
  const left = [10, 10, 8][variant]!;
  const right = 32 - left;
  const pocket = [12, 16, 8][variant]!;
  if (kind === "intersection") return intersectionPlan(variant);
  return {
    zones: [
      zone("passage", "alley", rect(left, -8, right - left, 48)),
      zone("west-service", "loading", rect(left, 0, 4, 32)),
      zone("east-service", "loading", rect(right - 4, 0, 4, 32)),
      zone("service-court", "loading", rect(0, pocket, left, 6), "x"),
      zone("through-passage", "aisle", rect(14, 0, 4, 32)),
      {
        ...zone("court-handling", "aisle", rect(0, pocket, left, 2), "x"),
        floorUse: "handling" as const,
      },
    ],
    structures: [
      rect(-8, -8, left + 8, pocket + 8),
      rect(-8, pocket + 6, left + 8, 34 - pocket),
      rect(right, -8, 40 - right, 26),
      rect(right, 18, 40 - right, 22),
    ],
    entrances: [
      { structureId: "building_0", position: { x: left + 1, y: 1 } },
      { structureId: "building_1", position: { x: left + 1, y: 23 } },
      { structureId: "building_2", position: { x: right - 1, y: 3 } },
      { structureId: "building_3", position: { x: right - 1, y: 23 } },
    ],
    slots: [
      {
        id: "court_delivery",
        kind: "workshop_delivery",
        zone: "service-court",
        at: { x: 0, y: pocket + 2 },
        required: true,
      },
      {
        id: "delivery_north",
        kind: "workshop_delivery",
        zone: "west-service",
        at: { x: left, y: 2 },
        required: true,
      },
      {
        id: "waste_south",
        kind: "workshop_service",
        zone: "west-service",
        at: { x: left, y: 24 },
        required: true,
      },
      {
        id: "service_east",
        kind: "workshop_service",
        zone: "east-service",
        at: { x: right - 4, y: 12 },
        required: true,
      },
      { id: "alley_lights", kind: "frontage", zone: "west-service", at: { x: left, y: 12 } },
      { id: "delivery_south", kind: "loading", zone: "east-service", at: { x: right - 4, y: 24 } },
    ] as Slot[],
    player: { x: 17, y: 29 },
    actors: [
      { x: left + 7, y: 7 },
      { x: right - 3, y: 9 },
      { x: left + 5, y: 19 },
      { x: left + 5, y: 21 },
    ],
  };
}

/** A compact local street section: 4m travel + two 2m curb lanes,
 * crossing a 6m street. Frontage, through-walks and landings are sized together. */
function intersectionPlan(variant: number) {
  const crossing = [14, 12, 16][variant]!;
  return {
    zones: [
      zone("street", "road", rect(12, -16, 8, 64)),
      zone("cross-street", "road", rect(-16, crossing, 64, 6), "x"),
      zone("junction", "intersection", rect(12, crossing, 8, 6)),
      zone("west-walk", "sidewalk", rect(8, -16, 4, crossing + 16)),
      zone("east-walk", "sidewalk", rect(20, -16, 4, crossing + 16)),
      zone("south-west-walk", "sidewalk", rect(8, crossing + 6, 4, 42 - crossing)),
      zone("south-east-walk", "sidewalk", rect(20, crossing + 6, 4, 42 - crossing)),
      zone("north-west-front", "sidewalk", rect(-16, crossing - 4, 24, 4), "x"),
      zone("north-east-front", "sidewalk", rect(24, crossing - 4, 24, 4), "x"),
      zone("south-west-front", "sidewalk", rect(-16, crossing + 6, 24, 4), "x"),
      zone("south-east-front", "sidewalk", rect(24, crossing + 6, 24, 6), "x"),
      zone("service-court", "loading", rect(2, crossing + 10, 6, 10)),
      zone("north-crossing", "crosswalk", rect(12, crossing - 2, 8, 2), "x"),
      zone("south-crossing", "crosswalk", rect(12, crossing + 6, 8, 2), "x"),
      zone("west-crossing", "crosswalk", rect(10, crossing, 2, 6)),
      zone("east-crossing", "crosswalk", rect(20, crossing, 2, 6)),
      // Saved reservations protect the network during every furnishing pass.
      zone("walk-west-north", "aisle", rect(10, -8, 2, crossing + 8)),
      zone("walk-east-north", "aisle", rect(20, -8, 2, crossing + 8)),
      zone("walk-west-south", "aisle", rect(10, crossing + 6, 2, 34 - crossing)),
      zone("walk-east-south", "aisle", rect(20, crossing + 6, 2, 34 - crossing)),
      zone("walk-north", "aisle", rect(-8, crossing - 2, 48, 2), "x"),
      zone("walk-south", "aisle", rect(-8, crossing + 6, 48, 2), "x"),
      zone("service-lane", "alley", rect(6, crossing + 20, 2, 28 - crossing)),
      zone("service-access", "aisle", rect(6, crossing + 10, 2, 38 - crossing)),
      zone("travel-lane", "aisle", rect(14, -8, 4, 48)),
      zone("shop-approach", "aisle", rect(8, 6, 4, 2), "x"),
      { ...zone("housing-approach", "aisle", rect(20, 6, 4, 2), "x"), floorUse: "entry" as const },
      zone("loading-mouth", "aisle", rect(2, crossing + 8, 6, 2), "x"),
      zone("workshop-approach", "aisle", rect(0, crossing + 6, 2, 4)),
      {
        ...zone("utility-approach", "aisle", rect(26, crossing + 6, 2, 6)),
        floorUse: "entry" as const,
      },
      // Customer forecourt stays on the facade side of the separate 2m through-walk.
      { ...zone("shop-customers", "aisle", rect(8, 4, 2, 4)), floorUse: "forecourt" as const },
      {
        ...zone("workshop-handling", "aisle", rect(4, crossing + 10, 4, 6)),
        floorUse: "handling" as const,
      },
      {
        ...zone("workshop-unloading", "aisle", rect(0, crossing + 8, 8, 2), "x"),
        floorUse: "handling" as const,
      },
    ],
    structures: [
      rect(-16, -16, 24, crossing + 12),
      rect(24, -16, 24, crossing + 12),
      rect(-16, crossing + 10, 24, 38 - crossing),
      rect(24, crossing + 12, 24, 10),
    ],
    entrances: [
      { structureId: "building_0", position: { x: 9, y: 7 } },
      { structureId: "building_1", position: { x: 23, y: 7 } },
      { structureId: "building_2", position: { x: 1, y: crossing + 9 } },
      { structureId: "building_3", position: { x: 27, y: crossing + 11 } },
    ],
    slots: [
      {
        id: "thorton",
        label: "Olive-drab Thorton cruiser",
        kind: "parking",
        zone: "street",
        at: { x: 18, y: 2 },
        required: true,
      },
      { id: "curb_north", kind: "parking", zone: "street", at: { x: 18, y: 26 }, required: true },
      { id: "curb_south", kind: "parking", zone: "street", at: { x: 12, y: 26 }, required: true },
      { id: "curb_west", kind: "parking", zone: "street", at: { x: 12, y: 2 } },
      {
        id: "broth_cart",
        label: "Broth cart",
        kind: "vendor_stall",
        zone: "west-walk",
        at: { x: 8, y: 2 },
        required: true,
      },
      {
        id: "housing_entry",
        kind: "residential_entry",
        zone: "east-walk",
        at: { x: 22, y: 6 },
        required: true,
      },
      {
        id: "utility_waiting",
        kind: "frontage_waiting",
        zone: "south-east-front",
        axis: "y",
        at: { x: 28, y: crossing + 8 },
        required: true,
      },
      { id: "shop_south", kind: "frontage", zone: "south-east-walk", at: { x: 22, y: 26 } },
      {
        id: "deliveries",
        kind: "workshop_delivery",
        zone: "service-court",
        at: { x: 2, y: crossing + 10 },
        required: true,
      },
    ] as Slot[],
    player: { x: 17, y: crossing + 7 },
    actors: [
      { x: 21, y: 3 },
      { x: 21, y: 27 },
      { x: 9, y: crossing - 1 },
      { x: 11, y: crossing - 1 },
    ],
  };
}

/** Distinct corner programmes: attached shops, housing, loading court and utility frontage. */
function intersectionStructures(footprints: Rect[], seed: number): SceneStructure[] {
  const [shops, housing, loading, utility] = footprints as [Rect, Rect, Rect, Rect];
  const structures: SceneStructure[] = [];
  const add = (
    id: string,
    label: string,
    rect: Rect,
    height: number,
    style: SceneStructure["style"],
  ) => structures.push({ id, label, rect, height, style, blocksMovement: true, blocksShots: true });
  // Three attached, low shop units form one street wall with stepped rear depths.
  add("building_0_rear", "Attached shop row continuing off-map", rect(-16, -16, 24, 14), 4, "shop");
  add("building_0_middle", "Narrow attached shop", rect(-10, -2, 18, 6), 3.5, "shop");
  add(
    "building_0",
    "Corner shop and vendor frontage",
    rect(-12, 4, 20, shops.y + shops.height - 4),
    4,
    "shop",
  );
  // A tall setback block and low street-facing annex make an L-shaped footprint.
  add(
    "building_1_block",
    "Housing block continuing beyond the scene",
    rect(28, housing.y, 20, housing.height),
    9 + (seed % 2),
    "residential",
  );
  add(
    "building_1",
    "Low mixed-use entrance annex",
    rect(24, 2, 4, housing.y + housing.height - 2),
    3,
    "shop",
  );
  // The yard opens toward the street. Its east access continues past the rear wing.
  add(
    "building_2",
    "Workshop beside open service court",
    rect(loading.x, loading.y, 18, loading.height),
    3,
    "workshop",
  );
  add(
    "building_2_rear",
    "Workshop rear return",
    rect(2, loading.y + 10, 4, loading.height - 10),
    3,
    "warehouse",
  );
  // A single broad, low shed behind a forecourt: no second apartment-like block.
  add(
    "building_3",
    "Setback low utility building",
    rect(26, utility.y, 22, utility.height),
    2.5,
    "workshop",
  );
  // A permeable side boundary frames the six-metre front loading mouth.
  // The protected rear service lane remains inside it, with an open rear end.
  structures.push({
    id: "service-court-fence",
    label: "Service court mesh fence · movement only, no cover",
    rect: rect(8.75, loading.y, 0.5, 10),
    height: 2,
    style: "mesh-fence",
    blocksMovement: true,
    blocksShots: false,
  });
  // Architectural cues are owned by their facade and remain above the walking plane.
  structures.find((s) => s.id === "building_0")!.attachments = [
    {
      id: "shop-canopy",
      kind: "awning",
      edge: "east",
      offset: 0,
      span: 4,
      projection: 1.5,
      height: 2.7,
    },
  ];
  structures.find((s) => s.id === "building_1")!.attachments = [
    {
      id: "housing-portal",
      kind: "entry-surround",
      edge: "west",
      offset: 4,
      span: 2,
      projection: 0.2,
      height: 2.5,
    },
  ];
  structures.find((s) => s.id === "building_3")!.attachments = [
    {
      id: "retail-header",
      kind: "retail-fascia",
      edge: "north",
      offset: 0,
      span: 6,
      projection: 0.25,
      height: 2.2,
    },
  ];
  structures.find((s) => s.id === "building_2")!.attachments = [
    {
      id: "workshop-portal",
      kind: "service-surround",
      edge: "north",
      offset: 16,
      span: 2,
      projection: 0.2,
      height: 2.5,
    },
  ];
  return structures;
}

/** An ordinary room: a bar without a dance floor and the like. */
export const composeRoomPlan = (
  key: RoomPlanKey,
  seed: number,
  said?: SaidThings,
): AuthoredScene => composeInterior(PLAN_RECIPE[key], seed, key, said);

export function composeScene(
  kind: SceneEnvironment["recipe"],
  seed = 1,
  requirements: CompositionRequirements = {},
): AuthoredScene {
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295)
    throw new Error("Invalid scene seed.");
  if (kind === "residential") return composeResidential(seed);
  if (kind === "office" || kind === "nightclub" || kind === "warehouse" || kind === "garage")
    return composeInterior(kind, seed);
  const selection = compositionSelection(kind, seed, requirements);
  const variant = selection?.family ?? (seed + 2) % 3;
  const refined = !(seed >= 1 && seed <= 3);
  // Revision 15 adds street work clusters; v14 connects the market canopy; revision 13 builds the occupied seed-8 corner and passage; v12 opens its
  // housing court and v11 narrows its streets. V10 adds
  // market rows; revision 9 partitions the repair parcel into stepped blocks.
  // Seeds 1-3 and all previously saved snapshots keep their original geometry.
  const revision = refined ? (kind === "intersection" ? (seed === 8 ? 15 : 10) : 7) : 5;
  const plan = recipe(kind, variant);
  if (refined && kind === "alley" && variant === 1) {
    // Two opposed service courts turn a pocket shift into a cross-yard organization.
    const right = plan.structures[2]!.x;
    plan.structures[2] = rect(right, -8, 40 - right, 20);
    plan.structures[3] = rect(right, 22, 40 - right, 18);
    plan.zones.push(zone("east-court", "loading", rect(right, 12, 8, 10)));
    plan.zones.push({
      ...zone("east-court-handling", "aisle", rect(right, 12, 8, 2), "x"),
      floorUse: "handling",
    });
    const group = plan.slots.find((s) => s.id === "service_east")!;
    group.zone = "east-court";
    group.at = { x: right + 2, y: 14 };
  }
  if (refined && kind === "intersection") {
    // Bring parked cover toward the crossing while leaving its approaches open.
    const cross = plan.zones.find((z) => z.id === "junction")!.rect.y;
    plan.slots.find((s) => s.id === "curb_north")!.at.y = cross + 10;
    plan.slots.find((s) => s.id === "curb_south")!.at.y = cross + 10;
    plan.slots.find((s) => s.id === "curb_west")!.at.y = 6;
    if (selection.program === "shop-west" && cross >= 14) {
      plan.slots.find((s) => s.id === "broth_cart")!.at.y = cross - 4;
      plan.zones.find((z) => z.id === "shop-customers")!.rect.y = cross - 2;
    }
  }
  if (selection.program === "east-delivery") {
    plan.slots.find((s) => s.id === "delivery_north")!.kind = "workshop_service";
    plan.slots.find((s) => s.id === "service_east")!.kind = "workshop_delivery";
  }
  if (kind === "alley" && refined) {
    const court = plan.zones.find((z) => z.id === "service-court")!.rect;
    plan.slots.push({
      id: "receiving_bench",
      kind: "alley_bench",
      zone: "service-court",
      at: { x: court.x + court.width - 2, y: court.y + 4 },
    });
  }
  const cast = [
    {
      id: "rifle_ganger",
      name: "6th Street rifleman",
      side: "hostile" as const,
      profile: { ...threatFor("enforcer") },
    },
    {
      id: "lookout",
      name: "6th Street lookout",
      side: "hostile" as const,
      profile: { ...threatFor("ganger") },
    },
    { id: "worker_one", name: "Maintenance worker", side: "neutral" as const, profile: null },
    { id: "worker_two", name: "Worker with a tool bag", side: "neutral" as const, profile: null },
  ];
  const actors: SceneActor[] = cast.map((a, i) => ({ ...a, position: plan.actors[i]! }));
  const env: SceneEnvironment = {
    version: 1,
    recipe: kind,
    recipeVersion: revision,
    ...(selection ? { composition: selection } : {}),
    entrances: plan.entrances.map((e, i) => ({
      ...e,
      id: `entrance_${i}`,
      label:
        kind === "intersection"
          ? ["Corner shop entrance", "Apartment entrance", "Workshop entrance", "Utility entrance"][
              i
            ]!
          : "Closed service entrance",
    })),
    seed,
    zones: plan.zones,
    structures:
      kind === "intersection"
        ? intersectionStructures(
            plan.structures,
            seed >= 1 && seed <= 3 ? seed : compositionChoice(seed, "intersection/massing", 2),
          )
        : plan.structures.flatMap((r, i) => {
            // A narrow frontage wing, a rear block and a taller return retain the
            // entrance frontage while varying its architectural mass.
            const wing = 4 + 2 * ((seed + i) % 2);
            const split = Math.max(4, Math.floor(r.height / 4) * 2);
            // Lower frontage faces the lane on BOTH sides; tall blocks sit behind it.
            const east = refined && r.x >= 16;
            const rearX = east ? r.x + wing : r.x;
            const pieces = [
              rect(east ? r.x : r.x + r.width - wing, r.y, wing, r.height),
              rect(rearX, r.y, r.width - wing, split),
              rect(rearX, r.y + split, r.width - wing, r.height - split),
            ];
            const entrance = plan.entrances.find(
              (e) => e.structureId === `building_${i}`,
            )?.position;
            const entryPart = entrance
              ? pieces.findIndex(
                  (p) =>
                    ((entrance.x === p.x - 1 || entrance.x === p.x + p.width + 1) &&
                      entrance.y > p.y &&
                      entrance.y < p.y + p.height) ||
                    ((entrance.y === p.y - 1 || entrance.y === p.y + p.height + 1) &&
                      entrance.x > p.x &&
                      entrance.x < p.x + p.width),
                )
              : 0;
            // Set back a non-entrance rear wing to make an actual stepped footprint.
            const setback = entryPart === 2 ? 1 : 2;
            pieces[setback] = {
              ...pieces[setback]!,
              x: pieces[setback]!.x + 2,
              width: pieces[setback]!.width - 2,
            };
            return pieces.map((piece, j) => ({
              id: j === entryPart ? `building_${i}` : `building_${i}_wing_${j}`,
              label:
                j === 0
                  ? "Street frontage wing"
                  : j === 1
                    ? "Rear workshop block"
                    : "Upper service block",
              rect: piece,
              height: [3 + (i % 2), 5 + ((seed + i) % 3), 8 + ((seed + i) % 4)][j]!,
              style: (kind === "alley"
                ? j === 0
                  ? "workshop"
                  : "warehouse"
                : (i + j) % 2
                  ? "workshop"
                  : "shop") as "workshop" | "warehouse" | "shop",
              blocksMovement: true,
              blocksShots: true,
            }));
          }),
    clusters: [],
    props: [],
    dressing: [],
  };
  if (kind === "alley") {
    const court = env.zones.find((z) => z.id === "service-court")!.rect;
    const host = env.structures.find(
      (s) => s.rect.y + s.rect.height === court.y && s.rect.x < 3 && s.rect.x + s.rect.width > 3,
    )!;
    const entry = {
      id: "court_receiving",
      structureId: host.id,
      position: { x: 3, y: court.y + 1 },
      label: "Closed court receiving entrance",
    };
    env.entrances!.push(entry);
    addEntranceSurrounds(env, "service-surround");
    if (refined) {
      const lane = env.zones.find((z) => z.id === "passage")!.rect;
      env.clusters.push({
        id: "alley-drainage",
        kind: "drainage",
        zoneId: "passage",
        reason: "Drain grates collect runoff beside the service strip",
      });
      for (const y of [7, 25])
        env.dressing.push({
          id: `alley-drain-${y}`,
          clusterId: "alley-drainage",
          kind: "drain",
          position: { x: lane.x + 0.35, y },
        });
    }
  }
  const arena: Arena = {
    key: `scene:composed-${kind}:v${revision}:${seed}`,
    label:
      kind === "intersection"
        ? "North Heywood · commercial intersection"
        : "North Heywood · service alley",
    extent: { width: 32, height: 32 },
    playerStart: plan.player,
    hostileSlots: actors.filter((a) => a.side === "hostile").map((a) => a.position),
    cover: [],
    environment: env,
  };
  const reserved = [plan.player, ...plan.actors, ...plan.entrances.map((e) => e.position)].map(
    (p) => rect(p.x - 1, p.y - 1, 2, 2),
  );
  reserved.push(...env.zones.filter((z) => z.kind === "aisle").map((z) => z.rect));
  // Keep delivery and maintenance as complete alternatives, preserving both
  // contextual ingredients without varying individual members independently.
  if (selection?.activity === "maintenance")
    plan.slots.find((s) => s.id === "deliveries")!.kind = "workshop_service";
  placeSceneClusters(arena, plan.slots, reserved, seed);
  const details: Slot[] = [];
  for (const z of env.zones.filter((z) => ["sidewalk", "frontage", "loading"].includes(z.kind))) {
    // The intersection court is an open handling area, served by its existing
    // delivery slot. Moving it into view must not become another density pass.
    if (kind === "alley" || !["north-west-front"].includes(z.id)) continue;
    const candidates: Point[] = [];
    for (let y = Math.max(0, z.rect.y); y < Math.min(32, z.rect.y + z.rect.height) - 2; y += 4)
      for (let x = Math.max(0, z.rect.x); x < Math.min(32, z.rect.x + z.rect.width); x += 2)
        candidates.push({ x, y });
    if (!candidates.length) continue;
    for (let i = 0; i < (kind === "intersection" ? 2 : 3); i++)
      details.push({
        id: `${z.id}_infill_${i}`,
        kind: z.kind === "sidewalk" ? "garden" : "supplies",
        zone: z.id,
        at: candidates[0]!,
        candidates,
      });
  }
  // Keep a continuous two-metre walking lane along each pavement.
  const walkingLanes = env.zones
    .filter((z) => z.kind === "sidewalk")
    .map((z) =>
      rect(z.rect.x + (z.rect.x < 12 ? z.rect.width - 2 : 0), z.rect.y, 2, z.rect.height),
    );
  placeSceneClusters(arena, details, [...reserved, ...walkingLanes], seed, false);
  if (selection?.program === "shop-east") exchangeNorthFrontages(arena, actors);
  // A third orientation uses the same saved geometry and renderer, including prop sections.
  if (variant === 2 && selection?.program !== "shop-east") {
    const swapPoint = (p: Point) => ({ x: p.y, y: p.x });
    const swapRect = (r: Rect) => ({ x: r.y, y: r.x, width: r.height, height: r.width });
    arena.playerStart = swapPoint(arena.playerStart);
    arena.hostileSlots = arena.hostileSlots.map(swapPoint);
    actors.forEach((a) => {
      a.position = swapPoint(a.position);
    });
    arena.cover!.forEach((c) => {
      c.rect = swapRect(c.rect);
    });
    env.zones.forEach((z) => {
      z.rect = swapRect(z.rect);
      z.axis = z.axis === "x" ? "y" : "x";
    });
    env.structures.forEach((s) => {
      s.rect = swapRect(s.rect);
      for (const a of s.attachments ?? [])
        a.edge = ({ north: "west", west: "north", east: "south", south: "east" } as const)[a.edge];
    });
    env.props.forEach((p) => {
      p.rotation = p.rotation === 0 ? 90 : 0;
    });
    env.dressing.forEach((d) => {
      d.position = swapPoint(d.position);
    });
    env.entrances!.forEach((e) => {
      e.position = swapPoint(e.position);
    });
  }
  if (kind === "alley" && refined) {
    // Saved entrance identities select presentation; no new door or traversable room.
    const visible = env.entrances!.filter((e) => {
      const r = env.structures.find((s) => s.id === e.structureId)!.rect;
      return e.position.y === r.y - 1 || e.position.x === r.x + r.width + 1;
    });
    visible.forEach((e, i) => {
      const host = env.structures.find((s) => s.id === e.structureId)!;
      const surround = host.attachments!.find((a) => a.id === `${e.id}_surround`)!;
      surround.id = i === 0 ? "alley-workroom" : `alley-receiving-${e.id}`;
      e.label = i === 0 ? "Workshop service entrance" : "Receiving entrance";
    });
  }
  if (revision >= 7 && kind === "intersection") addShopLamp(arena, actors);
  if (revision >= 8 && kind === "intersection") {
    // Heights alone change: footprints, doors, cover and circulation remain saved
    // ground truth. Upper floors are inaccessible, like the existing housing block.
    const heights: Record<string, number> = {
      building_0: 7.2,
      building_0_middle: 10.2,
      building_0_rear: 7.8,
    };
    for (const structure of env.structures)
      if (heights[structure.id] !== undefined) structure.height = heights[structure.id]!;
  }
  if (revision >= 9 && kind === "intersection") addRepairLofts(env);
  if (revision >= 10 && kind === "intersection") addPavementMarkets(arena, actors);
  if (revision >= 11) compactIntersectionPrototype(arena, actors);
  if (revision >= 12) openEntranceCourt(arena, actors);
  if (revision >= 13) buildOccupiedCorner(arena);
  if (revision >= 14) {
    // New seed-8 saves join the market edge under one measured canopy.
    // It is overhead dressing: ground footprints, cover and routes stay intact.
    const shop = env.structures.find((s) => s.id === "building_0")!;
    const canopy = shop.attachments!.find((a) => a.id === "shop-canopy")!;
    canopy.span =
      canopy.edge === "north" || canopy.edge === "south" ? shop.rect.width : shop.rect.height;
    canopy.projection = 1.8;
  }
  if (revision >= 15) addStreetWorkClusters(arena, actors);
  const reachable = reachableTiles({
    arena,
    cover: {},
    from: tileOf(arena, arena.playerStart),
    allowance: 1000,
  });
  if (
    [...actors, ...env.entrances!].some((a) => !reachable.has(tileKey(tileOf(arena, a.position))))
  )
    throw new Error("Composed actors are not connected to circulation.");
  return {
    locationKey: "north_heywood",
    template: `composed-${kind}`,
    templateVersion: revision,
    anchor: `composition-${kind}-v${revision}-${seed}`,
    narration:
      kind === "intersection"
        ? "At a North Heywood intersection, parked cars line the curb outside shuttered workshops. A broth vendor has set up beside a corner shop, with stools and supplies tucked against the frontage. Across the crossing, a rifleman stands beside an olive-drab cruiser; his lookout watches farther along the curb. Two maintenance workers linger by the vendor."
        : "You enter a North Heywood service alley between high workshop walls. Loading doors, stacked freight, waste bins and utility equipment line its edges, leaving a clear central passage. A 6th Street rifleman watches from farther up the alley; a lookout stands near the service bay. Two maintenance workers shelter beside a loading entrance.",
    layout: snapshotBattlefield(arena),
    actors,
  };
}
