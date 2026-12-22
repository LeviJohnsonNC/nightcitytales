/** What stands in a police station, a ward, a church, a shop or somebody's flat.
 *
 * Each is one thing or one small group, in its own order from left to right along the
 * wall it faces away from. A plan (`roomPlans.ts`, `publicRoomPlans.ts`) says where it
 * goes and may turn the whole group a quarter; the solver still decides whether it fits. */
import type { ClusterDefinition } from "./sceneClusters";
import type { EnvironmentArt, ZoneKind } from "./sceneEnvironment";

const ROOMS: ZoneKind[] = [
  "reception",
  "workspace",
  "meeting",
  "service",
  "seating",
  "performance",
  "workbay",
];

/** One prop on its own. `art` names each two-metre section of it. */
const alone = (key: string, reason: string, ...art: EnvironmentArt[]): ClusterDefinition => ({
  zones: ROOMS,
  reason,
  members: [{ key, id: "one", x: 0, y: 0, art }],
  dressing: [],
});

/** The same thing twice, side by side. */
const pair = (key: string, reason: string, art: EnvironmentArt): ClusterDefinition => ({
  zones: ROOMS,
  reason,
  members: [
    { key, id: "left", x: 0, y: 0, art: [art] },
    { key, id: "right", x: 2, y: 0, art: [art] },
  ],
  dressing: [],
});

export const ROOM_CLUSTERS: Record<string, ClusterDefinition> = {
  bunk: alone("bunk", "A bunk against the wall of a cell or a dormitory", "bunk"),
  kennel_bed: {
    zones: ROOMS,
    reason: "A raised bed at the back of its run",
    members: [{ key: "bunk", id: "one", label: "a raised kennel bed", x: 0, y: 0, art: ["bunk"] }],
    dressing: [],
  },
  lockers: alone("locker_row", "Lockers stand against the wall they are bolted to", "locker"),
  deposit_boxes: {
    ...alone("locker_row", "Deposit boxes line the wall of the vault", "locker"),
    members: [
      {
        key: "locker_row",
        id: "one",
        label: "a wall of deposit boxes",
        x: 0,
        y: 0,
        art: ["locker"],
      },
    ],
  },
  bench_seats: alone("bench_seats", "Seats for people who have been told to wait", "bench"),
  plain_table: {
    zones: ROOMS,
    reason: "A table and two chairs with room to stand over them",
    members: [{ key: "dining_table", id: "table", x: 0, y: 0, art: ["dining-table"] }],
    dressing: [],
  },
  ward_bed: alone("ward_bed", "A bed on the ward with room to reach whoever is in it", "ward-bed"),
  operating: {
    zones: ROOMS,
    reason: "An operating chair under its lamp with its instruments beside it",
    members: [
      { key: "surgery_chair", id: "chair", x: 0, y: 0, art: ["surgery-chair"] },
      {
        key: "office_storage",
        id: "supplies",
        label: "surgical supplies",
        x: 2,
        y: 0,
        art: ["cabinet"],
      },
    ],
    dressing: [],
  },
  lab_bench: pair("lab_bench", "Two lengths of bench with a clear side to work at", "lab-bench"),
  fire_engine: alone(
    "fire_engine",
    "The engine stands nose to the door it leaves by",
    "engine-cab",
    "engine-pump",
    "engine-body",
    "engine-rear",
  ),
  ambulance: alone(
    "ambulance",
    "The wagon stands nose to the door it leaves by",
    "ambulance-cab",
    "ambulance-body",
    "ambulance-rear",
  ),
  gear_rack: alone("gear_rack", "Coats and helmets hang where the crew run past them", "gear-rack"),
  wardrobe: alone("wardrobe", "A wardrobe against the bedroom wall", "wardrobe"),
  bookcase: alone("bookcase", "Shelves against the wall, full", "bookcase"),
  kitchen_unit: alone("kitchen_unit", "Somewhere to cook and wash up", "stove"),
  television: alone("tv_stand", "A screen for the room to face", "tv"),
  capsules: alone("sleep_capsules", "Sleeping cubes stacked along their gangway", "capsule"),
  hot_tub: alone("hot_tub", "A tub with room to walk round it", "tub"),
  sofa: alone("lounge_seat", "A sofa with its back to the wall", "seat"),
  low_table: alone("cafe_table", "A low table in reach of the sofa", "lounge-table"),
  sofa_set: {
    zones: ROOMS,
    reason: "Two sofas share a low table",
    members: [
      { key: "lounge_seat", id: "far", x: 0, y: 2, art: ["seat"] },
      { key: "cafe_table", id: "table", x: 0, y: 0, art: ["lounge-table"] },
      { key: "lounge_seat", id: "side", x: 2, y: 2, art: ["seat"] },
    ],
    dressing: [],
  },
  pews: pair("pew", "Pews face the front with an aisle to reach them by", "pew"),
  altar: pair("altar", "The altar stands at the head of the aisle", "altar"),
  coffin: alone("coffin", "Somebody waits on trestles for their turn", "coffin"),
  furnace: alone("furnace", "The furnace is built into the end wall", "furnace"),
  clothes_rail: alone("clothes_rail", "Clothes hang where a customer can reach them", "rail"),
  plinth: alone("plinth", "One good thing on a block with room to walk round it", "plinth"),
  camera: alone("studio_camera", "A camera pointed at the set", "camera"),
  control_desk: alone("control_desk", "A desk that faces its own wall of screens", "console"),
  arcade: alone("arcade_cabinet", "Two machines against the wall", "arcade"),
  judges_bench: alone("judges_bench", "Whoever runs the room looks down from here", "dais", "dais"),
  cage_counter: alone("cage_counter", "The stock is behind the grille", "cage", "cage"),
  teller_counter: alone("teller_screen", "Tellers sit behind the glass", "teller", "teller"),
  cold_case: alone("cold_case", "Cold drinks and cold food, lit from inside", "cooler"),
  vending: alone(
    "vending_bank",
    "Machines that sell what the building does not",
    "vending",
    "vending",
  ),
  desk: alone("office_desk", "A desk with its chair", "desk"),
  shelving: alone("steel_shelving", "Shelving along the wall", "shelf", "shelf"),
  cabinet: alone("office_storage", "Drawers and cupboards against the wall", "cabinet"),
  bar_run: alone("bar_counter", "A counter to eat and drink at", "bar", "bar"),
  // Things out of the street and bedroom kits that people keep in any room they like.
  cot: alone("bed", "Somebody sleeps in here", "bed"),
  pot_plants: alone("planter", "Plants where they catch the light", "planter"),
  motorbike: alone("motorcycle", "A motorbike kept where its owner can see it", "motorcycle"),
  crates: alone("freight_crate", "Crates stacked out of the way", "stock"),
  drums: alone("fuel_drums", "Drums rolled against the wall", "drums"),
  fire_drum: alone("fire_drum", "A fire in a drum, to sit round", "fire-drum"),
  speaker_stack: alone("audio_stack", "Speakers stacked against the wall", "speaker"),
  work_bench: alone("workbench", "A bench with its tools over it", "workbench", "workbench"),
};
