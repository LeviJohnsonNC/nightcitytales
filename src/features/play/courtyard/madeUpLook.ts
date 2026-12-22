/** What a room the Game Master made up is finished in, from the words saved with its map:
 * what its walls are made of and what colour, the light, the state it is in. The kind of
 * room it is supplies the rest. Paint only, out of finishes the named places already use. */
import type { RoomColor, RoomKind, RoomLight, RoomLook, RoomState, RoomWalls } from "@/engine";
import { mix, shade, type FloorFinish, type Hex, type PlaceLook } from "./placeLook";

type Decor = PlaceLook["walls"]["decor"][number];

const WALLS: Record<RoomWalls, PlaceLook["walls"]["finish"]> = {
  plaster: "plaster",
  brick: "brick",
  concrete: "concrete",
  tile: "tile",
  wood: "timber",
  metal: "plates",
  panel: "panel",
};
/** The walls in each colour, and what the seats are covered in so that they stand out. */
const COLORS: Record<RoomColor, [wall: Hex, seat: Hex]> = {
  white: ["#a59f90", "#3f6470"],
  grey: ["#767a7c", "#7a4a34"],
  black: ["#403f47", "#7a2f38"],
  brown: ["#775639", "#41604c"],
  red: ["#8a3f38", "#3f4f63"],
  orange: ["#a5673c", "#35596a"],
  yellow: ["#a78c4c", "#5a4a6a"],
  green: ["#5d8060", "#8a5230"],
  blue: ["#4f7390", "#94603c"],
  purple: ["#6a5488", "#8f7038"],
  pink: ["#a56d82", "#41607c"],
};
const LIGHTS: Record<RoomLight, Pick<PlaceLook, "light" | "ambient" | "door">> = {
  lamps: { light: "#ffca90", ambient: "#5e5664", door: "#ffb066" },
  neon: { light: "#d99cff", ambient: "#54497c", door: "#ff5fb0" },
  white: { light: "#e2eeff", ambient: "#6f7a8c", door: "#a8d4ff" },
  dark: { light: "#ad7440", ambient: "#45445c", door: "#a8622f" },
};
/** Signs come in the colour the walls set off. */
const NEON: Partial<Record<RoomColor, Hex>> = {
  red: "#ff6a4c",
  orange: "#ff8a3c",
  yellow: "#ffd24a",
  green: "#54f0a0",
  blue: "#52c8ff",
  white: "#52e0f0",
  grey: "#52e0f0",
};
/** How far everything has gone the colour of dirt. */
const DIRT: Record<RoomState, number> = { kept: 0, worn: 0.08, filthy: 0.26, ruined: 0.36 };

const boards = (color: Hex): FloorFinish => ({ finish: "boards", color });
const tile = (color: Hex): FloorFinish => ({ finish: "tile", color });
const concrete = (color: Hex): FloorFinish => ({ finish: "concrete", color });
const carpet = (color: Hex): FloorFinish => ({ finish: "carpet", color });
const check = (color: Hex, second: Hex): FloorFinish => ({ finish: "check", color, second });

type Kind = {
  floor: PlaceLook["floor"];
  table: PlaceLook["table"];
  counter: PlaceLook["counter"];
  lamp: PlaceLook["lamp"];
  decor: Decor[];
  goods: NonNullable<PlaceLook["goods"]>;
  rug?: boolean;
  stools?: boolean;
};
const home: Kind = {
  floor: {
    main: boards("#5c4632"),
    lounge: boards("#5c4632"),
    work: carpet("#4c4650"),
    back: check("#6a665c", "#4c4a46"),
  },
  table: "wood",
  counter: "timber",
  lamp: "bulb",
  decor: ["pictures", "shelf", "plants"],
  goods: "books",
  rug: true,
};
const ward: Kind = {
  floor: { main: tile("#5c6a6a"), lounge: tile("#586666"), back: tile("#526060") },
  table: "steel",
  counter: "tile",
  lamp: "tube",
  decor: ["cross", "xrays", "notices"],
  goods: "medicine",
};
const KINDS: Record<RoomKind, Kind> = {
  flat: home,
  bedsit: { ...home, decor: ["posters", "shelf", "clock"], goods: "clothes" },
  landing: {
    floor: {
      main: concrete("#56555a"),
      lounge: check("#625f5a", "#484642"),
      work: boards("#564432"),
    },
    table: "wood",
    counter: "painted",
    lamp: "caged",
    decor: ["notices", "vents"],
    goods: "boxes",
  },
  den: {
    floor: { main: concrete("#524f4c"), lounge: concrete("#565350") },
    table: "felt",
    counter: "timber",
    lamp: "pendant",
    decor: ["posters", "shelf"],
    goods: "bottles",
    stools: true,
  },
  bar: {
    floor: { main: boards("#543e2c"), lounge: boards("#4d3928") },
    table: "wood",
    counter: "timber",
    lamp: "pendant",
    decor: ["pictures", "mirrors", "posters"],
    goods: "bottles",
    stools: true,
  },
  diner: {
    floor: { main: check("#6a6258", "#4c4640"), lounge: check("#6a6258", "#4c4640") },
    table: "wood",
    counter: "steel",
    lamp: "lantern",
    decor: ["chalk", "prints"],
    goods: "food",
    stools: true,
  },
  shop: {
    floor: { main: tile("#625c50"), lounge: tile("#5e584c") },
    table: "wood",
    counter: "case",
    lamp: "tube",
    decor: ["shelf", "posters", "notices"],
    goods: "pledges",
  },
  clinic: { ...ward, decor: ["xrays", "notices"] },
  workshop: {
    floor: { main: concrete("#555557"), lounge: concrete("#555557"), work: boards("#54483a") },
    table: "parts",
    counter: "plate",
    lamp: "caged",
    decor: ["pegboard", "hazard"],
    goods: "parts",
  },
  office: {
    floor: { main: carpet("#4c505a"), lounge: carpet("#4c505a"), back: concrete("#525254") },
    table: "wood",
    counter: "timber",
    lamp: "strip",
    decor: ["whiteboard", "maps", "clock"],
    goods: "files",
  },
  hostel: {
    floor: { main: concrete("#525459"), lounge: concrete("#525459"), work: concrete("#4e5055") },
    table: "steel",
    counter: "plate",
    lamp: "strip",
    decor: ["notices", "graffiti"],
    goods: "food",
  },
  hotel: {
    floor: { main: carpet("#5a4448"), lounge: carpet("#5a4448"), work: carpet("#4c4650") },
    table: "wood",
    counter: "timber",
    lamp: "glasslamp",
    decor: ["pictures", "clock"],
    goods: "food",
  },
  chapel: {
    floor: { main: { finish: "flags", color: "#56524e" }, lounge: boards("#4c3a2a") },
    table: "cloth",
    counter: "stone",
    lamp: "caged",
    decor: ["candles", "stainedglass"],
    goods: "books",
  },
  police: {
    floor: { main: tile("#535c62"), lounge: tile("#535c62"), back: concrete("#4c5256") },
    table: "steel",
    counter: "plate",
    lamp: "strip",
    decor: ["notices", "maps", "crest"],
    goods: "files",
  },
  firehall: {
    floor: {
      main: concrete("#5a5754"),
      lounge: check("#665a52", "#4c4642"),
      work: boards("#5a4430"),
      back: concrete("#545250"),
    },
    table: "wood",
    counter: "painted",
    lamp: "caged",
    decor: ["hoses", "clock", "maps"],
    goods: "food",
  },
  hospital: ward,
};

/** What is on the walls: what the kind of room has, given the light and the state it is in. */
function decorOf(look: RoomLook, usual: readonly Decor[]): Decor[] {
  const { light, state } = look;
  const kept: readonly Decor[] =
    state === "ruined" ? ["graffiti", "vents"] : state === "filthy" ? usual.slice(0, 1) : usual;
  return [
    ...kept,
    ...(state === "filthy" ? (["posters", "graffiti"] as const) : []),
    ...(light === "neon" ? (["neon"] as const) : []),
  ];
}

export function madeUpLook(look: RoomLook): PlaceLook {
  const kind = KINDS[look.kind];
  const [wall, seat] = COLORS[look.color];
  const lights = LIGHTS[look.light];
  const neon = look.light === "neon" ? (NEON[look.color] ?? "#ff5fb0") : undefined;
  const dirty = (color: Hex): Hex => mix(color, "#3f392e", DIRT[look.state]);
  const laid = (floor: FloorFinish): FloorFinish => ({
    ...floor,
    color: dirty(floor.color),
    ...(floor.second && { second: dirty(floor.second) }),
  });
  const color = dirty(wall);
  const { main, lounge, ...rest } = kind.floor;
  return {
    name: look.kind,
    why: "Made up by the Game Master, and drawn from the words it used.",
    walls: {
      finish: WALLS[look.walls],
      color,
      lower: shade(color, 0.55),
      trim: neon ?? lights.light,
      decor: decorOf(look, kind.decor),
    },
    floor: {
      main: laid(main),
      lounge: laid(lounge),
      ...Object.fromEntries(Object.entries(rest).map(([part, floor]) => [part, laid(floor)])),
    },
    ...(kind.rug &&
      look.state !== "ruined" && { rug: dirty(mix(shade(seat, 0.75), "#4a423c", 0.45)) }),
    wood: dirty("#74512f"),
    metal: dirty("#7f8688"),
    seat: dirty(seat),
    table: kind.table,
    counter: kind.counter,
    stools: !!kind.stools,
    bottles: ["#7c9a5a", "#b87a3a"],
    lamp:
      look.light === "neon"
        ? "tube"
        : look.light === "white"
          ? "strip"
          : look.light === "dark"
            ? "bulb"
            : kind.lamp,
    light: neon ? mix(neon, "#ffffff", 0.35) : lights.light,
    door: neon ?? lights.door,
    ambient: neon ? mix(lights.ambient, neon, 0.08) : lights.ambient,
    ...(neon && { glow: neon }),
    goods: kind.goods,
    linen: dirty(mix(seat, "#d8d0c0", 0.35)),
  };
}
