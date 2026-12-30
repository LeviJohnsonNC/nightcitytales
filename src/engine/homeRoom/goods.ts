/** What can be bought for a home and what its walls and floors can be done in
 * (`home-goods.json`, house rule), and what can only be earned (`home-given.json`, the same). */
import data from "@/data/rules/home-goods.json";
import given from "@/data/rules/home-given.json";

export type On = "floor" | "top" | "wall" | "ceiling" | "rug";
export type Category = "sleep" | "seat" | "surface" | "kitchen" | "light" | "fun" | "decor" | "pet";
export type Want =
  | "sleep"
  | "seat"
  | "surface"
  | "storage"
  | "light"
  | "cook"
  | "wash"
  | "fun"
  | "art"
  | "green"
  | "soft";
/** What somebody can do with a thing. */
export type Use =
  | "sleep"
  | "sit"
  | "read"
  | "look"
  | "wash"
  | "cook"
  | "drink"
  | "shower"
  | "watch"
  | "dance"
  | "play"
  | "punch"
  | "game"
  | "water"
  | "soak"
  | "keys"
  | "eat"
  | "fortune"
  | "ride"
  | "feed"
  | "build"
  | "mix"
  | "record"
  | "call"
  | "fix"
  | "jack"
  | "clean"
  /** With a pet, or for one. */
  | "fill"
  | "tease"
  | "fuss"
  | "talk"
  | "listen";
export type Hex = `#${string}`;
export type Good = {
  id: string;
  name: string;
  /** The one place in the city that sells it. Anything else can be ordered from home. */
  shop?: string;
  /** Extra local stock and made-to-order work never occupy one of the rotating slots. */
  offer?: "always" | "weekly" | "work";
  /** Never sold at all: a trophy for something that happened, what their Role has at home, or
   * something a pet came back with. */
  given?: "trophy" | "role" | "find" | "want";
  /** What a Role's own piece has on it at each of its four sizes, smallest first. */
  grows?: readonly string[];
  /** It shows what they really own. */
  shows?: "guns";
  cat: Category;
  price: number;
  /** Across, deep and high, in metres, with its back to the wall. */
  size: readonly [number, number, number];
  on: On;
  line: string;
  want?: Want;
  colors: readonly Hex[];
  /** The other thing it is made of. */
  second?: readonly Hex[];
  /** What it can shine. */
  glow?: readonly Hex[];
  /** How high its top is, if things can be put on it. */
  holds?: number;
  uses?: readonly Use[];
  /** Where on it people sit: across, deep, and how high. */
  sit?: readonly (readonly [number, number, number])[];
  /** Where somebody lies. */
  lie?: readonly [number, number, number];
  light?: {
    at: readonly [number, number, number];
    power: number;
    reach: number;
    /** Only downwards. */
    down?: number;
  };
  /** How high the middle of it hangs. */
  z?: number;
  /** Which picture is on it. */
  picture?: number;
  /** What it is to whoever is not a person (`pets.ts`). */
  pet?: {
    /** It is the pet's, whoever paid. */
    own?: true;
    /** The robot dog comes with it, and goes wherever it goes. */
    dog?: true;
    sort?: Sort;
    /** Where on it one of them sleeps. */
    naps?: readonly (readonly [number, number, number])[];
    scratch?: true;
  };
};
/** What a cat can like best about somewhere to sleep. */
export type Sort = "high" | "snug" | "soft" | "warm";
export type Surface = { name: string; price: number; colors: readonly Hex[] };
export type Side = "back" | "left" | "front" | "right";
export type Opening = { side: Side; at: number; wide: number; from?: number; to?: number };
/** Straight across or straight back, in metres: x, y and then x, y again. */
export type Line = readonly [number, number, number, number];
export type CityView = "stacks" | "sprawl" | "neon" | "towers" | "water";
export type Plan = {
  name: string;
  /** The kind of housing it is, in the book's own list. */
  housing: string;
  /** What it is built like from outside. */
  shell: "container" | "block" | "tower";
  line: string;
  /** What rooms there are, for somebody who cannot see them. */
  rooms: string;
  width: number;
  depth: number;
  /** Walls inside it, from one end to the other, and the ways through them. */
  inner?: readonly Line[];
  doors?: readonly Line[];
  door: Opening;
  /** The first is always on the back wall. */
  windows: readonly Opening[];
  eurobucks: number;
  /** What the landlord leaves the floor and the walls as: one of these for each address. */
  looks: readonly (readonly [string, string])[];
  items: readonly {
    good: string;
    x: number;
    y: number;
    turn: number;
    z?: number;
    color?: number;
  }[];
  mess: readonly (readonly [number, number, number])[];
};
type Data = {
  houseRule: boolean;
  sellShare: number;
  fallbackPay: number;
  step: number;
  tall: number;
  night: Record<"hours" | "evening" | "morning" | "dawn" | "dusk", number>;
  homes: Record<string, Plan>;
  views: Record<CityView, readonly string[]>;
  keepsakes: { roles: Record<string, readonly string[]>; possessions: Record<string, string> };
  cats: readonly (readonly [Category, string])[];
  wants: Record<Want, string>;
  ranks: readonly (readonly [number, string])[];
  walls: Record<string, Surface>;
  floors: Record<string, Surface>;
  goods: readonly Good[];
};
const DATA = data as unknown as Data;
const GIVEN = given as unknown as {
  ranks: readonly number[];
  after: Record<"casings" | "cup" | "board" | "map", readonly number[]> &
    Record<"bobble" | "bell" | "case" | "calendar", number>;
  goods: readonly Good[];
};

export const HOME_GOODS_ARE_HOUSE_RULE = DATA.houseRule;
export const GOODS: readonly Good[] = [...DATA.goods, ...GIVEN.goods];
/** Everything there is to earn, and how much of a thing each takes. */
export const TROPHIES = GIVEN.goods.filter((g) => g.given === "trophy");
export const TROPHIES_AFTER = GIVEN.after;
/** The one thing for whoever got what they wanted. Everybody only wants one of these. */
export const WANTED = GIVEN.goods.filter((g) => g.given === "want");
/** What one of them might bring home. */
export const FINDS = GIVEN.goods.filter((g) => g.given === "find");
/** The Rank each size of a Role's own piece starts at. */
export const ROLE_PIECE_RANKS = GIVEN.ranks;
export const GOOD_CATEGORIES = DATA.cats;
export const WANTS = DATA.wants;
export const HOME_RANKS = DATA.ranks;
export const WALL_SURFACES = DATA.walls;
export const FLOOR_SURFACES = DATA.floors;
export const HOME_PLANS = DATA.homes;
/** What one job pays on the test page, where there are no jobs. */
export const TEST_JOB_PAY = DATA.fallbackPay;
/** How much of its price a thing fetches. */
export const HOME_SELL_SHARE = DATA.sellShare;
/** Furniture moves by this much at a time, in metres. */
export const HOME_STEP = DATA.step;
/** Floor to ceiling. */
export const HOME_TALL = DATA.tall;

export const HOME_NIGHT = DATA.night;

/** What can be ordered from home, and what one place in the city has. */
export const ORDERED = GOODS.filter((g) => !g.shop && !g.given);
export const piecesAt = (place: string) => GOODS.filter((g) => g.shop === place);

const BY_ID = new Map(GOODS.map((g) => [g.id, g]));
export const goodOf = (id: string) => BY_ID.get(id);
export function planOf(id: string): Plan {
  const plan = HOME_PLANS[id];
  if (!plan) throw new Error(`No home called ${id}`);
  return plan;
}

/** What a kind of housing is inside, if anybody has drawn it. */
export const planFor = (housingId: string): string | null =>
  Object.entries(HOME_PLANS).find(([, plan]) => plan.housing === housingId)?.[0] ?? null;
/** What there is to see out of the window, by district. */
export const viewOver = (districtKey: string | null | undefined): CityView =>
  (Object.keys(DATA.views) as CityView[]).find((v) => DATA.views[v].includes(districtKey ?? "")) ??
  "neon";
export const HOME_VIEWS = DATA.views;
/** What somebody brings to the first home they have: for what they do, and for what their
 * Lifepath says they would run back into a fire for. */
export const keepsakesOf = (roleId: string | null, possession: string | null): string[] => [
  ...new Set([
    ...(DATA.keepsakes.roles[roleId ?? ""] ?? []),
    ...(possession && Object.hasOwn(DATA.keepsakes.possessions, possession)
      ? [DATA.keepsakes.possessions[possession]!]
      : []),
  ]),
];
export const KEEPSAKES = DATA.keepsakes;

export type Finish = { finish: string; color: Hex };
/** `finish/#color`, as a home keeps it. */
export function readFinish(text: string): Finish {
  const [finish = "", color = "#777777"] = text.split("/");
  return { finish, color: color as Hex };
}
export const finishKnown = (what: "wall" | "floor", text: string) => {
  const { finish, color } = readFinish(text);
  const all = what === "wall" ? WALL_SURFACES : FLOOR_SURFACES;
  return Object.hasOwn(all, finish) && all[finish]!.colors.includes(color);
};
export const finishPrice = (what: "wall" | "floor", text: string) =>
  (what === "wall" ? WALL_SURFACES : FLOOR_SURFACES)[readFinish(text).finish]?.price ?? 0;
