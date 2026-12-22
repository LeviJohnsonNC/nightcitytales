/** Floor plans for the buildings a city runs on: police stations, fire stations,
 * hospitals, laboratories, banks, churches and the rest.
 *
 * Written the way `roomPlans.ts` writes a bar. Furniture stands with its back to the two
 * far walls, because those are the walls the board shows the face of. A spot is measured
 * from its own room's corner, and that corner square is always left clear. */
import { room, type RoomPlan } from "./roomPlanParts";

/** A front desk, a room of desks, somewhere to be questioned and somewhere to be kept. */
export const POLICE: RoomPlan[] = [
  {
    label: "Station with cells at the back",
    extent: { width: 34, height: 28 },
    rooms: [
      room("reception", "reception", 2, 2, 14, 6),
      room("interview", "meeting", 18, 2, 6, 6),
      room("service", "service", 26, 2, 6, 6),
      room("hall", "corridor", 2, 10, 30, 2),
      room("work", "workspace", 2, 14, 16, 12),
      room("cells", "workspace", 20, 14, 12, 12),
    ],
    doors: [
      ["reception", "hall", 8, 8],
      ["interview", "hall", 20, 8],
      ["service", "hall", 26, 8],
      ["hall", "work", 6, 12, 4, 2],
      ["hall", "cells", 22, 12],
      ["work", "cells", 18, 16],
    ],
    // Two cells with their doors standing open: a bar stops a person and no bullet.
    bars: [
      { x: 20, y: 20.75, width: 2, height: 0.5 },
      { x: 24.75, y: 20, width: 0.5, height: 6 },
      { x: 28, y: 20.75, width: 4, height: 0.5 },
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
      interview: [
        ["plain_table", 1, [[2, 2]]],
        ["cabinet", 1, [[4, 4]]],
      ],
      service: [
        [
          "lockers",
          2,
          [
            [2, 4],
            [4, 4],
          ],
        ],
        ["cabinet", 1, [[2, 0]]],
      ],
      work: [
        [
          "workstation",
          5,
          [
            [2, 4],
            [6, 4],
            [10, 6],
            [2, 8],
            [6, 8],
          ],
        ],
        [
          "lockers",
          3,
          [
            [10, 10],
            [12, 10],
            [14, 10],
          ],
        ],
        [
          "cabinet",
          2,
          [
            [12, 0],
            [0, 10],
          ],
        ],
      ],
      cells: [
        [
          "bunk",
          2,
          [
            [0, 10],
            [10, 10],
          ],
        ],
        ["bench_seats", 1, [[6, 10]]],
        ["lockers", 1, [[10, 0]]],
      ],
    },
  },
  {
    label: "Station round an open squad room",
    extent: { width: 30, height: 30 },
    rooms: [
      room("reception", "reception", 2, 2, 12, 6),
      room("work", "workspace", 2, 10, 14, 10),
      room("cells", "workspace", 16, 2, 12, 6),
      room("interview", "meeting", 18, 10, 10, 6),
      room("service", "service", 18, 18, 10, 10),
      room("lockers", "workspace", 2, 22, 14, 6),
    ],
    doors: [
      ["reception", "work", 6, 8, 4, 2],
      ["reception", "cells", 14, 2],
      ["work", "interview", 16, 14],
      ["work", "lockers", 6, 20],
      ["lockers", "service", 16, 24],
      ["interview", "service", 22, 16],
    ],
    bars: [
      { x: 18.75, y: 4, width: 0.5, height: 4 },
      { x: 20, y: 4.75, width: 2, height: 0.5 },
      { x: 24.75, y: 4, width: 0.5, height: 4 },
    ],
    furniture: {
      reception: [
        ["reception", 1, [[6, 2]]],
        [
          "bench_seats",
          2,
          [
            [0, 4],
            [2, 0],
          ],
        ],
      ],
      work: [
        [
          "workstation",
          5,
          [
            [2, 2],
            [6, 4],
            [10, 0],
            [2, 6],
            [10, 6],
          ],
        ],
        [
          "cabinet",
          2,
          [
            [0, 8],
            [8, 8],
          ],
        ],
      ],
      cells: [
        [
          "bunk",
          2,
          [
            [4, 4],
            [10, 4],
          ],
        ],
      ],
      interview: [
        ["plain_table", 1, [[4, 2]]],
        ["cabinet", 1, [[8, 4]]],
      ],
      service: [
        [
          "shelving",
          2,
          [
            [2, 8],
            [6, 8],
          ],
        ],
        [
          "cabinet",
          2,
          [
            [8, 2],
            [8, 4],
          ],
        ],
      ],
      lockers: [
        [
          "lockers",
          4,
          [
            [2, 4],
            [6, 4],
            [8, 4],
            [10, 4],
          ],
        ],
        ["bench_seats", 1, [[8, 0]]],
      ],
    },
  },
];

/** Two engines nose to the street, and everything the crew need within ten seconds of them. */
export const FIREHALL: RoomPlan[] = [
  {
    label: "Engine bay and crew rooms",
    extent: { width: 34, height: 28 },
    rooms: [
      room("reception", "reception", 2, 2, 8, 6),
      room("bay", "workbay", 12, 2, 20, 14),
      room("service", "service", 2, 10, 8, 6),
      room("bunks", "workspace", 2, 18, 12, 8),
      room("mess", "seating", 16, 18, 16, 8),
    ],
    doors: [
      ["reception", "bay", 10, 4],
      ["reception", "service", 4, 8],
      ["service", "bay", 10, 12],
      ["service", "bunks", 4, 16],
      ["bay", "mess", 24, 16],
      ["bunks", "mess", 14, 22],
      ["bay", "outside", 16, 0, 4, 2],
      ["bay", "outside", 26, 0, 4, 2],
    ],
    furniture: {
      reception: [
        ["control_desk", 1, [[4, 4]]],
        ["lockers", 1, [[6, 0]]],
      ],
      bay: [
        [
          "fire_engine",
          2,
          [
            [4, 2],
            [14, 2],
          ],
          "x",
        ],
        [
          "gear_rack",
          4,
          [
            [8, 12],
            [10, 12],
            [16, 12],
            [18, 12],
          ],
        ],
        ["work_bench", 1, [[4, 12]]],
      ],
      service: [
        [
          "lockers",
          2,
          [
            [4, 4],
            [6, 4],
          ],
        ],
        ["cabinet", 1, [[4, 0]]],
      ],
      bunks: [
        [
          "bunk",
          4,
          [
            [2, 6],
            [4, 6],
            [6, 6],
            [8, 6],
          ],
        ],
        [
          "lockers",
          2,
          [
            [6, 0],
            [8, 0],
          ],
        ],
      ],
      mess: [
        [
          "kitchen_unit",
          2,
          [
            [12, 6],
            [14, 6],
          ],
        ],
        [
          "dining_table",
          3,
          [
            [4, 2],
            [8, 4],
            [12, 2],
          ],
        ],
        ["sofa", 1, [[4, 6]]],
        ["television", 1, [[0, 4]], "x"],
      ],
    },
  },
];

/** Triage at the front, an open ward behind it and theatres off to the side. */
export const HOSPITAL: RoomPlan[] = [
  {
    label: "Triage, theatres and an open ward",
    extent: { width: 34, height: 30 },
    rooms: [
      room("reception", "reception", 2, 2, 16, 8),
      room("surgery", "workspace", 20, 2, 12, 8),
      room("ward", "workspace", 2, 12, 20, 16),
      room("service", "service", 24, 12, 8, 6),
      room("office", "workspace", 24, 20, 8, 8),
    ],
    doors: [
      ["reception", "ward", 8, 10, 4, 2],
      ["reception", "surgery", 18, 4],
      ["surgery", "service", 28, 10],
      ["service", "ward", 22, 14],
      ["office", "ward", 22, 22],
    ],
    furniture: {
      reception: [
        ["reception", 1, [[10, 2]]],
        [
          "bench_seats",
          4,
          [
            [0, 6],
            [2, 6],
            [4, 2],
            [2, 2],
          ],
        ],
        ["vending", 1, [[12, 6]]],
      ],
      surgery: [
        [
          "operating",
          2,
          [
            [2, 4],
            [8, 4],
          ],
        ],
        ["cabinet", 1, [[10, 0]]],
      ],
      ward: [
        [
          "ward_bed",
          9,
          [
            [2, 14],
            [6, 14],
            [10, 14],
            [14, 14],
            [18, 14],
            [4, 6],
            [8, 6],
            [12, 6],
            [16, 6],
          ],
        ],
        [
          "cabinet",
          2,
          [
            [0, 0],
            [0, 4],
          ],
          "x",
        ],
      ],
      service: [
        ["shelving", 1, [[2, 4]]],
        ["cabinet", 1, [[6, 0]]],
      ],
      office: [
        ["desk", 1, [[4, 4]]],
        ["bookcase", 1, [[6, 6]]],
        ["cabinet", 1, [[4, 0]]],
      ],
    },
  },
];

/** A lobby you do not linger in and two gangways of stacked cubes. */
export const CUBES: RoomPlan[] = [
  {
    label: "Gangways of sleeping cubes",
    extent: { width: 28, height: 26 },
    rooms: [
      room("reception", "reception", 2, 2, 12, 6),
      room("service", "service", 16, 2, 10, 6),
      room("cubes", "workspace", 2, 10, 24, 14),
    ],
    doors: [
      ["reception", "cubes", 6, 8, 4, 2],
      ["service", "cubes", 20, 8],
      ["reception", "service", 14, 4],
    ],
    furniture: {
      reception: [
        ["vending", 1, [[0, 4]]],
        ["bench_seats", 1, [[10, 0]]],
        ["lockers", 1, [[10, 4]]],
      ],
      service: [
        [
          "lockers",
          2,
          [
            [4, 4],
            [6, 4],
          ],
        ],
        ["cabinet", 1, [[4, 0]]],
      ],
      cubes: [
        [
          "capsules",
          18,
          [
            [2, 12],
            [4, 12],
            [6, 12],
            [8, 12],
            [10, 12],
            [12, 12],
            [14, 12],
            [16, 12],
            [18, 12],
            [20, 12],
            [22, 12],
            [4, 6],
            [6, 6],
            [8, 6],
            [12, 6],
            [14, 6],
            [16, 6],
            [18, 6],
          ],
        ],
      ],
    },
  },
  {
    label: "Cubes down both sides of a gangway",
    extent: { width: 22, height: 32 },
    rooms: [
      room("reception", "reception", 2, 2, 18, 6),
      room("cubes", "workspace", 2, 10, 12, 20),
      room("service", "service", 16, 10, 4, 20),
    ],
    doors: [
      ["reception", "cubes", 8, 8, 4, 2],
      ["cubes", "service", 14, 14],
      ["cubes", "service", 14, 26],
    ],
    furniture: {
      reception: [
        [
          "bench_seats",
          2,
          [
            [0, 4],
            [2, 4],
          ],
        ],
        ["vending", 1, [[12, 4]]],
        ["lockers", 1, [[14, 0]]],
      ],
      cubes: [
        [
          "capsules",
          8,
          [
            [0, 4],
            [0, 6],
            [0, 8],
            [0, 10],
            [0, 12],
            [0, 14],
            [0, 16],
            [0, 18],
          ],
          "x",
        ],
        [
          "capsules",
          4,
          [
            [4, 18],
            [6, 18],
            [8, 18],
            [10, 18],
          ],
        ],
        [
          "capsules",
          3,
          [
            [6, 6],
            [6, 8],
            [6, 10],
          ],
          "x",
        ],
      ],
      service: [
        [
          "lockers",
          2,
          [
            [2, 18],
            [0, 18],
          ],
        ],
        ["cabinet", 1, [[2, 8]]],
      ],
    },
  },
];

/** Pews either side of an aisle, an altar at the end of it and somewhere to feed people. */
export const HALLS: RoomPlan[] = [
  {
    label: "Nave with a side hall",
    extent: { width: 26, height: 34 },
    rooms: [
      room("reception", "reception", 2, 2, 22, 4),
      room("seating", "seating", 2, 8, 22, 18),
      room("side", "seating", 2, 28, 12, 4),
      room("service", "service", 16, 28, 8, 4),
    ],
    doors: [
      ["reception", "seating", 10, 6, 6, 2],
      ["seating", "side", 4, 26],
      ["seating", "service", 20, 26],
    ],
    furniture: {
      reception: [
        ["bench_seats", 1, [[18, 2]]],
        ["low_table", 1, [[4, 2]]],
      ],
      seating: [
        ["altar", 1, [[8, 16]]],
        [
          "pews",
          6,
          [
            [2, 4],
            [16, 4],
            [2, 8],
            [16, 8],
            [2, 12],
            [16, 12],
          ],
        ],
      ],
      side: [
        [
          "dining_table",
          2,
          [
            [4, 2],
            [8, 2],
          ],
        ],
      ],
      service: [
        ["wardrobe", 1, [[4, 2]]],
        ["bookcase", 1, [[2, 2]]],
      ],
    },
  },
];

/** Rows of benches looking down at whatever is on the slab. */
export const LECTURES: RoomPlan[] = [
  {
    label: "Teaching theatre",
    extent: { width: 26, height: 28 },
    rooms: [
      room("reception", "reception", 2, 2, 22, 4),
      room("seating", "seating", 2, 8, 22, 12),
      room("service", "service", 2, 22, 22, 4),
    ],
    doors: [
      ["reception", "seating", 10, 6, 6, 2],
      ["seating", "service", 4, 20],
    ],
    furniture: {
      reception: [
        [
          "bench_seats",
          4,
          [
            [2, 2],
            [4, 2],
            [16, 2],
            [18, 2],
          ],
        ],
        ["bookcase", 1, [[20, 0]]],
      ],
      seating: [
        ["operating", 1, [[10, 8]]],
        [
          "pews",
          4,
          [
            [2, 2],
            [16, 2],
            [2, 6],
            [16, 6],
          ],
        ],
        ["control_desk", 1, [[16, 10]]],
      ],
      service: [
        [
          "shelving",
          2,
          [
            [8, 2],
            [14, 2],
          ],
        ],
        ["cabinet", 1, [[20, 0]]],
      ],
    },
  },
];

/** A chapel at the front, the fire at the back and a cold room between. */
export const CREMATORIA: RoomPlan[] = [
  {
    label: "Chapel, cold room and furnaces",
    extent: { width: 28, height: 30 },
    rooms: [
      room("reception", "reception", 2, 2, 10, 6),
      room("seating", "seating", 2, 10, 14, 18),
      room("cold", "workspace", 14, 2, 12, 6),
      room("service", "service", 18, 10, 8, 18),
    ],
    doors: [
      ["reception", "seating", 6, 8],
      ["reception", "cold", 12, 4],
      ["cold", "service", 20, 8],
      ["seating", "service", 16, 20],
    ],
    furniture: {
      reception: [
        ["desk", 1, [[4, 2]]],
        ["bench_seats", 1, [[8, 0]]],
      ],
      seating: [
        ["altar", 1, [[4, 16]]],
        [
          "pews",
          3,
          [
            [2, 4],
            [8, 4],
            [2, 8],
          ],
        ],
        [
          "garden",
          2,
          [
            [0, 16],
            [10, 16],
          ],
        ],
      ],
      cold: [
        [
          "coffin",
          3,
          [
            [2, 4],
            [4, 4],
            [10, 4],
          ],
        ],
      ],
      service: [
        [
          "furnace",
          2,
          [
            [2, 16],
            [6, 16],
          ],
        ],
        ["coffin", 1, [[4, 8]]],
        ["work_bench", 1, [[4, 2]]],
      ],
    },
  },
];

/** Benches you may not touch, behind a desk that would like to see a badge. */
export const LABS: RoomPlan[] = [
  {
    label: "Front desk, offices and a wet lab",
    extent: { width: 32, height: 28 },
    rooms: [
      room("reception", "reception", 2, 2, 10, 6),
      room("office", "workspace", 14, 2, 16, 6),
      room("lab", "workspace", 2, 10, 18, 16),
      room("clean", "workspace", 22, 10, 8, 8),
      room("service", "service", 22, 20, 8, 6),
    ],
    doors: [
      ["reception", "lab", 6, 8],
      ["reception", "office", 12, 4],
      ["office", "lab", 16, 8],
      ["lab", "clean", 20, 14],
      ["lab", "service", 20, 22],
    ],
    furniture: {
      reception: [
        ["reception", 1, [[4, 2]]],
        ["garden", 1, [[8, 0]]],
      ],
      office: [
        [
          "workstation",
          3,
          [
            [4, 2],
            [8, 2],
            [12, 2],
          ],
        ],
        ["cabinet", 1, [[14, 0]]],
      ],
      lab: [
        [
          "lab_bench",
          5,
          [
            [2, 4],
            [10, 4],
            [2, 8],
            [10, 8],
            [6, 14],
          ],
        ],
        [
          "cold_case",
          2,
          [
            [12, 14],
            [14, 14],
          ],
        ],
        ["cabinet", 1, [[2, 14]]],
      ],
      clean: [
        ["operating", 1, [[2, 4]]],
        ["control_desk", 1, [[6, 0]]],
      ],
      service: [
        [
          "server",
          2,
          [
            [4, 4],
            [6, 4],
          ],
        ],
        ["bookcase", 1, [[2, 4]]],
      ],
    },
  },
];

/** A set with cameras round it, a gallery that runs it and a sofa to wait on. */
export const STUDIOS: RoomPlan[] = [
  {
    label: "Studio floor and control room",
    extent: { width: 32, height: 30 },
    rooms: [
      room("reception", "reception", 2, 2, 12, 6),
      room("green", "seating", 16, 2, 14, 6),
      room("studio", "performance", 2, 10, 18, 18),
      room("control", "workspace", 22, 10, 8, 10),
      room("service", "service", 22, 22, 8, 6),
    ],
    doors: [
      ["reception", "studio", 6, 8, 4, 2],
      ["reception", "green", 14, 4],
      ["green", "control", 26, 8],
      ["studio", "control", 20, 14],
      ["studio", "service", 20, 24],
    ],
    furniture: {
      reception: [
        ["reception", 1, [[6, 2]]],
        ["sofa", 1, [[0, 4]]],
      ],
      green: [
        ["sofa_set", 1, [[4, 2]]],
        ["bar_run", 1, [[10, 4]]],
        ["wardrobe", 1, [[8, 0]]],
      ],
      studio: [
        ["judges_bench", 1, [[6, 14]]],
        [
          "camera",
          3,
          [
            [4, 8],
            [8, 6],
            [12, 8],
          ],
        ],
        ["sofa", 1, [[12, 14]]],
        ["clothes_rail", 1, [[14, 2]]],
      ],
      control: [
        [
          "control_desk",
          3,
          [
            [2, 8],
            [4, 8],
            [6, 8],
          ],
        ],
        ["workstation", 1, [[4, 2]]],
      ],
      service: [
        ["shelving", 1, [[2, 4]]],
        ["server", 1, [[0, 0]], "x"],
      ],
    },
  },
];

/** White space, good lamps and a price on everything. */
export const GALLERIES: RoomPlan[] = [
  {
    label: "Open gallery with a back room",
    extent: { width: 28, height: 30 },
    rooms: [
      room("reception", "reception", 2, 2, 24, 14),
      room("back", "seating", 2, 18, 14, 10),
      room("service", "service", 18, 18, 8, 10),
    ],
    doors: [
      ["reception", "back", 6, 16, 4, 2],
      ["reception", "service", 20, 16],
      ["back", "service", 16, 24],
    ],
    furniture: {
      reception: [
        [
          "plinth",
          6,
          [
            [4, 4],
            [10, 4],
            [16, 4],
            [6, 10],
            [12, 10],
            [18, 8],
          ],
        ],
        ["bar_run", 1, [[14, 12]]],
        ["bench_seats", 1, [[22, 0]]],
      ],
      back: [
        ["sofa_set", 1, [[8, 6]]],
        [
          "plinth",
          2,
          [
            [2, 6],
            [4, 2],
          ],
        ],
      ],
      service: [
        ["shelving", 1, [[4, 8]]],
        ["work_bench", 1, [[2, 2]]],
      ],
    },
  },
];

/** Marble in front of the glass, paper behind it and steel behind that. */
export const BANKS: RoomPlan[] = [
  {
    label: "Banking hall and vault",
    extent: { width: 32, height: 30 },
    rooms: [
      room("reception", "reception", 2, 2, 20, 14),
      room("office", "workspace", 24, 2, 6, 6),
      room("loans", "workspace", 24, 10, 6, 6),
      room("work", "workspace", 2, 18, 14, 10),
      room("service", "service", 18, 18, 12, 10),
    ],
    doors: [
      ["reception", "office", 22, 4],
      ["reception", "loans", 22, 12],
      ["reception", "work", 4, 16],
      ["work", "service", 16, 22],
    ],
    furniture: {
      reception: [
        [
          "teller_counter",
          3,
          [
            [6, 8],
            [10, 8],
            [14, 8],
          ],
        ],
        [
          "sofa",
          2,
          [
            [8, 2],
            [12, 2],
          ],
        ],
        [
          "garden",
          2,
          [
            [4, 0],
            [16, 0],
          ],
        ],
        [
          "cabinet",
          2,
          [
            [10, 12],
            [14, 12],
          ],
        ],
      ],
      office: [["desk", 1, [[2, 2]]]],
      loans: [["desk", 1, [[2, 2]]]],
      work: [
        [
          "workstation",
          4,
          [
            [4, 2],
            [8, 2],
            [4, 6],
            [8, 6],
          ],
        ],
        ["cabinet", 1, [[12, 8]]],
      ],
      service: [
        [
          "deposit_boxes",
          5,
          [
            [2, 8],
            [4, 8],
            [6, 8],
            [8, 8],
            [10, 8],
          ],
        ],
        ["plain_table", 1, [[6, 4]]],
      ],
    },
  },
];

/** A public lobby, a chamber with a raised bench, and the rooms where it is really decided. */
export const CIVIC: RoomPlan[] = [
  {
    label: "Lobby and chamber",
    extent: { width: 34, height: 32 },
    rooms: [
      room("reception", "reception", 2, 2, 30, 6),
      room("seating", "seating", 2, 10, 20, 20),
      room("office", "workspace", 24, 10, 8, 10),
      room("service", "service", 24, 22, 8, 8),
    ],
    doors: [
      ["reception", "seating", 10, 8, 4, 2],
      ["reception", "office", 26, 8],
      ["seating", "office", 22, 14],
      ["seating", "service", 22, 26],
    ],
    furniture: {
      reception: [
        ["reception", 1, [[16, 2]]],
        [
          "bench_seats",
          4,
          [
            [0, 4],
            [2, 4],
            [26, 4],
            [28, 4],
          ],
        ],
        [
          "garden",
          2,
          [
            [6, 0],
            [24, 0],
          ],
        ],
      ],
      seating: [
        [
          "judges_bench",
          2,
          [
            [6, 16],
            [10, 16],
          ],
        ],
        [
          "pews",
          6,
          [
            [2, 2],
            [14, 2],
            [2, 6],
            [14, 6],
            [2, 10],
            [14, 10],
          ],
        ],
      ],
      office: [
        [
          "desk",
          2,
          [
            [4, 2],
            [4, 6],
          ],
        ],
        [
          "bookcase",
          2,
          [
            [2, 8],
            [6, 8],
          ],
        ],
      ],
      service: [
        ["shelving", 1, [[2, 6]]],
        ["bookcase", 1, [[6, 6]]],
        ["cabinet", 1, [[6, 0]]],
      ],
    },
  },
];

/** Not much stock, a great deal of space round it and somewhere to try it on. */
export const BOUTIQUES: RoomPlan[] = [
  {
    label: "Showroom and fitting room",
    extent: { width: 26, height: 26 },
    rooms: [
      room("reception", "reception", 2, 2, 22, 12),
      room("fitting", "workspace", 2, 16, 10, 8),
      room("service", "service", 14, 16, 10, 8),
    ],
    doors: [
      ["reception", "fitting", 6, 14],
      ["reception", "service", 18, 14],
      ["fitting", "service", 12, 20],
    ],
    furniture: {
      reception: [
        ["shop_counter", 1, [[12, 6]]],
        [
          "clothes_rail",
          4,
          [
            [0, 10],
            [2, 10],
            [8, 10],
            [10, 10],
          ],
        ],
        [
          "plinth",
          3,
          [
            [4, 4],
            [8, 4],
            [18, 0],
          ],
        ],
        ["sofa", 1, [[20, 10]]],
      ],
      fitting: [
        ["plinth", 1, [[4, 2]]],
        ["sofa", 1, [[8, 6]]],
        ["wardrobe", 1, [[2, 6]]],
      ],
      service: [
        ["shelving", 1, [[2, 6]]],
        ["clothes_rail", 1, [[8, 6]]],
        ["work_bench", 1, [[4, 0]]],
      ],
    },
  },
];

/** You say what you want through the grille and it comes back out, or it does not. */
export const COUNTERS: RoomPlan[] = [
  {
    label: "Counter with the stock behind it",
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
        [
          "cage_counter",
          4,
          [
            [2, 6],
            [6, 6],
            [10, 6],
            [14, 6],
          ],
        ],
        [
          "shelving",
          2,
          [
            [6, 10],
            [10, 10],
          ],
        ],
        ["bench_seats", 1, [[0, 4]], "x"],
        ["bookcase", 1, [[0, 10]]],
      ],
      service: [["shelving", 1, [[4, 4]]]],
      workshop: [
        ["work_bench", 1, [[4, 4]]],
        ["cabinet", 1, [[2, 4]]],
      ],
    },
  },
  {
    label: "Counter across the front, workroom at the side",
    extent: { width: 28, height: 20 },
    rooms: [
      room("reception", "reception", 2, 2, 14, 16),
      room("service", "service", 18, 2, 8, 6),
      room("workshop", "workspace", 18, 10, 8, 8),
    ],
    doors: [
      ["reception", "service", 16, 4],
      ["reception", "workshop", 16, 12],
    ],
    furniture: {
      reception: [
        [
          "cage_counter",
          3,
          [
            [0, 8],
            [4, 8],
            [8, 8],
          ],
        ],
        [
          "shelving",
          2,
          [
            [2, 14],
            [6, 14],
          ],
        ],
        ["bookcase", 1, [[10, 14]]],
        ["bench_seats", 1, [[0, 4]], "x"],
      ],
      service: [["shelving", 1, [[2, 4]]]],
      workshop: [
        ["work_bench", 1, [[2, 6]]],
        ["cabinet", 1, [[6, 6]]],
      ],
    },
  },
];

/** What the tenants of a block share: a lobby, a lounge, a laundry and somebody's door. */
export const COMMONS: RoomPlan[] = [
  {
    label: "Lounge, laundry and the first flat",
    extent: { width: 30, height: 28 },
    rooms: [
      room("reception", "reception", 2, 2, 12, 6),
      room("service", "service", 16, 2, 12, 6),
      room("seating", "seating", 2, 10, 16, 16),
      room("bedroom", "workspace", 20, 10, 8, 16),
    ],
    doors: [
      ["reception", "seating", 6, 8, 4, 2],
      ["reception", "service", 14, 4],
      ["service", "bedroom", 24, 8],
      ["seating", "bedroom", 18, 16],
    ],
    furniture: {
      reception: [
        ["sofa", 1, [[0, 4]]],
        ["garden", 1, [[10, 0]]],
        ["vending", 1, [[8, 4]]],
      ],
      service: [
        [
          "kitchen_unit",
          2,
          [
            [4, 4],
            [6, 4],
          ],
        ],
        ["lockers", 1, [[8, 0]]],
      ],
      seating: [
        ["sofa_set", 1, [[2, 6]]],
        ["television", 1, [[0, 4]], "x"],
        [
          "arcade",
          2,
          [
            [8, 14],
            [10, 14],
          ],
        ],
        [
          "dining_table",
          2,
          [
            [10, 4],
            [10, 8],
          ],
        ],
        ["bar_run", 1, [[2, 14]]],
        ["garden", 1, [[14, 14]]],
      ],
      bedroom: [
        ["bed", 1, [[2, 14]]],
        ["wardrobe", 1, [[4, 14]]],
        ["kitchen_unit", 1, [[6, 0]]],
        ["sofa", 1, [[4, 6]]],
      ],
    },
  },
  {
    label: "Long lobby with the lounge behind it",
    extent: { width: 24, height: 34 },
    rooms: [
      room("reception", "reception", 2, 2, 20, 6),
      room("service", "service", 2, 10, 8, 8),
      room("bedroom", "workspace", 2, 20, 8, 12),
      room("seating", "seating", 12, 10, 10, 22),
    ],
    doors: [
      ["reception", "seating", 14, 8, 4, 2],
      ["reception", "service", 4, 8],
      ["service", "bedroom", 4, 18],
      ["seating", "bedroom", 10, 24],
    ],
    furniture: {
      reception: [
        ["vending", 1, [[6, 4]]],
        ["sofa", 1, [[10, 4]]],
        ["garden", 1, [[18, 4]]],
      ],
      service: [
        [
          "kitchen_unit",
          2,
          [
            [4, 6],
            [6, 6],
          ],
        ],
        ["lockers", 1, [[0, 4]], "x"],
      ],
      seating: [
        ["sofa_set", 1, [[2, 8]]],
        ["television", 1, [[0, 6]], "x"],
        [
          "dining_table",
          2,
          [
            [6, 4],
            [6, 14],
          ],
        ],
        [
          "arcade",
          2,
          [
            [2, 20],
            [4, 20],
          ],
        ],
        ["garden", 1, [[8, 20]]],
      ],
      bedroom: [
        ["bed", 1, [[2, 10]]],
        ["wardrobe", 1, [[4, 10]]],
        ["kitchen_unit", 1, [[0, 4]], "x"],
      ],
    },
  },
  {
    label: "Lounge at the front, flats behind",
    extent: { width: 32, height: 26 },
    rooms: [
      room("reception", "reception", 2, 2, 10, 8),
      room("seating", "seating", 14, 2, 16, 12),
      room("service", "service", 2, 12, 10, 12),
      room("bedroom", "workspace", 14, 16, 16, 8),
    ],
    doors: [
      ["reception", "seating", 12, 4, 2, 4],
      ["reception", "service", 4, 10],
      ["seating", "bedroom", 20, 14],
      ["service", "bedroom", 12, 18],
    ],
    furniture: {
      reception: [
        ["vending", 1, [[4, 6]]],
        ["garden", 1, [[6, 0]]],
      ],
      seating: [
        ["sofa_set", 1, [[2, 8]]],
        ["television", 1, [[0, 8]], "x"],
        [
          "dining_table",
          2,
          [
            [10, 2],
            [12, 6],
          ],
        ],
        ["bar_run", 1, [[8, 10]]],
        ["arcade", 1, [[12, 10]]],
        ["garden", 1, [[14, 0]]],
      ],
      service: [
        [
          "kitchen_unit",
          2,
          [
            [2, 10],
            [4, 10],
          ],
        ],
        ["lockers", 1, [[6, 10]]],
        ["bench_seats", 1, [[0, 4]], "x"],
      ],
      bedroom: [
        ["bed", 1, [[2, 6]]],
        ["wardrobe", 1, [[4, 6]]],
        ["sofa", 1, [[10, 6]]],
        ["kitchen_unit", 1, [[14, 6]]],
        ["plain_table", 1, [[10, 2]]],
      ],
    },
  },
];

/** Warm water, warmer towels and treatment rooms with the doors shut. */
export const SPAS: RoomPlan[] = [
  {
    label: "Baths and treatment rooms",
    extent: { width: 30, height: 28 },
    rooms: [
      room("reception", "reception", 2, 2, 12, 6),
      room("treatment", "workspace", 16, 2, 12, 6),
      room("baths", "seating", 2, 10, 16, 16),
      room("service", "service", 20, 10, 8, 16),
    ],
    doors: [
      ["reception", "baths", 6, 8, 4, 2],
      ["reception", "treatment", 14, 4],
      ["treatment", "service", 24, 8],
      ["baths", "service", 18, 18],
    ],
    furniture: {
      reception: [
        ["reception", 1, [[6, 2]]],
        ["sofa", 1, [[0, 4]]],
      ],
      treatment: [
        [
          "ward_bed",
          2,
          [
            [4, 4],
            [10, 4],
          ],
        ],
        ["cabinet", 1, [[6, 0]]],
      ],
      baths: [
        [
          "hot_tub",
          4,
          [
            [4, 4],
            [10, 4],
            [4, 10],
            [10, 10],
          ],
        ],
        [
          "garden",
          3,
          [
            [14, 14],
            [8, 14],
            [14, 0],
          ],
        ],
        [
          "sofa",
          2,
          [
            [2, 14],
            [10, 14],
          ],
        ],
      ],
      service: [
        [
          "lockers",
          3,
          [
            [2, 14],
            [4, 14],
            [6, 14],
          ],
        ],
        ["shelving", 1, [[2, 6]]],
      ],
    },
  },
];

/** Two rooms and a store. One of them has a chair in it and a light over the chair. */
export const BACKROOMS: RoomPlan[] = [
  {
    label: "Waiting room and surgery",
    extent: { width: 20, height: 22 },
    rooms: [
      room("reception", "reception", 2, 2, 16, 6),
      room("surgery", "workspace", 2, 10, 10, 10),
      room("service", "service", 14, 10, 4, 10),
    ],
    doors: [
      ["reception", "surgery", 6, 8],
      ["reception", "service", 14, 8],
      ["surgery", "service", 12, 16],
    ],
    furniture: {
      reception: [
        ["shop_counter", 1, [[8, 2]]],
        [
          "bench_seats",
          2,
          [
            [0, 4],
            [2, 0],
          ],
        ],
      ],
      surgery: [
        ["operating", 1, [[2, 4]]],
        ["bed", 1, [[2, 8]]],
        ["cabinet", 1, [[6, 8]]],
        ["cold_case", 1, [[8, 0]]],
      ],
      service: [
        ["cabinet", 1, [[2, 8]]],
        ["lockers", 1, [[2, 0]]],
      ],
    },
  },
  {
    label: "Shop in front, surgery off the side",
    extent: { width: 28, height: 18 },
    rooms: [
      room("reception", "reception", 2, 2, 10, 14),
      room("surgery", "workspace", 14, 2, 12, 8),
      room("service", "service", 14, 12, 12, 4),
    ],
    doors: [
      ["reception", "surgery", 12, 4],
      ["reception", "service", 12, 12],
      ["surgery", "service", 18, 10],
    ],
    furniture: {
      reception: [
        ["shop_counter", 1, [[2, 6]]],
        ["bench_seats", 1, [[0, 4]], "x"],
        ["shelving", 1, [[2, 12]]],
      ],
      surgery: [
        ["operating", 1, [[6, 2]]],
        ["bed", 1, [[8, 6]]],
        ["cabinet", 1, [[10, 6]]],
        ["cold_case", 1, [[2, 6]]],
      ],
      service: [
        ["cabinet", 1, [[6, 2]]],
        ["lockers", 1, [[8, 2]]],
      ],
    },
  },
  {
    label: "Shop, then the surgery behind it",
    extent: { width: 18, height: 32 },
    rooms: [
      room("reception", "reception", 2, 2, 14, 8),
      room("surgery", "workspace", 2, 12, 14, 10),
      room("service", "service", 2, 24, 14, 6),
    ],
    doors: [
      ["reception", "surgery", 4, 10],
      ["surgery", "service", 12, 22],
    ],
    furniture: {
      reception: [
        ["shop_counter", 1, [[6, 2]]],
        ["shelving", 1, [[8, 6]]],
        ["bench_seats", 1, [[0, 6]]],
      ],
      surgery: [
        ["operating", 1, [[6, 4]]],
        ["bed", 1, [[2, 8]]],
        ["cabinet", 1, [[4, 8]]],
        ["cold_case", 1, [[6, 8]]],
      ],
      service: [
        ["cabinet", 1, [[2, 4]]],
        ["lockers", 1, [[4, 4]]],
        ["shelving", 1, [[6, 4]]],
      ],
    },
  },
];

/** Rooms you could lose somebody in, and a study with the door shut. */
export const VILLAS: RoomPlan[] = [
  {
    label: "Great room, study and bedroom",
    extent: { width: 32, height: 28 },
    rooms: [
      room("reception", "reception", 2, 2, 18, 6),
      room("seating", "seating", 2, 10, 18, 16),
      room("study", "workspace", 22, 2, 8, 6),
      room("bedroom", "workspace", 22, 10, 8, 8),
      room("service", "service", 22, 20, 8, 6),
    ],
    doors: [
      ["reception", "seating", 8, 8, 4, 2],
      ["reception", "study", 20, 4],
      ["seating", "bedroom", 20, 12],
      ["seating", "service", 20, 22],
    ],
    furniture: {
      reception: [
        [
          "plinth",
          2,
          [
            [4, 2],
            [12, 2],
          ],
        ],
        [
          "garden",
          2,
          [
            [2, 4],
            [16, 4],
          ],
        ],
        ["bench_seats", 1, [[16, 0]]],
      ],
      seating: [
        [
          "sofa_set",
          2,
          [
            [2, 4],
            [10, 4],
          ],
        ],
        [
          "dining_table",
          2,
          [
            [4, 10],
            [6, 10],
          ],
        ],
        ["bar_run", 1, [[10, 14]]],
        ["bookcase", 1, [[2, 14]]],
        ["garden", 1, [[16, 14]]],
      ],
      study: [
        ["desk", 1, [[4, 2]]],
        [
          "bookcase",
          2,
          [
            [4, 4],
            [6, 4],
          ],
        ],
      ],
      bedroom: [
        ["bed", 1, [[2, 6]]],
        ["wardrobe", 1, [[4, 6]]],
        ["sofa", 1, [[6, 6]]],
      ],
      service: [
        [
          "kitchen_unit",
          2,
          [
            [4, 4],
            [6, 4],
          ],
        ],
        ["cabinet", 1, [[6, 0]]],
      ],
    },
  },
];

/** A counter at the front, and behind it the noise. */
export const KENNELS: RoomPlan[] = [
  {
    label: "Front counter and kennels",
    extent: { width: 28, height: 26 },
    rooms: [
      room("reception", "reception", 2, 2, 12, 8),
      room("surgery", "workspace", 16, 2, 10, 8),
      room("kennels", "workspace", 2, 12, 16, 12),
      room("service", "service", 20, 12, 6, 12),
    ],
    doors: [
      ["reception", "kennels", 6, 10],
      ["reception", "surgery", 14, 4],
      ["surgery", "service", 22, 10],
      ["kennels", "service", 18, 14],
    ],
    // Four runs with their gates open.
    bars: [
      { x: 6.75, y: 18, width: 0.5, height: 6 },
      { x: 10.75, y: 18, width: 0.5, height: 6 },
      { x: 14.75, y: 18, width: 0.5, height: 6 },
    ],
    furniture: {
      reception: [
        ["reception", 1, [[4, 2]]],
        [
          "bench_seats",
          2,
          [
            [0, 6],
            [8, 6],
          ],
        ],
        ["shelving", 1, [[8, 0]]],
      ],
      surgery: [
        ["surgery", 1, [[2, 4]]],
        ["cabinet", 1, [[8, 6]]],
      ],
      kennels: [
        [
          "kennel_bed",
          4,
          [
            [0, 10],
            [6, 10],
            [10, 10],
            [14, 10],
          ],
        ],
        ["cabinet", 1, [[14, 0]]],
      ],
      service: [
        ["shelving", 1, [[2, 10]]],
        ["lockers", 1, [[4, 0]]],
      ],
    },
  },
];

/** Where the wagons come back to, and somebody hoses them out. */
export const DEPOTS: RoomPlan[] = [
  {
    label: "Wagon bay and dispatch",
    extent: { width: 32, height: 26 },
    rooms: [
      room("reception", "reception", 2, 2, 10, 6),
      room("bay", "workbay", 14, 2, 16, 14),
      room("service", "service", 2, 10, 10, 6),
      room("ward", "workspace", 2, 18, 28, 6),
    ],
    doors: [
      ["reception", "bay", 12, 4],
      ["reception", "service", 6, 8],
      ["service", "bay", 12, 12],
      ["service", "ward", 4, 16],
      ["bay", "ward", 20, 16],
      ["bay", "outside", 16, 0, 4, 2],
      ["bay", "outside", 24, 0, 4, 2],
    ],
    furniture: {
      reception: [
        [
          "control_desk",
          2,
          [
            [4, 4],
            [6, 4],
          ],
        ],
        ["bench_seats", 1, [[8, 0]]],
      ],
      bay: [
        [
          "ambulance",
          2,
          [
            [2, 2],
            [10, 2],
          ],
          "x",
        ],
        ["work_bench", 1, [[2, 12]]],
        ["lockers", 1, [[12, 12]]],
      ],
      service: [
        ["shelving", 1, [[4, 4]]],
        ["cabinet", 1, [[8, 0]]],
      ],
      ward: [
        [
          "ward_bed",
          4,
          [
            [4, 4],
            [8, 4],
            [12, 4],
            [16, 4],
          ],
        ],
        ["operating", 1, [[22, 2]]],
        ["cabinet", 1, [[24, 4]]],
      ],
    },
  },
];
