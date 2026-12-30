/**
 * What is on a shop's shelf this week, and why.
 *
 * `vendors.ts` says what a seller COULD have. This says what they DO have, and
 * it is a function rather than a die thrown at the counter. The stock die used
 * to be rolled every time Buy was pressed and never written down, so a rifle
 * that was "not in stock tonight" was in stock if you pressed again: the shelf
 * was a slot machine, and the world it was meant to make honest was a lie with
 * extra steps.
 *
 * Now a shop's stock is derived the way Reputation and the Screamsheet are, from
 * things that do not move under you:
 *
 *   - the campaign's seed, the seller and the stock WEEK (`STOCK_PERIOD_DAYS`),
 *     which seed the printed stock die once per item per week, so the read is
 *     the same every time anybody asks until the week turns;
 *   - what the character bought there this week, read back from the ledger,
 *     which is what has come off the shelf;
 *   - whether the place has taken to them (the `welcome` flag), which opens the
 *     back room.
 *
 * Four layers, so a shop has an identity rather than a copy of the catalog:
 *
 *   - STAPLES: everything through Premium. Always there, never counted, because
 *     a world where you cannot reliably buy bullets is a chore, not grit.
 *   - THE LINE: a shop's `signature`, the unusual things it is for. Always in,
 *     a few a week. Toggle always has a rifle worth saving for.
 *   - THE UNUSUAL: everything else above Premium, on the printed stock die, once
 *     a week per shop. Two gun shops are not the same gun shop on the same week.
 *   - THE BACK ROOM: a shop's `backRoom`, kept off the shelf entirely until the
 *     place is glad to see you.
 *   - PIECES: furniture (`homeRoom/goods.ts`). One of each, a few out a week and
 *     the rest in the store, in turn, so everything a seller has comes round.
 *   - FINDS: strange gear (engine/gadgets.ts), usually none, one of each, turned
 *     up per week on its own seeded die.
 *
 * Pure. No React, no backend, no dice except seeded ones.
 */
import local from "@/data/rules/counter-finds.json";
import type { Salvage } from "./panelSalvage";
import { piecesAt } from "./homeRoom/goods";
import placeShops from "@/data/atlas/place-shops.json";
import { seededRng } from "./dice";
import { gadgetFinds, readGadget, type Gadget } from "./gadgets";
import { supplyProvenance, supplyReaching, type SupplyEvent } from "./shopSupply";
import { rollOracle, type OracleResult } from "./oracle";
import {
  STOCK,
  STOCK_REGULAR_BONUS,
  shelfFor,
  withinReach,
  type ShelfItem,
  type Vendor,
} from "./vendors";

const FILE = placeShops.stock;

/** Days in a stock week: how long a shelf stays as it is. House rule. */
export const STOCK_PERIOD_DAYS: number = FILE.periodDays;
/** How many of a rolled item a shop has in a week it is "in". */
export const STOCK_IN_COUNT: number = FILE.in;
/** How many of each signature item a shop carries a week. */
export const STOCK_LINE_COUNT: number = FILE.line;
/** How many of each back-room item come out a week. */
export const STOCK_BACK_ROOM_COUNT: number = FILE.backRoom;
/** How many of its pieces a furniture seller has out at once, besides the one in the back. */
export const STOCK_PIECES: number = FILE.pieces;
/** How many of a furniture seller's pieces somebody has at home before they are shown the back. */
export const PIECES_FOR_BACK: number = FILE.piecesForBack;

/** The stock week a campaign day falls in. Day 1 is the first day of week 0. */
export function stockPeriod(day: number): number {
  return Math.floor((Math.max(1, Math.trunc(day)) - 1) / STOCK_PERIOD_DAYS);
}

/** Days until the shelf turns over: 1 on the last day of a week. */
export function daysToRestock(day: number): number {
  return STOCK_PERIOD_DAYS - ((Math.max(1, Math.trunc(day)) - 1) % STOCK_PERIOD_DAYS);
}

export const STOCK_LAYERS = [
  "staple",
  "line",
  "unusual",
  "back_room",
  "find",
  "piece",
  "local",
] as const;
export type StockLayer = (typeof STOCK_LAYERS)[number];

/**
 * Why an item is or is not there.
 *
 * `ordinary` is staple stock; `line` and `back_room` are the shop's own;
 * `reach` is a Fixer sourcing it on their Operator Reach; `in`, `last_one` and
 * `out` are the week's read of the stock die; `sold_out` is a week's stock the
 * character has already bought.
 */
export type StockKey =
  | "ordinary"
  | "line"
  | "back_room"
  | "reach"
  | "in"
  | "last_one"
  | "out"
  | "sold_out"
  | "find"
  | "resold"
  | "piece"
  | "special"
  | "conversion"
  | "fixture"
  | "held";

export type ShelfStock = ShelfItem & {
  layer: StockLayer;
  panel?: Salvage;
  key: StockKey;
  /** True when one can be bought right now. */
  available: boolean;
  /** How many are left this week. Null when nobody counts: staples and Reach. */
  left: number | null;
  /** The week's stock roll, for the unusual layer. Null everywhere else. */
  roll: OracleResult | null;
};

export type ShopStockInput = {
  vendor: Vendor;
  panel?: Salvage;
  /** Anything stable per campaign: its id. */
  seed: string;
  /** The in-world day the shelf is looked at. */
  day: number;
  /** True when the character is known at this seller; shifts the read, as the printed rule does. */
  regular?: boolean;
  /** The character's Operator Rank when they are a Fixer: inside Reach nothing is rolled. */
  operatorRank?: number;
  /** True when the place has taken to the character, which is what opens the back room. */
  backRoomOpen?: boolean;
  /** How many of each item (`kind:itemId`) were bought from this seller this week. */
  bought?: Readonly<Record<string, number>>;
  /** This seller's furniture that the character has at home: there was only the one of each. */
  had?: readonly string[];
  /** What happened in the city lately (`shopSupply.ts`); what reaches this seller feeds its finds. */
  supply?: readonly SupplyEvent[];
  /** Finds the character sold this seller that are still on the shelf, by item id. */
  resold?: readonly string[];
  /**
   * The thing this seller is holding for the character, if any: kept off
   * everybody else's shelf and on theirs, whatever the week's roll says, at the
   * price on the day it was held.
   */
  held?: { kind: string; itemId: string; name: string; price: number } | null;
};

/** The key an item is counted under in `bought`. */
export function stockItemKey(item: { kind: string; itemId: string }): string {
  return `${item.kind}:${item.itemId}`;
}

/** FNV-1a: a stable 32-bit number for a string, so a seed is the same on every machine. */
function hash(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Only the run of successes ending this week matters. Every even success
 * sits out. A missed week, a new request and reopening the counter are all
 * invisible to this draw. No campaign counter or advancing RNG is needed. */
export function localFindWeek(seed: string, vendorId: string, period: number) {
  let show = false;
  for (let week = period; week >= 0; week--) {
    const roll = seededRng(hash(`${seed}|${vendorId}|salvage|${week}`))();
    if (roll >= 1 / local.oneIn) break;
    show = !show;
  }
  return show;
}

function localStock(input: ShopStockInput, period: number): ShelfStock[] {
  const { vendor, seed, had, bought } = input;
  if (!vendor.place) return [];
  const gear = local.gear.find((g) => g.vendor === vendor.id);
  const pieces = vendor.deals.includes("home")
    ? piecesAt(vendor.place).filter((g) => g.offer && g.offer !== "work")
    : [];
  if (!gear && !pieces.length) return [];
  const show = localFindWeek(seed, vendor.id, period);
  const rows: ShelfStock[] = [];
  const offer = (
    kind: "gear" | "home",
    itemId: string,
    name: string,
    price: number,
    always = false,
  ) => {
    if (!always && !show) return;
    if (kind === "home" && had?.includes(itemId)) return;
    if (bought?.[stockItemKey({ kind, itemId })]) return;
    rows.push({
      kind,
      itemId,
      name,
      price,
      tier: "unusual",
      key: always ? "fixture" : "special",
      layer: "local",
      available: true,
      left: 1,
      roll: null,
    });
  };
  if (gear) offer("gear", gear.id, gear.name, gear.cost);
  for (const g of pieces) offer("home", g.id, g.name, g.price, g.offer === "always");
  if (input.panel && vendor.id === "home@h3") {
    const table = piecesAt(vendor.place).find((g) => g.id === "last_stop_table")!;
    rows.push({
      kind: "home",
      itemId: table.id,
      name: table.name,
      price: table.price,
      panel: input.panel,
      tier: "unusual",
      key: "conversion",
      layer: "local",
      available: true,
      left: 1,
      roll: null,
    });
  }
  return rows;
}

/** The week's one roll of the stock die for one item at one seller. */
function weeklyRoll(input: ShopStockInput, item: ShelfItem, period: number): OracleResult {
  const rng = seededRng(hash(`${input.seed}|${input.vendor.id}|${stockItemKey(item)}|${period}`));
  return rollOracle(STOCK, rng, {
    modifiers: input.regular ? [{ label: "Known here", value: STOCK_REGULAR_BONUS }] : [],
    // The roll is a fact about the week, not about the moment it was looked at.
    now: () => new Date(0),
  });
}

/** What a furniture seller has out this week: round the whole lot in turn, in an order that is
 * this campaign's own. */
function piecesOut(input: ShopStockInput, period: number): Set<string> {
  const order = shelfFor(input.vendor)
    .filter((i) => i.kind === "home" && !input.vendor.backRoom.includes(i.itemId))
    .map((i) => ({ id: i.itemId, at: hash(`${input.seed}|${input.vendor.id}|${i.itemId}`) }))
    .sort((a, b) => a.at - b.at);
  const turn = order.map((_, i) => order[(period * STOCK_PIECES + i) % order.length]!.id);
  return new Set(turn.filter((id) => !gone(input, id)).slice(0, STOCK_PIECES));
}
/** At the character's home since before this week, so not here. */
const gone = (input: ShopStockInput, id: string) =>
  !!input.had?.includes(id) && !input.bought?.[stockItemKey({ kind: "home", itemId: id })];

function layerOf(vendor: Vendor, item: ShelfItem): StockLayer {
  if (vendor.backRoom.includes(item.itemId)) return "back_room";
  if (item.kind === "home") return "piece";
  if (vendor.signature.includes(item.itemId)) return "line";
  return item.tier === "ordinary" ? "staple" : "unusual";
}

/** Dependable supplies the public directory can advertise without seeing
 * this week's roll, a seller's private stock or a character's purchases. */
export function staplesFor(vendor: Vendor): ShelfItem[] {
  return shelfFor(vendor).filter((item) => layerOf(vendor, item) === "staple");
}

/**
 * The seller's shelf on `day`: everything on it, and for each thing whether it
 * can be bought and how many are left.
 *
 * Back-room stock is left OUT, not marked unavailable, until the back room is
 * open: a stranger is not shown what they are not being offered.
 */
export function shopStock(input: ShopStockInput): ShelfStock[] {
  const period = stockPeriod(input.day);
  const bought = input.bought ?? {};
  const out: ShelfStock[] = [];
  const pieces = piecesOut(input, period);
  for (const item of shelfFor(input.vendor)) {
    const layer = layerOf(input.vendor, item);
    if (layer === "back_room" && (!input.backRoomOpen || gone(input, item.itemId))) continue;
    // What is still in the store is not mentioned.
    if (layer === "piece" && !pieces.has(item.itemId)) continue;
    const taken = Math.max(0, bought[stockItemKey(item)] ?? 0);

    const counted = (key: StockKey, of: number, roll: OracleResult | null = null): ShelfStock => {
      const left = Math.max(0, of - taken);
      return left > 0
        ? { ...item, layer, key, available: true, left, roll }
        : { ...item, layer, key: "sold_out", available: false, left: 0, roll };
    };

    if (layer === "staple") {
      out.push({ ...item, layer, key: "ordinary", available: true, left: null, roll: null });
    } else if (layer === "line") {
      out.push(counted("line", STOCK_LINE_COUNT));
    } else if (layer === "back_room") {
      out.push(counted("back_room", item.kind === "home" ? 1 : STOCK_BACK_ROOM_COUNT));
    } else if (layer === "piece") {
      out.push(counted("piece", 1));
    } else if (withinReach(item.kind, item.itemId, input.operatorRank ?? 0)) {
      // The printed "always source": inside a Fixer's Reach there is no die and no count.
      out.push({ ...item, layer, key: "reach", available: true, left: null, roll: null });
    } else {
      const roll = weeklyRoll(input, item, period);
      if (roll.key === "out") {
        out.push({ ...item, layer, key: "out", available: false, left: 0, roll });
      } else {
        const lastOne = roll.key === "last_one";
        out.push(counted(lastOne ? "last_one" : "in", lastOne ? 1 : STOCK_IN_COUNT, roll));
      }
    }
  }
  // The week's finds: one of each, gone once bought. What happened nearby lately
  // leans the die and lends them where they came from; what the character sold
  // here sits beside them until somebody buys it.
  const archetype = input.vendor.id.split("@")[0]!;
  const reaching = supplyReaching({
    supply: input.supply ?? [],
    vendor: input.vendor,
    day: input.day,
  });
  const finds = input.vendor.deals.includes("home")
    ? []
    : gadgetFinds({
        seed: input.seed,
        vendorId: input.vendor.id,
        archetype,
        period,
        lean: input.vendor.finds + reaching.length,
        provenance: supplyProvenance(reaching),
      });
  const resold = (input.resold ?? [])
    .map((id) => readGadget(id))
    .filter((g): g is Gadget => g !== null && !finds.some((f) => f.id === g.id));
  for (const gadget of [...finds, ...resold]) {
    const item: ShelfItem = {
      kind: "gear",
      itemId: gadget.id,
      name: gadget.name,
      price: Math.round(gadget.cost * input.vendor.markup),
      tier: "unusual",
    };
    const taken = Math.max(0, bought[stockItemKey(item)] ?? 0);
    const isResold = resold.includes(gadget);
    out.push(
      // A thing sold back is on the shelf until bought; the caller has already
      // left out one bought back since.
      taken > 0 && !isResold
        ? { ...item, layer: "find", key: "sold_out", available: false, left: 0, roll: null }
        : {
            ...item,
            layer: "find",
            key: isResold ? "resold" : "find",
            available: true,
            left: 1,
            roll: null,
          },
    );
  }
  out.push(...localStock(input, period));
  const held = input.held;
  if (held) {
    const at = out.findIndex((i) => i.kind === held.kind && i.itemId === held.itemId);
    const layer: StockLayer = at >= 0 ? out[at]!.layer : held.kind === "home" ? "piece" : "find";
    if (at >= 0) out.splice(at, 1);
    out.push({
      kind: held.kind as ShelfItem["kind"],
      itemId: held.itemId,
      name: held.name,
      price: held.price,
      tier: "unusual",
      layer,
      key: "held",
      available: true,
      left: 1,
      roll: null,
    });
  }
  return out;
}

/**
 * What is on the shelf now that was not the last time the character looked.
 *
 * `before` is the same seller's shelf as it stood on the earlier visit (the
 * caller derives it with `shopStock` for that day). Staples never count as new:
 * they were always there. Something bought out last time and back this week is
 * new; something still on the shelf is not.
 */
export function newSinceLastVisit(now: ShelfStock[], before: ShelfStock[]): ShelfStock[] {
  const had = new Set(before.filter((i) => i.available).map(stockItemKey));
  return now.filter(
    (i) => i.layer !== "staple" && !i.panel && i.available && !had.has(stockItemKey(i)),
  );
}

/**
 * The answer to "what's the strangest thing you've got?": what is in that is
 * not staple stock, the finds first, then the back room, then the dearest.
 */
export function unusualOnShelf(stock: ShelfStock[]): ShelfStock[] {
  const rank: Record<StockLayer, number> = {
    local: 0,
    find: 0,
    back_room: 1,
    piece: 2,
    line: 3,
    unusual: 4,
    staple: 5,
  };
  return stock
    .filter((i) => i.layer !== "staple" && i.available)
    .sort((a, b) => rank[a.layer] - rank[b.layer] || b.price - a.price);
}
