/** What can be bought for a home and what its walls and floors can be done in
 * (`home-goods.json`, house rule). */
import data from "@/data/rules/home-goods.json";

export type On = "floor" | "top" | "wall" | "ceiling" | "rug";
export type Category = "sleep" | "seat" | "surface" | "kitchen" | "light" | "fun" | "decor";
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
  | "water";
export type Hex = `#${string}`;
export type Good = {
  id: string;
  name: string;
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
};
export type Surface = { name: string; price: number; colors: readonly Hex[] };
export type Side = "back" | "left" | "front" | "right";
export type Opening = { side: Side; at: number; wide: number; from?: number; to?: number };
export type Plan = {
  name: string;
  /** The kind of housing it is, in the book's own list. */
  housing: string;
  line: string;
  width: number;
  depth: number;
  door: Opening;
  windows: readonly Opening[];
  eurobucks: number;
  floor: string;
  wall: string;
  items: readonly { good: string; x: number; y: number; turn: number; z?: number }[];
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
  cats: readonly (readonly [Category, string])[];
  wants: Record<Want, string>;
  ranks: readonly (readonly [number, string])[];
  walls: Record<string, Surface>;
  floors: Record<string, Surface>;
  goods: readonly Good[];
};
const DATA = data as unknown as Data;

export const HOME_GOODS_ARE_HOUSE_RULE = DATA.houseRule;
export const GOODS = DATA.goods;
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

const BY_ID = new Map(GOODS.map((g) => [g.id, g]));
export const goodOf = (id: string) => BY_ID.get(id);
export function planOf(id: string): Plan {
  const plan = HOME_PLANS[id];
  if (!plan) throw new Error(`No home called ${id}`);
  return plan;
}

/** What a kind of housing is inside, if anybody has drawn it yet. */
export const planFor = (housingId: string): string | null =>
  Object.entries(HOME_PLANS).find(([, plan]) => plan.housing === housingId)?.[0] ?? null;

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
