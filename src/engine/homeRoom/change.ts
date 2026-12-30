/** Everything that can be done to a home, and what it costs. Each one hands back the home as
 * it is afterwards, or says why not and changes nothing. */
import { finishKnown, finishPrice, goodOf, HOME_SELL_SHARE, type Side } from "./goods";
import {
  fitOf,
  itemBox,
  turned,
  type HomeRoom,
  type Item,
  type Outcome,
  type Turn,
  type Wish,
} from "./room";

const no = (reason: string): Outcome => ({ ok: false, reason });
export type Colors = Partial<Pick<Item, "color" | "second" | "glow">>;
const short = (home: HomeRoom, price: number) => `That's ${price}eb. You have ${home.eurobucks}eb.`;

/** Ordered from home and put down. `anywhere` is for play money, which can have the lot. */
export function buy(
  home: HomeRoom,
  wish: Wish,
  colors: Colors = {},
  { anywhere = false } = {},
): Outcome {
  const good = goodOf(wish.good);
  if (!good) return no("Nobody sells that.");
  if (good.given && (good.given !== "role" || !anywhere)) return no("Nobody sells those.");
  if (good.shop && !anywhere) return no("Nobody will send you one of those. Go and find it.");
  if (good.price > home.eurobucks) return no(short(home, good.price));
  const fit = fitOf(home, wish);
  if (!fit.ok) return fit;
  const { x, y, z, under } = fit;
  const item: Item = {
    id: home.next,
    good: good.id,
    x,
    y,
    z,
    turn: wish.turn,
    color: pick(good.colors, colors.color),
    second: pick(good.second, colors.second),
    glow: pick(good.glow, colors.glow),
    on: true,
    ...(under === undefined ? {} : { under }),
  };
  return {
    ok: true,
    id: item.id,
    home: {
      ...home,
      eurobucks: home.eurobucks - good.price,
      items: [...home.items, item],
      next: home.next + 1,
    },
  };
}
const pick = (list: readonly unknown[] | undefined, i = 0) => (list && i in list ? i : 0);

/** Out of its box and put down, for nothing. */
export function unpack(home: HomeRoom, id: number, wish: Omit<Wish, "good">): Outcome {
  const box = home.boxes.find((b) => b.id === id);
  if (!box) return no("It isn't in there any more.");
  const fit = fitOf(home, { ...wish, good: box.good });
  if (!fit.ok) return fit;
  const { x, y, z, under } = fit;
  const item: Item = {
    ...box,
    x,
    y,
    z,
    turn: wish.turn,
    on: true,
    ...(under === undefined ? {} : { under }),
  };
  return {
    ok: true,
    id,
    home: {
      ...home,
      items: [...home.items, item],
      boxes: home.boxes.filter((b) => b.id !== id),
    },
  };
}
/** Moved, with whatever was standing on it, and for nothing. */
export function move(home: HomeRoom, id: number, wish: Omit<Wish, "good">): Outcome {
  const item = home.items.find((it) => it.id === id);
  if (!item) return no("It isn't here any more.");
  const fit = fitOf(home, { ...wish, good: item.good }, id);
  if (!fit.ok) return fit;
  const { x, y, z, under } = fit;
  const { under: _was, ...rest } = item;
  const by = ((wish.turn - item.turn + 4) % 4) as Turn;
  const items = home.items.map((it): Item => {
    if (it.id === id)
      return { ...rest, x, y, z, turn: wish.turn, ...(under === undefined ? {} : { under }) };
    if (it.under !== id) return it;
    const off = turned([it.x - item.x, it.y - item.y], by);
    return { ...it, x: x + off.x, y: y + off.y, turn: ((it.turn + by) % 4) as Turn };
  });
  return { ok: true, id, home: { ...home, items } };
}
/** What anybody would give for it: nothing for the landlord's, or for what only means something
 * to whoever brought it. */
export const worthOf = (it: Pick<Item, "good" | "of">) => {
  const good = goodOf(it.good)!;
  return it.of || good.given || good.pet?.dog ? 0 : Math.floor(good.price * HOME_SELL_SHARE);
};
/** What stands on it is left on the floor where it was, or goes too where it cannot be. */
export function sell(home: HomeRoom, id: number): Outcome {
  const item = home.items.find((it) => it.id === id);
  if (!item) return no("It isn't here any more.");
  if (goodOf(item.good)!.pet?.dog) return no("Nobody sells the dog.");
  if (goodOf(item.good)!.given) return no("Not that. Put it away if you can't look at it.");
  const top = home.items.filter((it) => it.under === id);
  if (top.length)
    return no(`Clear it first: the ${goodOf(top[0]!.good)!.name.toLowerCase()} is on it.`);
  return {
    ok: true,
    home: {
      ...home,
      eurobucks: home.eurobucks + worthOf(item),
      items: home.items.filter((it) => it.id !== id),
    },
  };
}
export function recolor(home: HomeRoom, id: number, colors: Colors): Outcome {
  const item = home.items.find((it) => it.id === id);
  if (!item) return no("It isn't here any more.");
  const good = goodOf(item.good)!;
  const next: Item = {
    ...item,
    color: pick(good.colors, colors.color ?? item.color),
    second: pick(good.second, colors.second ?? item.second),
    glow: pick(good.glow, colors.glow ?? item.glow),
  };
  return {
    ok: true,
    id,
    home: { ...home, items: home.items.map((it) => (it.id === id ? next : it)) },
  };
}
export const flip = (home: HomeRoom, id: number): HomeRoom => ({
  ...home,
  items: home.items.map((it) => {
    if (it.id !== id) return it;
    return it.good === "cab_light" ? { ...it, glow: it.glow === 0 ? 1 : 0 } : { ...it, on: !it.on };
  }),
});

/** Some of one wall, by the metre, or some of the floor, by the square metre. */
export type Patch =
  | { what: "floor"; cells: readonly number[] }
  | { what: "wall"; side: Side; cells: readonly number[] };
const listOf = (home: HomeRoom, patch: Patch) =>
  patch.what === "floor" ? home.floors : home.walls[patch.side];
/** What it would cost: only what is not like that already. */
export function paintPrice(home: HomeRoom, patch: Patch, finish: string) {
  const list = listOf(home, patch);
  const cells = new Set(patch.cells.filter((c) => c in list && list[c] !== finish));
  return { cells: [...cells], price: cells.size * finishPrice(patch.what, finish) };
}
export function paint(home: HomeRoom, patch: Patch, finish: string): Outcome {
  if (!finishKnown(patch.what, finish)) return no("Nobody makes that.");
  const { cells, price } = paintPrice(home, patch, finish);
  if (!cells.length) return no("It's like that already.");
  if (price > home.eurobucks) return no(short(home, price));
  const list = [...listOf(home, patch)];
  for (const c of cells) list[c] = finish;
  const eurobucks = home.eurobucks - price;
  return {
    ok: true,
    home:
      patch.what === "floor"
        ? { ...home, eurobucks, floors: list }
        : { ...home, eurobucks, walls: { ...home.walls, [patch.side]: list } },
  };
}
/** Whatever is on the floor here, swept up. */
export function sweep(home: HomeRoom, id: number): Outcome {
  const mess = home.mess.filter((m) => m.id !== id);
  if (mess.length === home.mess.length) return no("Somebody got to it first.");
  return { ok: true, home: { ...home, mess } };
}
export const earn = (home: HomeRoom, eb: number): HomeRoom => ({
  ...home,
  eurobucks: home.eurobucks + Math.max(0, Math.round(eb)),
});
/** What is standing on a thing, and that thing. */
export const withTops = (home: HomeRoom, id: number) =>
  home.items.filter((it) => it.id === id || it.under === id);
export { itemBox };
