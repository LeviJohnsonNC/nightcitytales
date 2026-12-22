/** Floor plans for ordinary rooms: bars, restaurants, shops, clinics, homes and hotels.
 *
 * Each is drawn with an existing recipe's finish and goes through the same walls,
 * doors, placement and reachability as every other interior. A plan says which
 * rooms there are, what joins them and what stands in each. The solver decides
 * whether a piece fits, so a plan can ask for one table too many and stay legal. */
import type { Point } from "./battlefield";
import type { SceneZone, ZoneKind } from "./sceneEnvironment";
import type { Slot } from "./sceneClusters";

export const ROOM_PLANS = ["bar", "restaurant", "shop", "clinic", "home", "hotel", "hall"] as const;
export type RoomPlanKey = (typeof ROOM_PLANS)[number];
export const isRoomPlan = (value: unknown): value is RoomPlanKey =>
  (ROOM_PLANS as readonly unknown[]).includes(value);

/** The plan a kind of ground is played on: "bar_interior" is the bar's. */
export function roomPlanForArena(arena: string | undefined): RoomPlanKey | undefined {
  const key = arena?.replace(/_interior$/, "");
  return key !== arena && isRoomPlan(key) ? key : undefined;
}

/** What stands in a room, how many, and where it is tried first, from the room's own corner. */
type Furnish = [cluster: string, count: number, at?: [x: number, y: number][]];
type Door = [from: string, to: string, x: number, y: number, width?: number, height?: number];
export type RoomPlan = {
  label: string;
  extent: { width: number; height: number };
  rooms: SceneZone[];
  doors: Door[];
  /** Room by room, in the order it is tried. The first thing in each room has to fit. */
  furniture: Record<string, Furnish[]>;
};

const room = (
  id: string,
  kind: ZoneKind,
  x: number,
  y: number,
  width: number,
  height: number,
): SceneZone => ({ id, kind, rect: { x, y, width, height }, axis: "y" });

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
        ["shop_counter", 1, [[8, 8]]],
        [
          "shop_aisle",
          4,
          [
            [4, 0],
            [8, 0],
            [4, 4],
            [8, 4],
          ],
        ],
        ["garden", 1, [[18, 0]]],
      ],
      service: [["service_stock", 1]],
      workshop: [
        ["storage_cabinet", 2],
        ["workstation", 1],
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
        ["shop_counter", 1, [[4, 10]]],
        [
          "shop_aisle",
          4,
          [
            [4, 0],
            [8, 0],
            [4, 4],
            [8, 4],
          ],
        ],
      ],
      service: [
        ["shop_aisle", 1],
        ["service_stock", 1],
      ],
    },
  },
];

const CLINICS: RoomPlan[] = [
  {
    label: "Clinic around a surgery",
    extent: { width: 24, height: 24 },
    rooms: [
      room("reception", "reception", 2, 2, 8, 8),
      room("surgery", "workspace", 12, 2, 10, 8),
      room("service", "service", 2, 12, 8, 10),
      room("recovery", "workspace", 12, 12, 10, 10),
    ],
    doors: [
      ["reception", "surgery", 10, 6],
      ["reception", "service", 6, 10],
      ["surgery", "recovery", 18, 10],
      ["service", "recovery", 10, 18],
    ],
    furniture: {
      reception: [
        ["reception", 1],
        ["seating", 1],
      ],
      surgery: [
        ["surgery", 1, [[2, 2]]],
        [
          "storage_cabinet",
          2,
          [
            [8, 0],
            [8, 4],
          ],
        ],
      ],
      service: [["service_stock", 2]],
      recovery: [
        [
          "bed",
          3,
          [
            [2, 8],
            [6, 8],
            [6, 2],
          ],
        ],
        ["storage_cabinet", 1],
      ],
    },
  },
  {
    label: "Clinic, front to back",
    extent: { width: 18, height: 28 },
    rooms: [
      room("reception", "reception", 2, 2, 14, 6),
      room("surgery", "workspace", 2, 10, 14, 8),
      room("recovery", "workspace", 2, 20, 6, 6),
      room("service", "service", 10, 20, 6, 6),
    ],
    doors: [
      ["reception", "surgery", 8, 8],
      ["surgery", "recovery", 4, 18],
      ["surgery", "service", 12, 18],
    ],
    furniture: {
      reception: [
        ["reception", 1],
        ["seating", 2],
      ],
      surgery: [
        [
          "surgery",
          2,
          [
            [2, 2],
            [8, 2],
          ],
        ],
      ],
      service: [["service_stock", 1]],
      recovery: [["bed", 2]],
    },
  },
];

const HOMES: RoomPlan[] = [
  {
    label: "Flat off a long hall",
    extent: { width: 22, height: 20 },
    rooms: [
      room("reception", "reception", 2, 2, 4, 16),
      room("seating", "seating", 8, 2, 12, 8),
      room("service", "service", 8, 12, 6, 6),
      room("bedroom", "workspace", 16, 12, 4, 6),
    ],
    doors: [
      ["reception", "seating", 6, 4],
      ["seating", "service", 10, 10],
      ["seating", "bedroom", 18, 10],
    ],
    furniture: {
      seating: [
        ["lounge_conversation", 1, [[4, 0]]],
        ["dining_table", 1, [[8, 0]]],
        ["garden", 1],
      ],
      service: [["kitchen_counter", 1]],
      bedroom: [["bed", 1, [[0, 4]]]],
    },
  },
  {
    label: "Flat across a landing",
    extent: { width: 22, height: 22 },
    rooms: [
      room("reception", "reception", 2, 2, 18, 4),
      room("seating", "seating", 2, 8, 10, 12),
      room("bedroom", "workspace", 14, 8, 6, 4),
      room("service", "service", 14, 14, 6, 6),
    ],
    doors: [
      ["reception", "seating", 4, 6],
      ["seating", "bedroom", 12, 8],
      ["seating", "service", 12, 16],
    ],
    furniture: {
      reception: [["garden", 1]],
      seating: [
        ["lounge_conversation", 1, [[4, 0]]],
        ["dining_table", 1, [[0, 8]]],
        ["garden", 1],
      ],
      bedroom: [["bed", 1]],
      service: [["kitchen_counter", 1]],
    },
  },
];

const HOTELS: RoomPlan[] = [
  {
    label: "Lobby and three rooms",
    extent: { width: 26, height: 24 },
    rooms: [
      room("reception", "reception", 2, 2, 14, 6),
      room("service", "service", 18, 2, 6, 6),
      room("hall", "corridor", 2, 10, 22, 2),
      room("room_a", "workspace", 2, 14, 6, 8),
      room("room_b", "workspace", 10, 14, 6, 8),
      room("room_c", "workspace", 18, 14, 6, 8),
    ],
    doors: [
      ["reception", "hall", 8, 8],
      ["service", "hall", 20, 8],
      ["hall", "room_a", 4, 12],
      ["hall", "room_b", 12, 12],
      ["hall", "room_c", 20, 12],
    ],
    furniture: {
      reception: [
        ["reception", 1],
        ["seating", 1],
        ["garden", 1],
      ],
      service: [["service_stock", 1]],
      room_a: [
        ["bed", 1, [[0, 6]]],
        ["storage_cabinet", 1, [[4, 0]]],
      ],
      room_b: [
        ["bed", 1, [[0, 6]]],
        ["storage_cabinet", 1, [[4, 0]]],
      ],
      room_c: [
        ["bed", 1, [[0, 6]]],
        ["storage_cabinet", 1, [[4, 0]]],
      ],
    },
  },
  {
    label: "Lobby at the end of a corridor",
    extent: { width: 22, height: 30 },
    rooms: [
      room("reception", "reception", 2, 2, 18, 6),
      room("hall", "corridor", 10, 10, 2, 18),
      room("room_a", "workspace", 2, 10, 6, 8),
      room("room_b", "workspace", 14, 10, 6, 8),
      room("room_c", "workspace", 2, 20, 6, 8),
      room("service", "service", 14, 20, 6, 8),
    ],
    doors: [
      ["reception", "hall", 10, 8],
      ["hall", "room_a", 8, 12],
      ["hall", "room_b", 12, 12],
      ["hall", "room_c", 8, 22],
      ["hall", "service", 12, 22],
    ],
    furniture: {
      reception: [
        ["reception", 1],
        ["seating", 2],
      ],
      service: [["service_stock", 1]],
      room_a: [["bed", 1, [[0, 6]]]],
      room_b: [["bed", 1, [[2, 6]]]],
      room_c: [["bed", 1, [[0, 6]]]],
    },
  },
];

/** Rows of seats facing the front: a church, a chapel, a lecture hall. */
const HALLS: RoomPlan[] = [
  {
    label: "Hall with rows of seats",
    extent: { width: 22, height: 30 },
    rooms: [
      room("reception", "reception", 2, 2, 18, 4),
      room("seating", "seating", 2, 8, 18, 14),
      room("service", "service", 2, 24, 18, 4),
    ],
    doors: [
      ["reception", "seating", 8, 6, 6, 2],
      ["seating", "service", 18, 22],
    ],
    furniture: {
      reception: [["garden", 1]],
      seating: [
        [
          "pew",
          6,
          [
            [2, 2],
            [12, 2],
            [2, 6],
            [12, 6],
            [2, 10],
            [12, 10],
          ],
        ],
      ],
      service: [["service_stock", 1]],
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
};

/** Which finish a plan is drawn in. */
export const PLAN_RECIPE: Record<RoomPlanKey, "nightclub" | "office"> = {
  bar: "nightclub",
  restaurant: "nightclub",
  shop: "office",
  clinic: "office",
  home: "office",
  hotel: "office",
  hall: "office",
};

export function roomPlan(key: RoomPlanKey, variant: number): RoomPlan {
  const plan = PLANS[key][variant % PLANS[key].length]!;
  // The caller turns axes and adds the street doors, so it gets its own copy.
  return structuredClone(plan);
}

/** Every piece is tried where the plan wants it, then along the walls, then anywhere. */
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
    return (plan.furniture[id] ?? []).flatMap(([kind, count, at = []], nth) =>
      Array.from({ length: count }, (_, i): Slot => {
        // The counter keeps the customer, staff and shelf rows already saved around it.
        const candidates =
          kind === "bar_service"
            ? [{ x: r.x + 2, y: r.y + 4 }]
            : [...at.map(([x, y]) => ({ x: r.x + x, y: r.y + y })), ...walls, ...middle];
        return {
          id: `${id}_${kind}_${i}`,
          kind,
          axis: "y",
          zone: id,
          at: candidates[0]!,
          candidates,
          required: nth === 0 && i === 0 && kind !== "garden",
        };
      }),
    );
  });
}
