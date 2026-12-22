/** Floor plans for the small rooms the Game Master makes up, which no place on the map
 * needed: one room somebody lives in, a landing, a cellar, a lock-up, an office over a
 * shop, and a bar, a lunch counter, a corner shop and a chapel that could be next door to
 * anything. Written the way the rest are (`publicRoomPlans.ts`). */
import { room, type RoomPlan } from "./roomPlanParts";

export const BEDSITS: RoomPlan[] = [
  {
    label: "One room and an alcove",
    extent: { width: 18, height: 20 },
    rooms: [
      room("reception", "reception", 2, 2, 14, 10),
      room("bedroom", "workspace", 10, 14, 6, 4),
      room("service", "service", 2, 14, 6, 4),
    ],
    doors: [
      ["reception", "service", 4, 12],
      ["reception", "bedroom", 12, 12, 4, 2],
    ],
    furniture: {
      reception: [
        ["sofa", 1, [[4, 8]]],
        ["low_table", 1, [[4, 6]]],
        ["television", 1, [[0, 4]], "x"],
        ["dining_table", 1, [[10, 2]]],
        ["wardrobe", 1, [[8, 8]]],
      ],
      bedroom: [["bed", 1, [[0, 2]]]],
      service: [
        ["kitchen_unit", 1, [[0, 2]]],
        ["cabinet", 1, [[4, 2]]],
      ],
    },
  },
  {
    label: "Long room with a bed at the end",
    extent: { width: 24, height: 16 },
    rooms: [
      room("reception", "reception", 2, 2, 12, 12),
      room("bedroom", "workspace", 16, 2, 6, 6),
      room("service", "service", 16, 10, 6, 4),
    ],
    doors: [
      ["reception", "bedroom", 14, 4],
      ["reception", "service", 14, 10],
    ],
    furniture: {
      reception: [
        ["sofa", 1, [[2, 10]]],
        ["low_table", 1, [[2, 8]]],
        ["television", 1, [[0, 6]], "x"],
        ["dining_table", 1, [[8, 2]]],
        ["bookcase", 1, [[6, 10]]],
      ],
      bedroom: [
        ["bed", 1, [[2, 4]]],
        ["wardrobe", 1, [[4, 4]]],
      ],
      service: [
        ["kitchen_unit", 1, [[4, 2]]],
        ["cabinet", 1, [[2, 2]]],
      ],
    },
  },
];

export const LANDINGS: RoomPlan[] = [
  {
    label: "Landing with a flat and a laundry off it",
    extent: { width: 30, height: 20 },
    rooms: [
      room("reception", "reception", 2, 2, 6, 16),
      room("hall", "seating", 10, 2, 18, 6),
      room("room_a", "workspace", 10, 10, 10, 8),
      room("service", "service", 22, 10, 6, 8),
    ],
    doors: [
      ["reception", "hall", 8, 2, 2, 4],
      ["hall", "room_a", 14, 8],
      ["hall", "service", 24, 8],
    ],
    furniture: {
      reception: [
        ["lockers", 1, [[2, 14]]],
        ["garden", 1, [[0, 0]]],
      ],
      hall: [
        ["bench_seats", 1, [[8, 4]]],
        ["vending", 1, [[0, 4]]],
        ["cabinet", 1, [[16, 4]]],
      ],
      room_a: [
        ["bed", 1, [[8, 6]]],
        ["sofa", 1, [[2, 6]]],
        ["television", 1, [[0, 2]], "x"],
      ],
      service: [
        ["shelving", 1, [[2, 6]]],
        ["cabinet", 1, [[0, 6]]],
      ],
    },
  },
  {
    label: "Landing down the middle",
    extent: { width: 22, height: 28 },
    rooms: [
      room("reception", "reception", 2, 2, 18, 4),
      room("hall", "seating", 8, 8, 6, 18),
      room("room_a", "workspace", 2, 8, 4, 10),
      room("room_b", "workspace", 16, 8, 4, 10),
      room("service", "service", 16, 20, 4, 6),
    ],
    doors: [
      ["reception", "hall", 10, 6],
      ["hall", "room_a", 6, 10],
      ["hall", "room_b", 14, 10],
      ["hall", "service", 14, 22],
    ],
    furniture: {
      reception: [
        ["lockers", 1, [[10, 2]]],
        ["bench_seats", 1, [[2, 2]]],
      ],
      hall: [
        ["cabinet", 1, [[0, 16]]],
        ["vending", 1, [[4, 16]]],
      ],
      room_a: [
        ["bed", 1, [[2, 8]]],
        ["wardrobe", 1, [[0, 8]]],
      ],
      room_b: [
        ["bed", 1, [[2, 8]]],
        ["television", 1, [[0, 4]], "x"],
      ],
      service: [["shelving", 1, [[0, 4]]]],
    },
  },
];

export const DENS: RoomPlan[] = [
  {
    label: "Cellar down a flight of steps",
    extent: { width: 24, height: 22 },
    rooms: [
      room("reception", "reception", 2, 2, 10, 4),
      room("service", "service", 14, 2, 8, 4),
      room("seating", "seating", 2, 8, 20, 12),
    ],
    doors: [
      ["reception", "seating", 4, 6],
      ["service", "seating", 18, 6],
    ],
    furniture: {
      reception: [["lockers", 1, [[8, 2]]]],
      service: [
        ["shelving", 1, [[0, 2]]],
        ["crates", 1, [[6, 2]]],
      ],
      seating: [
        [
          "plain_table",
          2,
          [
            [6, 4],
            [12, 4],
          ],
        ],
        ["bar_run", 1, [[6, 8]]],
        ["shelving", 1, [[14, 10]]],
        ["crates", 1, [[18, 0]]],
      ],
    },
  },
  {
    label: "Back room behind a store",
    extent: { width: 20, height: 26 },
    rooms: [
      room("reception", "reception", 2, 2, 16, 4),
      room("seating", "seating", 2, 8, 16, 10),
      room("service", "service", 2, 20, 16, 4),
    ],
    doors: [
      ["reception", "seating", 12, 6],
      ["seating", "service", 4, 18],
    ],
    furniture: {
      reception: [["bench_seats", 1, [[4, 2]]]],
      seating: [
        [
          "plain_table",
          2,
          [
            [2, 4],
            [8, 4],
          ],
        ],
        ["cabinet", 1, [[8, 8]]],
        ["crates", 1, [[14, 6]]],
      ],
      service: [
        ["shelving", 1, [[4, 2]]],
        ["crates", 1, [[12, 2]]],
      ],
    },
  },
];

export const LOCKUPS: RoomPlan[] = [
  {
    label: "Lock-up with a loft office",
    extent: { width: 28, height: 24 },
    rooms: [
      room("reception", "reception", 2, 2, 8, 6),
      room("office", "workspace", 12, 2, 14, 6),
      room("bay", "workbay", 2, 10, 16, 12),
      room("service", "service", 20, 10, 6, 12),
    ],
    doors: [
      ["reception", "office", 10, 4],
      ["reception", "bay", 4, 8],
      ["bay", "service", 18, 14],
      ["bay", "outside", 6, 22, 4, 2],
    ],
    furniture: {
      reception: [["bench_seats", 1, [[4, 4]]]],
      office: [
        ["desk", 1, [[4, 2]]],
        ["cabinet", 1, [[12, 4]]],
      ],
      bay: [
        ["work_bench", 1, [[10, 8]]],
        ["motorbike", 1, [[4, 4]]],
        ["drums", 1, [[14, 0]]],
        ["crates", 1, [[0, 0]]],
      ],
      service: [
        ["shelving", 1, [[0, 10]]],
        ["crates", 1, [[4, 0]]],
      ],
    },
  },
  {
    label: "Long lock-up",
    extent: { width: 20, height: 30 },
    rooms: [
      room("reception", "reception", 2, 2, 6, 8),
      room("service", "service", 10, 2, 8, 8),
      room("bay", "workbay", 2, 12, 16, 16),
    ],
    doors: [
      ["reception", "service", 8, 4],
      ["reception", "bay", 4, 10],
      ["service", "bay", 14, 10],
      ["bay", "outside", 6, 28, 4, 2],
    ],
    furniture: {
      reception: [["desk", 1, [[2, 4]]]],
      service: [
        ["shelving", 1, [[2, 6]]],
        ["cabinet", 1, [[6, 6]]],
      ],
      bay: [
        ["work_bench", 1, [[10, 12]]],
        ["motorbike", 1, [[4, 6]]],
        ["crates", 1, [[14, 4]]],
        ["drums", 1, [[0, 10]]],
      ],
    },
  },
];

export const AGENCIES: RoomPlan[] = [
  {
    label: "Outer office and a private one",
    extent: { width: 26, height: 22 },
    rooms: [
      room("reception", "reception", 2, 2, 14, 6),
      room("service", "service", 18, 2, 6, 6),
      room("office", "workspace", 2, 10, 14, 10),
      room("meeting", "meeting", 18, 10, 6, 10),
    ],
    doors: [
      ["reception", "service", 16, 4],
      ["reception", "office", 4, 8],
      ["office", "meeting", 16, 14],
    ],
    furniture: {
      reception: [
        ["desk", 1, [[8, 2]]],
        ["bench_seats", 1, [[4, 4]]],
        ["garden", 1, [[12, 0]]],
      ],
      service: [
        ["shelving", 1, [[0, 4]]],
        ["cabinet", 1, [[4, 4]]],
      ],
      office: [
        ["desk", 1, [[6, 4]]],
        ["bookcase", 1, [[4, 8]]],
        ["cabinet", 1, [[10, 8]]],
        ["sofa", 1, [[0, 4]], "x"],
      ],
      meeting: [["plain_table", 1, [[2, 4]]]],
    },
  },
  {
    label: "Offices front to back",
    extent: { width: 20, height: 26 },
    rooms: [
      room("reception", "reception", 2, 2, 16, 6),
      room("office", "workspace", 2, 10, 16, 8),
      room("service", "service", 2, 20, 16, 4),
    ],
    doors: [
      ["reception", "office", 12, 8],
      ["office", "service", 4, 18],
    ],
    furniture: {
      reception: [
        ["desk", 1, [[4, 2]]],
        ["bench_seats", 1, [[10, 4]]],
        ["garden", 1, [[14, 0]]],
      ],
      office: [
        ["desk", 1, [[6, 2]]],
        ["cabinet", 1, [[8, 6]]],
        ["bookcase", 1, [[12, 6]]],
        ["sofa", 1, [[0, 2]], "x"],
      ],
      service: [
        ["shelving", 1, [[4, 2]]],
        ["cabinet", 1, [[10, 2]]],
      ],
    },
  },
];

/** A counter, somewhere to sit and a door out the back: two shapes of it, drunk or eaten in. */
const smallBar = (
  labels: [string, string],
  seats: RoomPlan["furniture"][string],
  back: RoomPlan["furniture"][string],
  front: RoomPlan["furniture"][string],
): RoomPlan[] => [
  {
    label: labels[0],
    extent: { width: 22, height: 20 },
    rooms: [
      room("seating", "seating", 2, 2, 8, 10),
      room("bar", "service", 12, 2, 8, 10),
      room("reception", "reception", 2, 14, 8, 4),
      room("service", "service", 12, 14, 8, 4),
    ],
    doors: [
      ["seating", "bar", 10, 2, 2, 6],
      ["reception", "seating", 4, 12],
      ["bar", "service", 18, 12],
    ],
    furniture: {
      seating: seats,
      bar: [["bar_service", 1]],
      reception: front,
      service: back,
    },
  },
  {
    label: labels[1],
    extent: { width: 20, height: 26 },
    rooms: [
      room("reception", "reception", 2, 2, 16, 4),
      room("bar", "service", 2, 8, 8, 10),
      room("seating", "seating", 12, 8, 6, 10),
      room("service", "service", 2, 20, 10, 4),
    ],
    doors: [
      ["reception", "bar", 4, 6, 4, 2],
      ["bar", "seating", 10, 8, 2, 6],
      ["bar", "service", 2, 18],
    ],
    furniture: {
      seating: seats,
      bar: [["bar_service", 1]],
      reception: front,
      service: back,
    },
  },
];
export const DIVES = smallBar(
  ["One room and a counter", "Counter down one side"],
  [
    ["booth", 1, [[0, 6]]],
    ["plain_table", 1, [[2, 2]]],
  ],
  [
    ["shelving", 1],
    ["crates", 1],
  ],
  [["wardrobe", 1, [[4, 2]]]],
);
export const SNACKBARS = smallBar(
  ["Lunch counter with a kitchen", "Lunch counter, front to back"],
  [
    [
      "dining_table",
      3,
      [
        [2, 0],
        [4, 4],
        [0, 8],
      ],
    ],
  ],
  [
    ["kitchen_unit", 2],
    ["cabinet", 1],
  ],
  [["bench_seats", 1, [[4, 2]]]],
);

export const CORNER_SHOPS: RoomPlan[] = [
  {
    label: "Corner shop",
    extent: { width: 18, height: 20 },
    rooms: [room("reception", "reception", 2, 2, 14, 10), room("service", "service", 2, 14, 14, 4)],
    doors: [["reception", "service", 12, 12]],
    furniture: {
      reception: [
        ["shop_counter", 1, [[8, 4]]],
        [
          "shelving",
          2,
          [
            [2, 8],
            [2, 4],
          ],
        ],
        ["cold_case", 1, [[6, 8]]],
      ],
      service: [
        ["shelving", 1, [[2, 2]]],
        ["crates", 1, [[8, 2]]],
      ],
    },
  },
  {
    label: "Shop the width of its door",
    extent: { width: 24, height: 14 },
    rooms: [room("reception", "reception", 2, 2, 12, 10), room("service", "service", 16, 2, 6, 10)],
    doors: [["reception", "service", 14, 8]],
    furniture: {
      reception: [
        ["shop_counter", 1, [[6, 2]]],
        [
          "shelving",
          2,
          [
            [0, 8],
            [4, 8],
          ],
        ],
        ["cold_case", 1, [[8, 8]]],
      ],
      service: [
        ["shelving", 1, [[0, 8]]],
        ["crates", 1, [[4, 0]]],
      ],
    },
  },
];

export const CHAPELS: RoomPlan[] = [
  {
    label: "Chapel with a porch",
    extent: { width: 20, height: 26 },
    rooms: [
      room("reception", "reception", 2, 2, 16, 4),
      room("seating", "seating", 2, 8, 16, 10),
      room("service", "service", 2, 20, 16, 4),
    ],
    doors: [
      ["reception", "seating", 8, 6, 4, 2],
      ["seating", "service", 14, 18],
    ],
    furniture: {
      reception: [["bench_seats", 1, [[2, 2]]]],
      seating: [
        ["altar", 1, [[6, 8]]],
        [
          "pews",
          4,
          [
            [2, 0],
            [10, 0],
            [2, 4],
            [10, 4],
          ],
        ],
      ],
      service: [
        ["cabinet", 1, [[4, 2]]],
        ["wardrobe", 1, [[8, 2]]],
      ],
    },
  },
  {
    label: "Chapel off a side door",
    extent: { width: 26, height: 20 },
    rooms: [
      room("reception", "reception", 2, 2, 6, 10),
      room("seating", "seating", 10, 2, 14, 10),
      room("service", "service", 10, 14, 14, 4),
    ],
    doors: [
      ["reception", "seating", 8, 4],
      ["seating", "service", 20, 12],
    ],
    furniture: {
      reception: [["bench_seats", 1, [[2, 8]]]],
      seating: [
        ["altar", 1, [[4, 8]]],
        [
          "pews",
          4,
          [
            [2, 0],
            [8, 0],
            [2, 4],
            [8, 4],
          ],
        ],
      ],
      service: [
        ["cabinet", 1, [[2, 2]]],
        ["wardrobe", 1, [[6, 2]]],
      ],
    },
  },
];
