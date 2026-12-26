/**
 * Going to see somebody, and buying something from them.
 *
 * The old buy path debited eurobucks and wrote a ledger line. It did not write
 * a slot, so a bought weapon was a row the game could not see, and it passed a
 * kind the database's CHECK constraint rejected outright, so three of the four
 * categories on offer could not be inserted at all. You paid and got nothing,
 * or you paid and got an error.
 *
 * What replaces it is deliberately not a store. You go to a person; it costs
 * you part of an evening; they have what they have; and whether the expensive
 * thing is actually on the shelf tonight is a die nobody at the table controls
 * (engine/vendors.ts). Ammunition and everyday kit are always there, because a
 * world where you cannot reliably buy bullets is not gritty, it is a chore.
 */
import {
  LEDGER_EVENTS,
  haggleEventData,
  ammoCount,
  ammoFormFor,
  ammoRows,
  boughtAs,
  spareRounds,
  type AmmoForm,
  haggleOn,
  advanceClock,
  canAfford,
  daysToRestock,
  describeReload,
  getVendor,
  haggledPrice,
  hagglePercent,
  HAGGLE_APPROACHES,
  hagglePitchModifier,
  type RNG,
  hasFlag,
  looksLikeGadget,
  newSinceLastVisit,
  purchaseEventData,
  readPurchaseEventData,
  readSoldEventData,
  activeHold,
  answersInterest,
  PIECES_FOR_BACK,
  cleanInterests,
  heldBalance,
  holdDeposit,
  holdPlacedEventData,
  interestLabel,
  interestsFrom,
  HOLD_ENDED_EVENT,
  HOLD_PLACED_EVENT,
  SHOP_INTERESTS_EVENT,
  type Hold,
  readGadget,
  sellPrice,
  soldEventData,
  districtOfPlace,
  itemName,
  supplyFrom,
  RESALE_WEEKS,
  readShopSeenEventData,
  describeItemRecord,
  itemRecord,
  shopSeenEventData,
  shopStock,
  startingState,
  stockItemKey,
  stockPeriod,
  opposedCheckForCharacter,
  planReload,
  shelfFor,
  slotFor,
  stacksInInventory,
  vendorPrice,
  weaponProfile,
  type GameClock,
  type ItemKind,
  type FactionId,
  type OpposedCheckResult,
  type PlaceState,
  type ShelfStock,
  type SkillCheckActor,
  type Vendor,
} from "@/engine";
import { readLoads, rowsToLoad, setLoads, type GunLoads } from "./gunLoads";
import {
  addInventoryItem,
  appendCampaignEvent,
  getCampaign,
  getCharacter,
  listCampaignFlags,
  listLatestCampaignEventsOfTypes,
  setCampaignFlag,
  setCampaignClock,
  setInventoryAmmo,
  setInventoryEquipped,
  setInventoryQuantity,
  updateCampaignVitals,
  type CampaignEvent,
  type CampaignFlag,
  type CampaignInventoryItem,
  type FullCampaign,
  type Json,
} from "@/lib/backend";
import { standingAt } from "./favours";
import { piecesKept, sendHome } from "./homeRoom";
import { logOpenOracle } from "./oracles";
import { loadPlaceStates } from "./placeState";
import { applyPressure } from "./pressure";

/** The ledger type a purchase is written under. */
export const PURCHASE_EVENT = LEDGER_EVENTS.purchase;
/** The ledger type a look at a seller's shelf is written under. */
export const SHOP_SEEN_EVENT = LEDGER_EVENTS.shopSeen;
/** Every ledger type a shelf is read back from. */
/** The ledger type a sale is written under. */
export const SOLD_EVENT = LEDGER_EVENTS.sold;
/**
 * Every ledger type a shelf is read back from: what was bought, sold and looked
 * at, and what happened in the city that sends things onto the street.
 */
export const SHOP_EVENT_TYPES = [
  PURCHASE_EVENT,
  SHOP_SEEN_EVENT,
  SOLD_EVENT,
  SHOP_INTERESTS_EVENT,
  HOLD_PLACED_EVENT,
  HOLD_ENDED_EVENT,
  // Read back for "one argument a day at each seller" (`haggleOn`).
  LEDGER_EVENTS.haggle,
  LEDGER_EVENTS.placeChanged,
  LEDGER_EVENTS.jobSettled,
] as const;
/** The ledger type a reload is written under. */
export const RELOAD_EVENT = "reload";

// ---------------------------------------------------------------------------
// What is on the shelf, and what it costs you.
// ---------------------------------------------------------------------------

export type StockedItem = ShelfStock & {
  /** True when the character can afford one at this vendor's price. */
  affordable: boolean;
  /** True when a seller who knows them set this aside because it answers what they asked for. */
  forYou?: boolean;
};

/**
 * The shelf, priced against what the character is actually holding.
 *
 * Everything on it is listed, affordable or not: seeing the rifle you cannot
 * afford is the point of walking in, and a list filtered down to your budget
 * quietly tells you your budget is all there is.
 */
export function stockedShelf(stock: ShelfStock[], eurobucks: number): StockedItem[] {
  return stock.map((item) => ({ ...item, affordable: item.price <= eurobucks }));
}

// ---------------------------------------------------------------------------
// What is on the shelf this week (engine/shopStock.ts), read off the ledger.
// ---------------------------------------------------------------------------

/** How many of each item the character bought from this seller in `day`'s stock week. */
export function boughtThisWeek(
  events: readonly { type: string; data?: unknown }[],
  vendorId: string,
  day: number,
): Record<string, number> {
  const week = stockPeriod(day);
  const out: Record<string, number> = {};
  for (const event of events) {
    if (event.type !== PURCHASE_EVENT) continue;
    const bought = readPurchaseEventData(event.data);
    if (!bought || bought.vendorId !== vendorId || bought.day === null) continue;
    if (stockPeriod(bought.day) !== week) continue;
    const key = stockItemKey(bought);
    out[key] = (out[key] ?? 0) + bought.quantity;
  }
  return out;
}

/** The last time the character looked at this seller's shelf in an EARLIER week than `day`'s. */
export function lastLookedBefore(
  events: readonly { type: string; data?: unknown }[],
  vendorId: string,
  day: number,
): { day: number; backRoom: boolean } | null {
  const week = stockPeriod(day);
  let found: { day: number; backRoom: boolean } | null = null;
  for (const event of events) {
    if (event.type !== SHOP_SEEN_EVENT) continue;
    const seen = readShopSeenEventData(event.data);
    if (!seen || seen.vendorId !== vendorId || stockPeriod(seen.day) >= week) continue;
    if (!found || seen.day >= found.day) found = { day: seen.day, backRoom: seen.backRoom };
  }
  return found;
}

/**
 * The finds the character sold this seller that are still on the shelf on
 * `day`: sold within `RESALE_WEEKS` stock weeks and not bought back since.
 * Ledger order decides "since", so a sale and a buy-back on one day read right.
 */
export function resoldAt(
  events: readonly { type: string; data?: unknown }[],
  vendorId: string,
  day: number,
): string[] {
  const on = new Map<string, number>();
  for (const event of events) {
    if (event.type === SOLD_EVENT) {
      const sold = readSoldEventData(event.data);
      if (!sold || sold.vendorId !== vendorId || sold.day === null || sold.day > day) continue;
      if (!looksLikeGadget(sold.itemId)) continue;
      on.set(sold.itemId, sold.day);
    } else if (event.type === PURCHASE_EVENT) {
      const bought = readPurchaseEventData(event.data);
      if (bought && bought.vendorId === vendorId && bought.day !== null && bought.day <= day) {
        on.delete(bought.itemId);
      }
    }
  }
  const week = stockPeriod(day);
  return [...on.entries()]
    .filter(([, soldOn]) => week - stockPeriod(soldOn) < RESALE_WEEKS)
    .map(([id]) => id);
}

/** True when the character has already looked at this seller's shelf this stock week. */
export function lookedThisWeek(
  events: readonly { type: string; data?: unknown }[],
  vendorId: string,
  day: number,
): boolean {
  const week = stockPeriod(day);
  return events.some((event) => {
    if (event.type !== SHOP_SEEN_EVENT) return false;
    const seen = readShopSeenEventData(event.data);
    return !!seen && seen.vendorId === vendorId && stockPeriod(seen.day) === week;
  });
}

/** True when the place this seller is at has taken to the character: the back room is open. A
 * furniture seller's is open too once enough of their pieces have found a home. */
export function backRoomOpenAt(
  places: Readonly<Record<string, PlaceState>>,
  vendor: Vendor,
  flags: readonly CampaignFlag[],
): boolean {
  if (!vendor.place) return false;
  if (vendor.deals.includes("home") && piecesKept(flags, vendor.place).length >= PIECES_FOR_BACK)
    return true;
  return hasFlag(places[vendor.place] ?? startingState(vendor.place), "welcome");
}

export type ShopContext = {
  /** Recent purchases and looks, oldest first. */
  events: readonly { type: string; data?: unknown }[];
  flags: CampaignFlag[];
  places: Readonly<Record<string, PlaceState>>;
  /**
   * Recent uses and attacks, oldest first, for what a thing in the kit has been
   * through (`itemRecord`). Kept apart from `events` so a busy week of play
   * cannot push the shop's own rows out of its window.
   */
  history?: readonly { type: string; data?: unknown }[];
};

/** The ledger types a thing's record is read from, besides its purchase. */
export const KIT_HISTORY_TYPES = ["attack", "life_action"] as const;

/** Everything a shelf is read from that a Life bundle does not already carry. */
export async function loadShopContext(campaignId: string): Promise<Omit<ShopContext, "places">> {
  const [events, flags, history] = await Promise.all([
    listLatestCampaignEventsOfTypes(campaignId, SHOP_EVENT_TYPES),
    listCampaignFlags(campaignId),
    listLatestCampaignEventsOfTypes(campaignId, KIT_HISTORY_TYPES, 600),
  ]);
  return { events, flags, history };
}

/** What a thing in the kit has been through, from that much of the ledger, in a line. */
export const kitRecord = (
  { events, history = [] }: Pick<ShopContext, "events" | "history">,
  row: Pick<CampaignInventoryItem, "id" | "item_id">,
  name: string,
): string | null =>
  describeItemRecord(
    itemRecord([...events, ...history], { itemId: row.item_id, rowId: row.id, name }, (id) => {
      try {
        return getVendor(id).label;
      } catch {
        return id;
      }
    }),
  );

export type ShopShelf = {
  /** Everything on offer to the character, priced. */
  shelf: StockedItem[];
  /** What is in that was not the last time they looked. Empty on a first visit. */
  fresh: StockedItem[];
  /** True when there is a back room and it is not open to them. */
  backRoomClosed: boolean;
  /** Days until the week turns and the shelf is restocked. */
  restockIn: number;
  /** True when they have not yet looked at this shelf this week. */
  firstLookThisWeek: boolean;
  /** The one thing held for them anywhere in the city, if any. */
  hold: Hold | null;
  /** What they asked sellers who know them to keep an eye out for. */
  interests: string[];
  /** True when this seller knows them: they can hold things, and keep an eye out. */
  knowsYou: boolean;
};

/**
 * The seller's shelf as the character finds it, the one question both the sheet
 * and the purchase ask, so the shelf on screen and the stock at the till cannot
 * disagree.
 */
export function shopShelf(input: {
  vendor: Vendor;
  campaignId: string;
  day: number;
  eurobucks: number;
  context: ShopContext;
  operatorRank?: number;
}): ShopShelf {
  const { vendor, day, context } = input;
  const backRoomOpen = backRoomOpenAt(context.places, vendor, context.flags);
  const hold = activeHold(context.events, day);
  const heldHere = hold && hold.vendorId === vendor.id ? hold : null;
  const interests = interestsFrom(context.events);
  const knowsYou = isRegularAt(context.flags, vendor.id);
  const citySupply = supplyFrom(context.events);
  const base = {
    vendor,
    seed: input.campaignId,
    regular: isRegularAt(context.flags, vendor.id),
    operatorRank: input.operatorRank ?? 0,
    had: vendor.place ? piecesKept(context.flags, vendor.place) : [],
  };
  const stock = shopStock({
    ...base,
    day,
    backRoomOpen,
    bought: boughtThisWeek(context.events, vendor.id, day),
    supply: citySupply,
    resold: resoldAt(context.events, vendor.id, day),
    held: heldHere,
  });
  const last = lastLookedBefore(context.events, vendor.id, day);
  const fresh = last
    ? newSinceLastVisit(
        stock,
        shopStock({
          ...base,
          day: last.day,
          backRoomOpen: last.backRoom,
          bought: boughtThisWeek(context.events, vendor.id, last.day),
          supply: citySupply,
          resold: resoldAt(context.events, vendor.id, last.day),
        }),
      )
    : [];
  // A seller who knows you sets aside the find that answers what you asked for.
  const mark = (items: StockedItem[]) =>
    knowsYou && interests.length
      ? items.map((i) =>
          i.layer === "find" && i.available && answersInterest(i.itemId, interests)
            ? { ...i, forYou: true }
            : i,
        )
      : items;
  return {
    shelf: mark(stockedShelf(stock, input.eurobucks)),
    fresh: mark(stockedShelf(fresh, input.eurobucks)),
    backRoomClosed: vendor.backRoom.length > 0 && !backRoomOpen,
    restockIn: daysToRestock(day),
    firstLookThisWeek: !lookedThisWeek(context.events, vendor.id, day),
    hold,
    interests,
    knowsYou,
  };
}

/**
 * Word of mouth: every seller who knows the character and has set aside a find
 * that answers what they asked for this week. Read from the same shelves the
 * shops would show, so a tip never names a thing that is not there.
 */
export function wordAround(input: {
  campaignId: string;
  day: number;
  context: ShopContext;
  /** The seller already on screen, left out. */
  except?: string;
}): { vendor: Vendor; item: StockedItem }[] {
  const interests = interestsFrom(input.context.events);
  if (!interests.length) return [];
  const out: { vendor: Vendor; item: StockedItem }[] = [];
  for (const vendorId of regularsFrom(input.context.flags)) {
    if (vendorId === input.except) continue;
    let vendor: Vendor;
    try {
      vendor = getVendor(vendorId);
    } catch {
      continue; // a stored seller that no longer exists
    }
    if (!vendor.place) continue;
    const { shelf } = shopShelf({
      vendor,
      campaignId: input.campaignId,
      day: input.day,
      eurobucks: 0,
      context: input.context,
    });
    for (const item of shelf) if (item.forYou) out.push({ vendor, item });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Interests and holds (engine/merchantTies.ts).
// ---------------------------------------------------------------------------

/** Tell the sellers who know the character what to keep an eye out for. Replaces the list. */
export async function setShopInterests(campaignId: string, needs: string[]): Promise<string[]> {
  const clean = cleanInterests(needs);
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: SHOP_INTERESTS_EVENT,
    summary: clean.length
      ? `Asked around for something ${clean.map(interestLabel).join(" or ").toLowerCase()}.`
      : "Told people to stop keeping an eye out.",
    data: { needs: clean } as unknown as Json,
  });
  return clean;
}

export type HoldOutcome = { ok: true; hold: Hold } | { ok: false; reason: string };

/**
 * Ask the seller the character is standing at to hold one thing: one citywide,
 * only somebody who knows them, only what is on the shelf now and not staple
 * stock, at today's price, against a deposit read live off the balance.
 */
export async function placeHold(input: {
  campaignId: string;
  vendorId: string;
  kind: string;
  itemId: string;
}): Promise<HoldOutcome> {
  const vendor = getVendor(input.vendorId);
  const full = await getCampaign(input.campaignId);
  if (!full?.vitals) return { ok: false, reason: "Campaign not found." };
  if (vendor.place && standingAt(full.campaign) !== vendor.place) {
    return { ok: false, reason: `You are not at ${vendor.label}.` };
  }
  const day = full.campaign.day ?? 1;
  const [context, places] = await Promise.all([
    loadShopContext(input.campaignId),
    loadPlaceStates(input.campaignId),
  ]);
  if (!isRegularAt(context.flags, vendor.id)) {
    return { ok: false, reason: `${vendor.label} does not hold things for strangers.` };
  }
  if (activeHold(context.events, day)) {
    return { ok: false, reason: "Somebody is already holding something for you." };
  }
  const { shelf } = shopShelf({
    vendor,
    campaignId: input.campaignId,
    day,
    eurobucks: full.vitals.eurobucks,
    context: { ...context, places },
  });
  const item = shelf.find((i) => i.kind === input.kind && i.itemId === input.itemId);
  if (!item || !item.available || item.layer === "staple") {
    return { ok: false, reason: "That is not something they will put by." };
  }
  const deposit = holdDeposit(item.price);
  if (!canAfford(full.vitals.eurobucks, deposit)) {
    return {
      ok: false,
      reason: `The deposit is ${deposit}eb and you have ${full.vitals.eurobucks}eb.`,
    };
  }
  const hold = holdPlacedEventData({
    vendorId: vendor.id,
    vendorLabel: vendor.label,
    kind: item.kind,
    itemId: item.itemId,
    name: item.name,
    price: item.price,
    deposit,
    day,
  });
  await updateCampaignVitals(input.campaignId, { eurobucks: full.vitals.eurobucks - deposit });
  await appendCampaignEvent({
    campaign_id: input.campaignId,
    type: HOLD_PLACED_EVENT,
    summary:
      `${vendor.label} is holding ${item.name} for you until day ${hold.until}: ` +
      `${deposit}eb down, ${heldBalance(hold)}eb to pay.`,
    data: hold as unknown as Json,
  });
  return { ok: true, hold };
}

/** Call off the hold standing. The seller keeps the deposit; that is what a deposit is. */
export async function callOffHold(campaignId: string, hold: Hold): Promise<void> {
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: HOLD_ENDED_EVENT,
    summary: `Let ${hold.vendorLabel} put ${hold.name} back on the shelf. They kept the ${hold.deposit}eb.`,
    data: { vendorId: hold.vendorId, itemId: hold.itemId, reason: "called_off" } as unknown as Json,
  });
}

/** Remember that the character looked at this shelf this week, for "new since your last visit". */
export async function recordShopSeen(input: {
  campaignId: string;
  vendor: Vendor;
  day: number;
  places: Readonly<Record<string, PlaceState>>;
  flags: readonly CampaignFlag[];
}): Promise<void> {
  await appendCampaignEvent({
    campaign_id: input.campaignId,
    type: SHOP_SEEN_EVENT,
    summary: `Looked over what ${input.vendor.label} has this week.`,
    data: shopSeenEventData({
      vendorId: input.vendor.id,
      day: input.day,
      backRoom: backRoomOpenAt(input.places, input.vendor, input.flags),
    }) as unknown as Json,
  });
}

/** The vendors the character has bought from before. */
export const REGULARS_FLAG = "vendor_regulars";

/** The stored set of vendors the character is known at. */
export function regularsFrom(flags: CampaignFlag[]): string[] {
  const value = flags.find((f) => f.flag === REGULARS_FLAG)?.value;
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

/**
 * True when the character has dealt with this vendor before.
 *
 * Stored rather than scanned. This used to walk the entire campaign ledger
 * looking for a purchase, which meant every visit to a shop got more expensive
 * for the rest of the campaign — and "have I ever bought here" is a fact about
 * the character, not something to re-derive from history each time it is asked.
 */
export function isRegularAt(flags: CampaignFlag[], vendorId: string): boolean {
  return regularsFrom(flags).includes(vendorId);
}

/** Remember that the character has now bought from this vendor. */
async function rememberRegular(
  campaignId: string,
  flags: CampaignFlag[],
  vendorId: string,
): Promise<void> {
  const known = regularsFrom(flags);
  if (known.includes(vendorId)) return;
  await setCampaignFlag(campaignId, REGULARS_FLAG, [...known, vendorId] as unknown as Json);
}

// ---------------------------------------------------------------------------
// Buying.
// ---------------------------------------------------------------------------

export type PurchaseInput = {
  campaignId: string;
  vendorId: string;
  kind: ItemKind;
  itemId: string;
  /** How many times the printed price: a box of ten rounds, or one of anything else. */
  quantity: number;
  /** Which way to have ammunition that is sold more than one way. */
  form?: AmmoForm;
  /**
   * The character's Operator Rank, when they are a Fixer. Zero otherwise.
   *
   * Two printed things ride on it: Reach, which takes the stock die off the
   * table inside the Fixer's own price categories, and the size of the band a
   * won Haggle buys.
   */
  operatorRank?: number;
  isFixer?: boolean;
  // There is no "haggle won" flag: whether the price was argued down is read
  // off the ledger (`haggleOn`), and the percentage from the Role and the Rank,
  // so a caller can name neither its own discount nor its own argument.
};

export type PurchaseOutcome =
  | {
      ok: true;
      spent: number;
      quantity: number;
      /** What was bought, counted: "20 rounds of Basic Ammunition". */
      what: string;
      stockKey: string;
      /** Eurobucks the argument saved, when one was won. */
      saved: number;
    }
  | { ok: false; reason: string; stockKey: string };

/**
 * Buy one thing from one person.
 *
 * Two orderings matter here.
 *
 * Availability is settled BEFORE any money moves, so a vendor who turns out not
 * to have it has not taken anything, and the stock roll reaches the log either
 * way.
 *
 * And the money is read live rather than taken from the caller, the way
 * spendFiredClock reads its own clocks: a React bundle is a snapshot from the
 * last render, and two quick presses of a Buy button would otherwise both price
 * themselves against the same balance and spend it twice.
 */
export async function purchase(input: PurchaseInput): Promise<PurchaseOutcome> {
  const vendor = getVendor(input.vendorId);
  const quantity = Math.max(1, Math.trunc(input.quantity));
  // A find is not in the catalog the vendor sells from; whether this week turned
  // one up is the shelf's question, asked below.
  const find = input.kind === "gear" && looksLikeGadget(input.itemId);
  const listed = shelfFor(vendor).find((i) => i.kind === input.kind && i.itemId === input.itemId);
  if (!listed && !find) {
    return { ok: false, reason: vendor.refusal, stockKey: "not_dealt" };
  }

  const full = await getCampaign(input.campaignId);
  if (!full?.vitals) return { ok: false, reason: "Campaign not found.", stockKey: "no_campaign" };
  // A shop is somewhere you are. The sheet only offers the one you are standing
  // in, and this holds it to that when a stale page or a replay asks otherwise.
  if (vendor.place && standingAt(full.campaign) !== vendor.place) {
    return { ok: false, reason: `You are not at ${vendor.label}.`, stockKey: "not_here" };
  }
  const eurobucks = full.vitals.eurobucks;

  // Is it here at all? The shelf is this week's (engine/shopStock.ts), read off
  // the same ledger the sheet read it from, so pressing Buy again cannot reroll
  // it and the sheet and the till cannot disagree.
  const day = full.campaign.day ?? 1;
  const [context, places] = await Promise.all([
    loadShopContext(input.campaignId),
    loadPlaceStates(input.campaignId),
  ]);
  const { shelf, restockIn } = shopShelf({
    vendor,
    campaignId: input.campaignId,
    day,
    eurobucks,
    context: { ...context, places },
    operatorRank: input.isFixer ? (input.operatorRank ?? 0) : 0,
  });
  const stock = shelf.find((i) => i.kind === input.kind && i.itemId === input.itemId);
  if (!stock) {
    return find
      ? { ok: false, reason: `${vendor.label} has nothing like that this week.`, stockKey: "out" }
      : {
          ok: false,
          reason: `${vendor.label} does not bring that out for just anybody.`,
          stockKey: "back_room",
        };
  }
  const item = stock;
  if (stock.roll) await logOpenOracle(input.campaignId, stock.roll);
  if (!stock.available) {
    const when = restockIn === 1 ? "tomorrow" : `in ${restockIn} days`;
    return {
      ok: false,
      reason:
        stock.key === "sold_out"
          ? `${vendor.label}: you have bought all they had this week. They restock ${when}.`
          : `${vendor.label}: not in this week. They restock ${when}.`,
      stockKey: stock.key,
    };
  }

  // "One left" means one, and a week's stock is what it is, whatever the player asked for.
  const allowed = stock.left === null ? quantity : Math.min(quantity, stock.left);
  // "One left, and they know it. The price does not move" — the stock table says
  // so in as many words, so a won argument does not survive that read.
  const percent =
    // Whether the price was argued down is the ledger's to say, never the
    // page's: a stale or hand-made request claiming a won argument gets the
    // list price.
    haggleOn(context.events, vendor.id, day)?.won === true && stock.key !== "last_one"
      ? hagglePercent({
          isFixer: input.isFixer === true,
          operatorRank: input.operatorRank ?? 0,
        })
      : 0;
  // A held thing is sold at the price it was held at, less the deposit already paid.
  const held = stock.key === "held" ? activeHold(context.events, day) : null;
  const list = held
    ? heldBalance(held)
    : item.layer === "find"
      ? item.price
      : vendorPrice(vendor, item.kind, item.itemId);
  const unit = held ? list : haggledPrice(list, percent);
  const cost = unit * allowed;
  const saved = (list - unit) * allowed;
  if (!canAfford(eurobucks, cost)) {
    return {
      ok: false,
      reason: `That is ${cost}eb and you have ${eurobucks}eb.`,
      stockKey: stock.key,
    };
  }

  let what = `${allowed > 1 ? `${allowed}× ` : ""}${item.name}`;
  if (item.kind === "home") {
    // It goes home rather than into the kit, and is paid for with the room that it goes in.
    const character = await getCharacter(full.campaign.character_id);
    if (!character) return { ok: false, reason: "Character not found.", stockKey: stock.key };
    const sent = await sendHome(full, character, item.itemId, cost);
    if (!sent.ok) return { ...sent, stockKey: "no_home" };
  } else {
    const { form, ...got } = boughtAs(item.kind, item.itemId, allowed, input.form);
    const row = await addInventoryItem(input.campaignId, {
      kind: item.kind,
      itemId: item.itemId,
      ...got,
      stack: stacksInInventory(item.kind),
    });
    if (form) what = ammoCount(item.itemId, form, got.quantity);
    if (item.kind === "armor") await putOn(full, row.id, item.itemId);
    await updateCampaignVitals(input.campaignId, { eurobucks: eurobucks - cost });
  }

  await rememberRegular(input.campaignId, full.flags, vendor.id);
  await appendCampaignEvent({
    campaign_id: input.campaignId,
    type: PURCHASE_EVENT,
    summary:
      `Bought ${what} for ${cost}eb at ` +
      `${vendor.label.toLowerCase()}` +
      (saved > 0 ? `, ${saved}eb off the asking price.` : ".") +
      (stock.key === "reach" ? " Sourced on Reach." : ""),
    data: {
      ...purchaseEventData({
        vendorId: vendor.id,
        kind: item.kind,
        itemId: item.itemId,
        quantity: allowed,
        cost,
        saved,
        stockKey: stock.key,
        day,
      }),
      slot: slotFor(item.kind, item.itemId),
    } as unknown as Json,
  });

  if (held) {
    await appendCampaignEvent({
      campaign_id: input.campaignId,
      type: HOLD_ENDED_EVENT,
      summary: `Collected ${held.name} from ${held.vendorLabel}.`,
      data: { vendorId: held.vendorId, itemId: held.itemId, reason: "bought" } as unknown as Json,
    });
  }

  // Hot goods: the people it was taken from hear who bought it. The shelf said
  // so before the money moved, so this is a price the player chose to pay.
  const hot = item.layer === "find" ? readGadget(item.itemId)?.provenance : null;
  if (hot?.kind === "hot") {
    await applyPressure(
      input.campaignId,
      [{ observation: "seen", factionId: hot.factionId as FactionId }],
      { districtKey: vendor.place ? (districtOfPlace(vendor.place)?.key ?? null) : null },
    );
  }

  return { ok: true, spent: cost, quantity: allowed, what, stockKey: stock.key, saved };
}

/**
 * You put armor on when you buy it. Only worn armor gives SP, and asking the
 * player to find a second button before their new vest does anything is how a
 * purchase silently fails to matter. One piece per location: the old one comes
 * off, because you cannot wear two vests and the best-of rule would otherwise
 * hand out free protection that carries none of armor's REF penalty.
 */
async function putOn(full: FullCampaign, rowId: string, itemId: string): Promise<void> {
  const slot = slotFor("armor", itemId);
  for (const worn of full.inventory) {
    if (worn.id !== rowId && worn.equipped && worn.slot === slot) {
      await setInventoryEquipped(worn.id, false);
    }
  }
  await setInventoryEquipped(rowId, true);
}

// ---------------------------------------------------------------------------
// Selling.
// ---------------------------------------------------------------------------

export type SellOffer = {
  row: CampaignInventoryItem;
  name: string;
  /** What this seller pays for one. */
  price: number;
};

/** What in the kit this seller would buy, and for how much. Chrome and ammunition never. */
export function sellOffers(vendor: Vendor, inventory: CampaignInventoryItem[]): SellOffer[] {
  const out: SellOffer[] = [];
  for (const row of inventory) {
    if (row.quantity <= 0) continue;
    const kind = (row.slot === "weapon" ? "weapon" : row.kind) as ItemKind;
    const price = sellPrice(vendor, kind, row.item_id);
    if (price === null) continue;
    let name = row.item_id;
    try {
      name = itemName(kind, row.item_id);
    } catch {
      // priced, so the catalog knows it; keep the id if a name is somehow missing
    }
    out.push({ row, name, price });
  }
  return out.sort((a, b) => b.price - a.price || a.name.localeCompare(b.name));
}

export type SellOutcome = { ok: true; name: string; paid: number } | { ok: false; reason: string };

/**
 * Sell one of something to the seller the character is standing at.
 *
 * Read live, like a purchase: the row and the money are what the database says
 * now, so a double press cannot sell the same thing twice. Armor comes off when
 * the last of it goes. A find sold here stays on this shelf for a while
 * (`resoldAt`); anything else vanishes into the stock.
 */
export async function sell(input: {
  campaignId: string;
  vendorId: string;
  inventoryId: string;
}): Promise<SellOutcome> {
  const vendor = getVendor(input.vendorId);
  const full = await getCampaign(input.campaignId);
  if (!full?.vitals) return { ok: false, reason: "Campaign not found." };
  if (vendor.place && standingAt(full.campaign) !== vendor.place) {
    return { ok: false, reason: `You are not at ${vendor.label}.` };
  }
  const row = full.inventory.find((r) => r.id === input.inventoryId);
  if (!row || row.quantity <= 0) return { ok: false, reason: "You are not carrying that." };
  const offer = sellOffers(vendor, [row])[0];
  if (!offer) return { ok: false, reason: `${vendor.label} will not buy that.` };

  const left = row.quantity - 1;
  await setInventoryQuantity(row.id, left);
  if (left <= 0 && row.equipped) await setInventoryEquipped(row.id, false);
  await updateCampaignVitals(input.campaignId, { eurobucks: full.vitals.eurobucks + offer.price });
  const kind = (row.slot === "weapon" ? "weapon" : row.kind) as ItemKind;
  await appendCampaignEvent({
    campaign_id: input.campaignId,
    type: SOLD_EVENT,
    summary: `Sold ${offer.name} to ${vendor.label.toLowerCase()} for ${offer.price}eb.`,
    data: soldEventData({
      vendorId: vendor.id,
      kind,
      itemId: row.item_id,
      quantity: 1,
      paid: offer.price,
      day: full.campaign.day ?? 1,
    }) as unknown as Json,
  });
  return { ok: true, name: offer.name, paid: offer.price };
}

/** The ledger type a haggle is written under. */
export const HAGGLE_EVENT = LEDGER_EVENTS.haggle;

export type HaggleOutcome = {
  result: OpposedCheckResult;
  won: boolean;
  /** The percentage off a win is worth to this character. */
  percent: number;
};

/**
 * Argue about the price.
 *
 * One opposed Trading check against the person behind the counter, exactly as
 * the Fixer's printed Haggle describes it — COOL + Trading + Operator Rank
 * against their COOL + Trading. The Rank rides on the roll through the caller's
 * modifiers, the same way it does on every other check; what a win is WORTH is
 * `hagglePercent`, which is the Fixer's printed band and a smaller house-rule
 * band for everybody else.
 *
 * The check is rolled here and the result is written to the ledger win or lose,
 * because a failed argument is a thing that happened.
 */
export type HaggleInput = {
  vendorId: string;
  /** Built by the caller, which is the layer that knows the live sheet. */
  actor: SkillCheckActor;
  actorName: string;
  isFixer: boolean;
  operatorRank: number;
  /** Role and situational modifiers the caller has already worked out. */
  modifiers?: { label: string; value: number }[];
  /** How the pitch was put (`HAGGLE_APPROACHES`); the seller's lean prices it. */
  approachId?: string;
};

/**
 * Roll the printed Haggle: the character's Trading against the seller's
 * Trading plus COOL, with what the pitch is worth to this seller on top.
 *
 * Pure, so the screen can roll it the way every other check is rolled, die in
 * hand, and only then record it. Nothing is written here; `recordHaggle` does.
 */
export function rollHaggle(input: HaggleInput, rng?: RNG): HaggleOutcome {
  const vendor = getVendor(input.vendorId);
  const pitch = input.approachId ? hagglePitchModifier(vendor, input.approachId) : 0;
  const approach = HAGGLE_APPROACHES.find((a) => a.id === input.approachId);
  const modifiers = [
    ...(input.modifiers ?? []),
    ...(approach && pitch !== 0 ? [{ label: approach.label, value: pitch }] : []),
  ];
  const result = opposedCheckForCharacter(
    input.actor,
    "trading",
    {
      name: vendor.label,
      skillId: "trading",
      skillLevel: vendor.haggle.trading,
      statValue: vendor.haggle.cool,
    },
    rng,
    { actorName: input.actorName, ...(modifiers.length ? { modifiers } : {}) },
  );
  const percent = hagglePercent({ isFixer: input.isFixer, operatorRank: input.operatorRank });
  return { result, won: result.success, percent };
}

/**
 * Write a haggle already rolled: the once-a-day receipt the shop and the till
 * read back (`haggleOn`). Refuses a second argument at the same seller on the
 * same day, read off the ledger, so a reopened Counter cannot roll again.
 */
export async function recordHaggle(input: {
  campaignId: string;
  vendorId: string;
  outcome: HaggleOutcome;
  day: number;
  approachId?: string;
}): Promise<void> {
  const vendor = getVendor(input.vendorId);
  const { result, won, percent } = input.outcome;
  const recent = await listLatestCampaignEventsOfTypes(input.campaignId, [HAGGLE_EVENT], 50);
  if (haggleOn(recent, vendor.id, input.day)) {
    throw new Error("You have already argued the price here today.");
  }
  await appendCampaignEvent({
    campaign_id: input.campaignId,
    type: HAGGLE_EVENT,
    summary: won
      ? `Talked ${vendor.label.toLowerCase()} down ${percent}%.`
      : `${vendor.label} would not move on the price.`,
    data: haggleEventData({
      vendorId: vendor.id,
      won,
      percent,
      day: input.day,
      actorTotal: result.actor.total,
      opponentTotal: result.opponent.total,
      approachId: input.approachId ?? null,
    }) as unknown as Json,
  });
}

/**
 * Spend the time the visit took.
 *
 * Charged once per visit rather than per item, because the evening goes on
 * whether you buy one box of rounds or six. Reads the clock it is about to
 * move: advancing from a snapshot could rewind time a Life turn already spent.
 */
export async function spendVisit(campaignId: string, vendorId: string): Promise<GameClock | null> {
  const vendor = getVendor(vendorId);
  const full = await getCampaign(campaignId);
  if (!full) return null;
  const after = advanceClock(
    { day: full.campaign.day, minute: full.campaign.minute },
    vendor.minutes,
  );
  await setCampaignClock(campaignId, after);
  return after;
}

// ---------------------------------------------------------------------------
// Reloading.
// ---------------------------------------------------------------------------

export type ReloadOutcome = { ok: true; summary: string } | { ok: false; reason: string };

/** Plan the magazine and the exact reserve rows from one inventory snapshot. More of what is in
 * it already comes first, and a different kind only once there is none of that. */
export function prepareReload(
  inventory: CampaignInventoryItem[],
  weapon: CampaignInventoryItem,
  loads: GunLoads = {},
) {
  const { rows, kind, was } = rowsToLoad(
    weapon,
    ammoRows(inventory, ammoFormFor(weapon.item_id)),
    loads,
  );
  const plan = planReload({
    itemId: weapon.item_id,
    loaded: weapon.ammo_loaded,
    spareRounds: rows.reduce((n, row) => n + row.quantity, 0),
  });
  if (!plan.possible) return { ok: false as const, reason: plan.reason ?? "Nothing to do." };

  // What is still in it when a different kind goes in turns into that. It is a round or two, and
  // only ever happens once there is none of the old kind left.
  let owed = plan.rounds;
  const reserves = [];
  for (const row of rows) {
    if (owed === 0) break;
    const taken = Math.min(owed, row.quantity);
    reserves.push({
      id: row.id,
      itemId: row.item_id,
      before: row.quantity,
      after: row.quantity - taken,
    });
    owed -= taken;
  }
  return {
    ok: true as const,
    reserves,
    /** What it is loaded with now, when that is not what it was. */
    loads: (kind && kind !== was ? { [weapon.id]: kind } : {}) as GunLoads,
    data: { itemId: weapon.item_id, rounds: plan.rounds, loaded: plan.loadedAfter },
    summary: describeReload(weapon.item_id, plan),
  };
}

/** Between fights, Life and the Counter reload from the current kit. */
export async function reloadWeapon(
  campaignId: string,
  weaponRowId: string,
): Promise<ReloadOutcome> {
  const full = await getCampaign(campaignId);
  if (!full) return { ok: false, reason: "Campaign not found." };
  const weapon = full.inventory.find((row) => row.id === weaponRowId);
  if (!weapon) return { ok: false, reason: "That weapon is not in your kit." };

  const reload = prepareReload(full.inventory, weapon, readLoads(full.flags));
  if (!reload.ok) return reload;
  await setLoads(campaignId, reload.loads);
  await setInventoryAmmo(weapon.id, reload.data.loaded);
  for (const row of reload.reserves) await setInventoryQuantity(row.id, row.after);
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: RELOAD_EVENT,
    summary: reload.summary,
    data: reload.data,
  });
  return { ok: true, summary: reload.summary };
}

/** Every weapon in the kit that could take a reload right now. */
export function reloadableWeapons(inventory: CampaignInventoryItem[]): {
  row: CampaignInventoryItem;
  name: string;
  loaded: number;
  magazine: number;
}[] {
  const out = [];
  for (const row of inventory) {
    if (row.slot !== "weapon") continue;
    let magazine: number | null;
    let name: string;
    try {
      const profile = weaponProfile(row.item_id);
      magazine = profile.magazine;
      name = profile.name;
    } catch {
      continue;
    }
    if (magazine === null) continue;
    const loaded = row.ammo_loaded === null ? magazine : Math.max(0, row.ammo_loaded);
    if (loaded >= magazine || !spareRounds(inventory, ammoFormFor(row.item_id))) continue;
    out.push({ row, name, loaded, magazine });
  }
  return out;
}
