/** Floor plans for ordinary rooms: bars, restaurants, shops, clinics, homes and hotels.
 *
 * Each is drawn with an existing recipe's finish and goes through the same walls,
 * doors, placement and reachability as every other interior. A plan says which
 * rooms there are, what joins them and what stands in each. The solver decides
 * whether a piece fits, so a plan can ask for one table too many and stay legal. */
import type { Point } from "./battlefield";
import { CLUSTERS, type Slot } from "./sceneClusters";
import type { EnvironmentArt, SceneEnvironment } from "./sceneEnvironment";
import {
  BACKROOMS,
  BANKS,
  BOUTIQUES,
  CIVIC,
  COMMONS,
  COUNTERS,
  CREMATORIA,
  CUBES,
  DEPOTS,
  FIREHALL,
  GALLERIES,
  HALLS,
  HOSPITAL,
  KENNELS,
  LABS,
  LECTURES,
  POLICE,
  SPAS,
  STUDIOS,
  VILLAS,
} from "./publicRoomPlans";
import { room, type RoomPlan } from "./roomPlanParts";
import {
  AGENCIES,
  BEDSITS,
  CHAPELS,
  CORNER_SHOPS,
  DENS,
  DIVES,
  LANDINGS,
  LOCKUPS,
  SNACKBARS,
} from "./smallRoomPlans";

export const ROOM_PLANS = [
  "bar",
  "restaurant",
  "shop",
  "clinic",
  "home",
  "hotel",
  "hall",
  "police",
  "firehall",
  "hospital",
  "cubes",
  "lecture",
  "crematorium",
  "lab",
  "studio",
  "gallery",
  "bank",
  "civic",
  "boutique",
  "counter",
  "commons",
  "spa",
  "backroom",
  "villa",
  "kennels",
  "depot",
  "bedsit",
  "landing",
  "den",
  "lockup",
  "agency",
  "dive",
  "snackbar",
  "cornershop",
  "chapel",
] as const;
export type RoomPlanKey = (typeof ROOM_PLANS)[number];
export const isRoomPlan = (value: unknown): value is RoomPlanKey =>
  (ROOM_PLANS as readonly unknown[]).includes(value);

/** The plan a kind of ground is played on: "bar_interior" is the bar's. */
export function roomPlanForArena(arena: string | undefined): RoomPlanKey | undefined {
  const key = arena?.replace(/_interior$/, "");
  return key !== arena && isRoomPlan(key) ? key : undefined;
}

/** A counter, tables and a quieter corner. Nobody came here to dance. */
const BARS: RoomPlan[] = [
  {
    label: "Bar with a back room of booths",
    extent: { width: 26, height: 28 },
    rooms: [
      room("reception", "reception", 2, 2, 22, 4),
      room("seating", "seating", 2, 8, 10, 8),
      room("snug", "seating", 2, 18, 10, 8),
      room("bar", "service", 14, 8, 10, 10),
      room("service", "service", 14, 20, 10, 6),
    ],
    doors: [
      ["reception", "seating", 4, 6, 4, 2],
      ["reception", "bar", 18, 6],
      ["seating", "snug", 4, 16],
      ["seating", "bar", 12, 8, 2, 4],
      ["bar", "service", 22, 18],
    ],
    furniture: {
      reception: [
        ["garden", 1],
        ["booth", 2],
      ],
      seating: [
        ["lounge_conversation", 2],
        ["booth", 1],
      ],
      bar: [["bar_service", 1]],
      snug: [
        ["lounge_bench", 1],
        ["booth", 2],
      ],
      service: [["service_stock", 1]],
    },
  },
  {
    label: "Long narrow bar",
    extent: { width: 20, height: 32 },
    rooms: [
      room("reception", "reception", 2, 2, 16, 4),
      room("bar", "service", 2, 8, 8, 12),
      room("seating", "seating", 12, 8, 6, 14),
      room("snug", "seating", 12, 24, 6, 6),
      room("service", "service", 2, 22, 8, 8),
    ],
    doors: [
      ["reception", "bar", 4, 6, 4, 2],
      ["reception", "seating", 14, 6],
      ["bar", "seating", 10, 8, 2, 4],
      ["seating", "snug", 14, 22],
      ["bar", "service", 2, 20],
    ],
    furniture: {
      reception: [["garden", 1]],
      bar: [["bar_service", 1]],
      seating: [["lounge_conversation", 2]],
      snug: [["lounge_bench", 1]],
      service: [["service_stock", 1]],
    },
  },
  {
    label: "Corner bar",
    extent: { width: 28, height: 24 },
    rooms: [
      room("seating", "seating", 2, 2, 12, 10),
      room("bar", "service", 16, 2, 10, 10),
      room("reception", "reception", 2, 14, 6, 8),
      room("snug", "seating", 10, 14, 8, 8),
      room("service", "service", 20, 14, 6, 8),
    ],
    doors: [
      ["seating", "bar", 14, 2, 2, 4],
      ["reception", "seating", 4, 12],
      ["reception", "snug", 8, 18],
      ["bar", "service", 24, 12],
    ],
    furniture: {
      seating: [
        ["lounge_conversation", 2],
        ["booth", 1],
      ],
      bar: [["bar_service", 1]],
      reception: [["garden", 1]],
      snug: [
        ["lounge_bench", 1],
        ["booth", 1],
      ],
      service: [["service_stock", 1]],
    },
  },
];

/** The same rooms as a bar, laid for dinner, with a kitchen where the stock was. */
const RESTAURANTS: RoomPlan[] = BARS.map((plan, i) => ({
  ...plan,
  label: ["Dining room with a back room", "Long narrow dining room", "Corner restaurant"][i]!,
  furniture: {
    reception: [["garden", 2]],
    seating: [
      [
        "dining_table",
        6,
        [
          [0, 0],
          [4, 0],
          [0, 4],
          [4, 4],
          [2, 8],
          [2, 12],
        ],
      ],
    ],
    snug: [
      [
        "dining_table",
        4,
        [
          [0, 0],
          [4, 0],
          [0, 4],
          [4, 4],
        ],
      ],
    ],
    bar: [["bar_service", 1]],
    service: [["club_prep", 1]],
  },
}));

const SHOPS: RoomPlan[] = [
  {
    label: "Shop with a workshop",
    extent: { width: 24, height: 24 },
    rooms: [
      room("reception", "reception", 2, 2, 20, 12),
      room("service", "service", 2, 16, 8, 6),
      room("workshop", "workspace", 12, 16, 10, 6),
    ],
    doors: [
      ["reception", "service", 4, 14],
      ["reception", "workshop", 18, 14],
    ],
    furniture: {
      reception: [
        ["shop_counter", 1, [[12, 4]]],
        [
          "shop_aisle",
          5,
          [
            [4, 2],
            [4, 6],
            [6, 10],
            [10, 10],
            [8, 2],
          ],
        ],
        [
          "cold_case",
          2,
          [
            [0, 10],
            [14, 0],
          ],
        ],
        ["garden", 1, [[18, 0]]],
      ],
      service: [
        ["shelving", 1, [[4, 4]]],
        ["service_stock", 1],
      ],
      workshop: [
        [
          "storage_cabinet",
          2,
          [
            [2, 4],
            [8, 0],
          ],
        ],
        ["work_bench", 1, [[4, 4]]],
      ],
    },
  },
  {
    label: "Narrow shop",
    extent: { width: 18, height: 28 },
    rooms: [room("reception", "reception", 2, 2, 14, 14), room("service", "service", 2, 18, 14, 8)],
    doors: [["reception", "service", 14, 16]],
    furniture: {
      reception: [
        ["shop_counter", 1, [[6, 8]]],
        [
          "shop_aisle",
          4,
          [
            [2, 2],
            [8, 2],
            [2, 12],
            [6, 12],
          ],
        ],
        ["shelving", 1, [[0, 6]], "x"],
        ["cold_case", 1, [[10, 12]]],
      ],
      service: [
        [
          "shelving",
          2,
          [
            [2, 6],
            [6, 6],
          ],
        ],
        ["service_stock", 1],
      ],
    },
  },
];

const CLINICS: RoomPlan[] = [
  {
    label: "Clinic around a surgery",
    extent: { width: 26, height: 24 },
    rooms: [
      room("reception", "reception", 2, 2, 10, 8),
      room("surgery", "workspace", 14, 2, 10, 8),
      room("service", "service", 2, 12, 8, 10),
      room("recovery", "workspace", 12, 12, 12, 10),
    ],
    doors: [
      ["reception", "surgery", 12, 6],
      ["reception", "service", 6, 10],
      ["surgery", "recovery", 18, 10],
      ["service", "recovery", 10, 18],
    ],
    furniture: {
      reception: [
        ["reception", 1, [[4, 2]]],
        [
          "bench_seats",
          2,
          [
            [0, 6],
            [2, 6],
          ],
        ],
      ],
      surgery: [
        ["surgery", 1, [[2, 4]]],
        [
          "cabinet",
          2,
          [
            [8, 6],
            [8, 0],
          ],
        ],
      ],
      service: [
        ["shelving", 1, [[2, 8]]],
        ["cabinet", 1, [[6, 0]]],
        ["cold_case", 1, [[6, 8]]],
      ],
      recovery: [
        [
          "ward_bed",
          4,
          [
            [2, 8],
            [6, 8],
            [10, 8],
            [10, 2],
          ],
        ],
        ["cabinet", 1, [[4, 8]]],
      ],
    },
  },
  {
    label: "Clinic, front to back",
    extent: { width: 20, height: 28 },
    rooms: [
      room("reception", "reception", 2, 2, 16, 6),
      room("surgery", "workspace", 2, 10, 16, 8),
      room("recovery", "workspace", 2, 20, 8, 6),
      room("service", "service", 12, 20, 6, 6),
    ],
    doors: [
      ["reception", "surgery", 8, 8],
      ["surgery", "recovery", 4, 18],
      ["surgery", "service", 14, 18],
    ],
    furniture: {
      reception: [
        ["reception", 1, [[8, 2]]],
        [
          "bench_seats",
          3,
          [
            [0, 4],
            [2, 4],
            [2, 0],
          ],
        ],
      ],
      surgery: [
        [
          "surgery",
          2,
          [
            [4, 4],
            [10, 4],
          ],
        ],
        ["cabinet", 1, [[14, 0]]],
      ],
      service: [
        [
          "cabinet",
          2,
          [
            [2, 4],
            [4, 4],
          ],
        ],
      ],
      recovery: [
        [
          "ward_bed",
          2,
          [
            [2, 4],
            [6, 4],
          ],
        ],
      ],
    },
  },
];

const HOMES: RoomPlan[] = [
  {
    label: "Flat off a long hall",
    extent: { width: 24, height: 22 },
    rooms: [
      room("reception", "reception", 2, 2, 4, 18),
      room("seating", "seating", 8, 2, 14, 8),
      room("service", "service", 8, 12, 6, 8),
      room("bedroom", "workspace", 16, 12, 6, 8),
    ],
    doors: [
      ["reception", "seating", 6, 4],
      ["reception", "service", 6, 14],
      ["seating", "service", 10, 10],
      ["seating", "bedroom", 18, 10],
    ],
    furniture: {
      reception: [["wardrobe", 1, [[0, 16]]]],
      seating: [
        ["sofa_set", 1, [[4, 4]]],
        ["television", 1, [[0, 2]], "x"],
        ["dining_table", 1, [[10, 2]]],
        ["bookcase", 1, [[12, 6]]],
        ["garden", 1, [[0, 6]]],
      ],
      service: [
        [
          "kitchen_unit",
          2,
          [
            [2, 6],
            [4, 6],
          ],
        ],
        ["cabinet", 1, [[4, 0]]],
      ],
      bedroom: [
        ["bed", 1, [[2, 6]]],
        ["wardrobe", 1, [[4, 6]]],
        ["television", 1, [[0, 2]], "x"],
      ],
    },
  },
  {
    label: "Flat across a landing",
    extent: { width: 24, height: 22 },
    rooms: [
      room("reception", "reception", 2, 2, 20, 4),
      room("seating", "seating", 2, 8, 12, 12),
      room("bedroom", "workspace", 16, 8, 6, 6),
      room("service", "service", 16, 16, 6, 4),
    ],
    doors: [
      ["reception", "seating", 4, 6],
      ["seating", "bedroom", 14, 10],
      ["seating", "service", 14, 16],
    ],
    furniture: {
      reception: [
        ["garden", 1, [[16, 0]]],
        ["bench_seats", 1, [[10, 2]]],
      ],
      seating: [
        ["sofa_set", 1, [[2, 8]]],
        ["television", 1, [[0, 6]], "x"],
        ["dining_table", 1, [[8, 2]]],
        ["bookcase", 1, [[8, 10]]],
        ["garden", 1, [[10, 10]]],
      ],
      bedroom: [
        ["bed", 1, [[2, 4]]],
        ["wardrobe", 1, [[4, 4]]],
      ],
      service: [
        [
          "kitchen_unit",
          2,
          [
            [2, 2],
            [4, 2],
          ],
        ],
      ],
    },
  },
];

const HOTELS: RoomPlan[] = [
  {
    label: "Lobby and three rooms",
    extent: { width: 28, height: 26 },
    rooms: [
      room("reception", "reception", 2, 2, 14, 8),
      room("service", "service", 18, 2, 8, 8),
      room("hall", "corridor", 2, 12, 24, 2),
      room("room_a", "workspace", 2, 16, 6, 8),
      room("room_b", "workspace", 10, 16, 6, 8),
      room("room_c", "workspace", 18, 16, 8, 8),
    ],
    doors: [
      ["reception", "hall", 6, 10, 4, 2],
      ["service", "hall", 20, 10],
      ["hall", "room_a", 4, 14],
      ["hall", "room_b", 12, 14],
      ["hall", "room_c", 20, 14],
    ],
    furniture: {
      reception: [
        ["reception", 1, [[8, 2]]],
        [
          "sofa",
          2,
          [
            [0, 6],
            [2, 6],
          ],
        ],
        ["low_table", 1, [[2, 4]]],
        ["garden", 1, [[12, 0]]],
      ],
      service: [
        ["shelving", 1, [[2, 6]]],
        ["lockers", 1, [[6, 0]]],
      ],
      room_a: [
        ["bed", 1, [[2, 6]]],
        ["wardrobe", 1, [[4, 6]]],
      ],
      room_b: [
        ["bed", 1, [[2, 6]]],
        ["television", 1, [[0, 2]], "x"],
      ],
      room_c: [
        ["bed", 1, [[2, 6]]],
        ["wardrobe", 1, [[4, 6]]],
        ["sofa", 1, [[6, 6]]],
      ],
    },
  },
  {
    label: "Lobby at the end of a corridor",
    extent: { width: 24, height: 32 },
    rooms: [
      room("reception", "reception", 2, 2, 20, 8),
      room("hall", "corridor", 10, 12, 2, 18),
      room("room_a", "workspace", 2, 12, 6, 8),
      room("room_b", "workspace", 14, 12, 8, 8),
      room("room_c", "workspace", 2, 22, 6, 8),
      room("service", "service", 14, 22, 8, 8),
    ],
    doors: [
      ["reception", "hall", 10, 10],
      ["hall", "room_a", 8, 14],
      ["hall", "room_b", 12, 14],
      ["hall", "room_c", 8, 24],
      ["hall", "service", 12, 24],
    ],
    furniture: {
      reception: [
        ["reception", 1, [[12, 2]]],
        [
          "sofa",
          2,
          [
            [0, 6],
            [2, 6],
          ],
        ],
        ["low_table", 1, [[2, 4]]],
        [
          "garden",
          2,
          [
            [4, 6],
            [18, 0],
          ],
        ],
      ],
      service: [
        ["shelving", 1, [[2, 6]]],
        ["lockers", 1, [[6, 6]]],
      ],
      room_a: [
        ["bed", 1, [[2, 6]]],
        ["wardrobe", 1, [[4, 6]]],
      ],
      room_b: [
        ["bed", 1, [[2, 6]]],
        ["wardrobe", 1, [[4, 6]]],
        ["television", 1, [[0, 2]], "x"],
      ],
      room_c: [
        ["bed", 1, [[2, 6]]],
        ["television", 1, [[0, 2]], "x"],
      ],
    },
  },
];

const PLANS: Record<RoomPlanKey, RoomPlan[]> = {
  bar: BARS,
  restaurant: RESTAURANTS,
  shop: SHOPS,
  clinic: CLINICS,
  home: HOMES,
  hotel: HOTELS,
  hall: HALLS,
  police: POLICE,
  firehall: FIREHALL,
  hospital: HOSPITAL,
  cubes: CUBES,
  lecture: LECTURES,
  crematorium: CREMATORIA,
  lab: LABS,
  studio: STUDIOS,
  gallery: GALLERIES,
  bank: BANKS,
  civic: CIVIC,
  boutique: BOUTIQUES,
  counter: COUNTERS,
  commons: COMMONS,
  spa: SPAS,
  backroom: BACKROOMS,
  villa: VILLAS,
  kennels: KENNELS,
  depot: DEPOTS,
  bedsit: BEDSITS,
  landing: LANDINGS,
  den: DENS,
  lockup: LOCKUPS,
  agency: AGENCIES,
  dive: DIVES,
  snackbar: SNACKBARS,
  cornershop: CORNER_SHOPS,
  chapel: CHAPELS,
};

/** Which finish a plan is drawn in where the place has none of its own. */
const WITH_A_BAR: readonly string[] = ["bar", "restaurant", "dive", "snackbar"];
export const PLAN_RECIPE = Object.fromEntries(
  ROOM_PLANS.map((key) => [key, WITH_A_BAR.includes(key) ? "nightclub" : "office"]),
) as Record<RoomPlanKey, "nightclub" | "office">;

export function roomPlan(key: RoomPlanKey, variant: number): RoomPlan {
  const plan = PLANS[key][variant % PLANS[key].length]!;
  // The caller turns axes and adds the street doors, so it gets its own copy.
  return structuredClone(plan);
}

/** Furniture with a front and a back. Both walls nearest the board's eye are behind
 * whoever looks at it, so against those it would stand with its face to the wall. */
const HAS_A_FRONT = new Set<EnvironmentArt>([
  "arcade",
  "bench",
  "bookcase",
  "cabinet",
  "capsule",
  "console",
  "cooler",
  "gear-rack",
  "locker",
  "seat",
  "server",
  "shelf",
  "stove",
  "tv",
  "vending",
  "wardrobe",
]);
const hasAFront = (kind: string) =>
  CLUSTERS[kind]!.members.every((m) => !m.rotation && m.art.every((a) => HAS_A_FRONT.has(a)));

/** Every piece is tried where the plan wants it, then along the walls, then anywhere. One
 * with a front is moved off the near wall to the far one, as close as it can be to where
 * the plan had it. */
export function planSlots(plan: RoomPlan): Slot[] {
  return plan.rooms.flatMap(({ id, rect: r }) => {
    const walls: Point[] = [];
    const middle: Point[] = [];
    for (let y = r.y; y < r.y + r.height; y += 2)
      for (let x = r.x; x < r.x + r.width; x += 2)
        (x === r.x || y === r.y || x === r.x + r.width - 2 || y === r.y + r.height - 2
          ? walls
          : middle
        ).push({ x, y });
    const things = plan.furniture[id] ?? [];
    return things.flatMap(([kind, count, at = [], axis = "y"], nth) => {
      // The same thing may stand against both walls, and every slot keeps its own name.
      const again = things.slice(0, nth).filter(([other]) => other === kind).length;
      return Array.from({ length: count }, (_, i): Slot => {
        // The counter keeps the customer, staff and shelf rows already saved around it.
        const candidates =
          kind === "bar_service"
            ? [{ x: r.x + 2, y: r.y + 4 }]
            : [...at.map(([x, y]) => ({ x: r.x + x, y: r.y + y })), ...walls, ...middle];
        if (axis === "y" && hasAFront(kind)) {
          const wanted = (at[i] ?? at[0])?.[0] ?? 0;
          const far = r.y + r.height - 2;
          const rank = (p: Point) => (p.y === r.y ? 3 : p.y === far ? 1 : 2);
          const own = candidates.slice(0, at.length).filter((p) => p.y !== r.y);
          const rest = candidates
            .slice(at.length)
            .sort(
              (a, b) =>
                rank(a) - rank(b) || Math.abs(a.x - r.x - wanted) - Math.abs(b.x - r.x - wanted),
            );
          candidates.splice(0, candidates.length, ...own, ...rest);
        }
        return {
          id: `${id}_${kind}${again ? `_${again}` : ""}_${i}`,
          kind,
          axis,
          zone: id,
          at: candidates[0]!,
          candidates,
          required: nth === 0 && i === 0 && kind !== "garden",
        };
      });
    });
  });
}

const ARENA_RECIPE: Record<string, SceneEnvironment["recipe"] | undefined> = {
  street: "intersection",
  alley: "alley",
  club_interior: "nightclub",
  office_interior: "office",
  residential: "residential",
  warehouse: "warehouse",
  parking_structure: "garage",
};
/** Which recipe draws a kind of ground that has no floor plan of its own. */
export const sceneRecipeForArena = (arena?: string) => ARENA_RECIPE[arena ?? ""];
