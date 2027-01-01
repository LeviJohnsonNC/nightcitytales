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
  ammoFormFor,
  ammoRows,
  spareRounds,
  type AmmoForm,
  haggleOn,
  advanceClock,
  daysToRestock,
  describeReload,
  getVendor,
  priceStock,
  shopQuote,
  shopBarred,
  type PricedStock,
  type ShopQuote,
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
  interestLabel,
  interestsFrom,
  HOLD_ENDED_EVENT,
  HOLD_PLACED_EVENT,
  RECOVERED_EVENT,
  waitingAtSteve,
  SHOP_INTERESTS_EVENT,
  type Hold,
  sellPrice,
  soldEventData,
  districtOfPlace,
  itemName,
  supplyFrom,
  RESALE_WEEKS,
  STOCK_PERIOD_DAYS,
  SUPPLY_WINDOW_DAYS,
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
  sameStack,
  stacksInInventory,
  weaponProfile,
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
  appendCampaignEvent,
  commitShopDeal,
  type ShopDeal,
  getCampaign,
  getCharacter,
  listCampaignFlags,
  olderShopRecords,
  listLatestCampaignEventsOfTypes,
  setInventoryAmmo,
  setInventoryEquipped,
  setInventoryQuantity,
  updateCampaignVitals,
  type CampaignEvent,
  type CampaignFlag,
  type CampaignInventoryItem,
  type Json,
} from "@/lib/backend";
import { standingAt } from "./favours";
import { HOME_ROOM_FLAG, piecesKept, sendHome } from "./homeRoom";
import { openOracleEntry, logOpenOracle } from "./oracles";
import { loadPlaceStates } from "./placeState";
import { pressurePlan } from "./pressure";
import { liveRoleAbility } from "@/features/play/roleAbilityModel";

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
  RECOVERED_EVENT,
  SHOP_SEEN_EVENT,
  SOLD_EVENT,
  SHOP_INTERESTS_EVENT,
  HOLD_PLACED_EVENT,
  HOLD_ENDED_EVENT,
  // Read back for "one argument a day at each seller" (`haggleOn`).
  LEDGER_EVENTS.haggle,
  LEDGER_EVENTS.placeChanged,
  LEDGER_EVENTS.jobSettled,
  LEDGER_EVENTS.lifeFightSettled,
] as const;
/** The ledger type a reload is written under. */
export const RELOAD_EVENT = "reload";

// ---------------------------------------------------------------------------
// What is on the shelf, and what it costs you.
// ---------------------------------------------------------------------------

export type StockedItem = PricedStock;

/**
 * The shelf, priced against what the character is actually holding.
 *
 * Everything on it is listed, affordable or not: seeing the rifle you cannot
 * afford is the point of walking in, and a list filtered down to your budget
 * quietly tells you your budget is all there is.
 */
export function stockedShelf(
  stock: ShelfStock[],
  eurobucks: number,
  percent = 0,
  hold?: Hold | null,
): StockedItem[] {
  return stock.map((item) => priceStock(item, eurobucks, percent, hold));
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
  events: readonly {
    type: string;
    data?: unknown;
    summary?: string | null;
    seq?: number;
    id?: string;
  }[];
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

/** The same shelf history for a lead, a visit and checkout. Keeping this apart
 * from the kit avoids loading hundreds of attacks just to show one tip. */
export async function loadShopEvents(campaignId: string): Promise<ShopContext["events"]> {
  const size = 400;
  const horizon = Math.max(SUPPLY_WINDOW_DAYS, STOCK_PERIOD_DAYS * Math.max(1, RESALE_WEEKS));
  const pages: ShopContext["events"][] = [];
  let before: number | null = null;
  let newest = 0;
  let oldestDay = Infinity;
  let hasRevision = false;
  // A busy stock week can exceed one page. Keep the entire live supply
  // window and the last price-changing event, even after many shelf views.
  for (;;) {
    const page = await listLatestCampaignEventsOfTypes(campaignId, SHOP_EVENT_TYPES, size, before);
    pages.push(page);
    const oldest = page[0]?.seq;
    if (page.length < size || !oldest) break;
    if (before !== null && oldest >= before) throw new Error("The shop history could not be read.");
    before = oldest;
    for (const event of page) {
      if (event.type !== SHOP_SEEN_EVENT && event.type !== SHOP_INTERESTS_EVENT) hasRevision = true;
      const day = (event.data as { day?: unknown } | null)?.day;
      if (typeof day === "number" && Number.isSafeInteger(day) && day > 0) {
        newest = Math.max(day, newest);
        oldestDay = Math.min(day, oldestDay);
      }
    }
    if (hasRevision && newest - oldestDay >= horizon) {
      pages.push(await olderShopRecords(campaignId, oldest));
      break;
    }
  }
  return pages.reverse().flat();
}

export async function loadShopContext(campaignId: string): Promise<Omit<ShopContext, "places">> {
  const [events, flags, history] = await Promise.all([
    loadShopEvents(campaignId),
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
  const percent = haggleOn(context.events, vendor.id, day)?.won
    ? hagglePercent({ isFixer: !!input.operatorRank, operatorRank: input.operatorRank ?? 0 })
    : 0;
  const citySupply = supplyFrom(context.events);
  const base = {
    vendor,
    seed: input.campaignId,
    regular: isRegularAt(context.flags, vendor.id),
    operatorRank: input.operatorRank ?? 0,
    had: vendor.place ? piecesKept(context.flags, vendor.place) : [],
  };
  const panel = vendor.id === "home@h3" ? waitingAtSteve(context.events)[0] : null;
  const stock = shopStock({
    ...base,
    day,
    backRoomOpen,
    bought: boughtThisWeek(context.events, vendor.id, day),
    supply: citySupply,
    resold: resoldAt(context.events, vendor.id, day),
    held: heldHere,
    ...(panel && { panel }),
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
  // A seller who knows you points out what you asked for. Only the deposit reserves it.
  const mark = (items: StockedItem[]) =>
    knowsYou && interests.length
      ? items.map((i) =>
          i.available && !i.panel && i.key !== "held" && answersInterest(i.itemId, interests)
            ? { ...i, forYou: true }
            : i,
        )
      : items;
  return {
    shelf: mark(stockedShelf(stock, input.eurobucks, percent, heldHere)),
    fresh: mark(stockedShelf(fresh, input.eurobucks, percent, heldHere)),
    backRoomClosed: vendor.backRoom.length > 0 && !backRoomOpen,
    restockIn: daysToRestock(day),
    firstLookThisWeek: !lookedThisWeek(context.events, vendor.id, day),
    hold,
    interests,
    knowsYou,
  };
}

/**
 * Word of mouth: every seller who knows the character and has a find
 * that answers what they asked for this week. Read from the same shelves the
 * shops would show, so a tip never names a thing that is not there.
 */
export function wordAround(input: {
  campaignId: string;
  day: number;
  context: ShopContext;
  /** The seller already on screen, left out. */
  except?: string;
  operatorRank?: number;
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
    if (
      !vendor.place ||
      hasFlag(input.context.places[vendor.place] ?? startingState(vendor.place), "shut") ||
      shopBarred(input.context.events, vendor.place, input.day)
    )
      continue;
    const { shelf } = shopShelf({
      vendor,
      campaignId: input.campaignId,
      day: input.day,
      eurobucks: 0,
      operatorRank: input.operatorRank ?? 0,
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

/** Call off the hold standing. The seller keeps the deposit; that is what a deposit is. */
export async function callOffHold(campaignId: string, hold: Hold): Promise<void> {
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: HOLD_ENDED_EVENT,
    summary: `Let ${hold.vendorLabel} put ${hold.name} back on the shelf. They kept the ${hold.deposit}eb.`,
    data: {
      vendorId: hold.vendorId,
      itemId: hold.itemId,
      reason: "called_off",
      ...(hold.receiptId && { holdId: hold.receiptId }),
    } as unknown as Json,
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

/** Buying and holding are the same quote. The second route stops at the deposit. */
export type PurchaseInput = {
  campaignId: string;
  vendorId: string;
  kind: ItemKind;
  itemId: string;
  quantity: number;
  form?: AmmoForm;
  wear?: boolean;
  isFixer?: boolean;
  requestId?: string;
  visitId?: string;
  /** The terms on the button the player pressed, including the balance afterwards. */
  expected?: ShopQuote;
};

type Rejected = { ok: false; reason: string; stockKey: string };
export type PurchaseOutcome =
  | Rejected
  | {
      ok: true;
      spent: number;
      quantity: number;
      what: string;
      stockKey: string;
      saved: number;
    };

export const CHANGED_DEAL = "The deal changed. Check the new terms before paying.";
const refuse = (reason: string, stockKey = "changed"): Rejected => ({
  ok: false,
  reason,
  stockKey,
});
const flagValue = (flags: CampaignFlag[], key: string) =>
  flags.find((f) => f.flag === key)?.value ?? null;

export async function purchase(input: PurchaseInput): Promise<PurchaseOutcome> {
  const out = await checkout(input, false);
  if (!out.ok) return out;
  const { cost: spent, quantity, what, stockKey, saved } = out.quote;
  return { ok: true, spent, quantity, what, stockKey, saved };
}

export async function placeHold(input: Omit<PurchaseInput, "quantity">): Promise<HoldOutcome> {
  const out = await checkout({ ...input, quantity: 1 }, true);
  if (!out.ok) return out;
  return { ok: true, hold: out.quote.hold! };
}

async function checkout(
  input: PurchaseInput,
  holding: boolean,
): Promise<Rejected | { ok: true; quote: ShopQuote }> {
  const { campaignId, itemId, kind, expected } = input;
  const vendor = getVendor(input.vendorId);
  const request = input.requestId ?? crypto.randomUUID();
  const visit = input.visitId ?? request;
  const [full, events, places] = await Promise.all([
    getCampaign(campaignId),
    loadShopEvents(campaignId),
    loadPlaceStates(campaignId),
  ]);
  if (!full?.vitals) return refuse("Campaign not found.", "no_campaign");
  const { campaign, inventory, flags } = full;
  const { location_key, day, minute, phase, housing_id, home_place_key } = campaign;
  const cash = full.vitals.eurobucks;
  const place = vendor.place ?? null;
  if (place && standingAt(campaign) !== place)
    return refuse(`You are not at ${vendor.label}.`, "not_here");
  if (
    place &&
    (hasFlag(places[place] ?? startingState(place), "shut") || shopBarred(events, place, day))
  ) {
    return refuse(`${vendor.label} isn't serving you today.`, "closed");
  }
  const character =
    kind === "home" || input.isFixer ? await getCharacter(campaign.character_id) : null;
  const role = character && liveRoleAbility(character);
  const { shelf, restockIn, knowsYou, hold } = shopShelf({
    vendor,
    campaignId,
    day,
    eurobucks: cash,
    context: { events, flags, places },
    operatorRank: role?.info.abilityId === "operator" ? role.rank : 0,
  });
  if (holding) {
    if (!knowsYou) return refuse(`${vendor.label} does not hold things for strangers.`);
    if (hold) return refuse("Somebody is already holding something for you.");
  }
  const item = shelf.find((i) => i.kind === kind && i.itemId === itemId);
  if (!item) {
    if (looksLikeGadget(itemId))
      return refuse(`${vendor.label} has nothing like that this week.`, "out");
    if (!shelfFor(vendor).some((i) => i.kind === kind && i.itemId === itemId))
      return refuse(vendor.refusal, "not_dealt");
    return refuse(`${vendor.label} does not bring that out for just anybody.`, "back_room");
  }
  if (!item.available) {
    if (item.roll) await logOpenOracle(campaignId, item.roll);
    const when = restockIn === 1 ? "tomorrow" : `in ${restockIn} days`;
    const why =
      item.key === "sold_out" ? "you have bought all they had this week" : "not in this week";
    return refuse(`${vendor.label}: ${why}. They restock ${when}.`, item.key);
  }
  if (holding && (item.layer === "staple" || item.panel))
    return refuse("That is not something they will put by.");
  const charged = events.some(
    (e) =>
      e.type === PURCHASE_EVENT &&
      (e.data as { visit?: string })?.visit === visit &&
      (e.data as { vendorId?: string })?.vendorId === vendor.id,
  );
  const quote = shopQuote(
    vendor,
    item,
    { day, cash, charged, inventory },
    { ...input, hold: holding },
  );
  if (expected && JSON.stringify(quote) !== JSON.stringify(expected)) return refuse(CHANGED_DEAL);
  const { cost, quantity, what, saved, stockKey, got, pickup, slot } = quote;
  if (quote.after < 0) return refuse(`That is ${cost}eb and you have ${cash}eb.`, stockKey);
  const deposit = quote.hold;
  const deal: ShopDeal = {
    campaign: campaignId,
    request,
    visit,
    place,
    quote,
    before: {
      location_key,
      day,
      minute,
      phase,
      housing_id,
      home_place_key,
      cash,
      regulars: flagValue(flags, REGULARS_FLAG),
      seq: events.reduce(
        (last, e) =>
          e.type === SHOP_SEEN_EVENT || e.type === SHOP_INTERESTS_EVENT
            ? last
            : Math.max(last, e.seq ?? 0),
        0,
      ),
    },
    after: advanceClock({ day, minute }, quote.minutes),
    receipt: deposit
      ? {
          type: HOLD_PLACED_EVENT,
          data: deposit as unknown as Json,
          summary: `${vendor.label} is holding ${deposit.name} through day ${deposit.until}. ${cost}eb down, ${heldBalance(deposit)}eb to pay.`,
        }
      : {
          type: PURCHASE_EVENT,
          summary:
            `Bought ${what} for ${cost}eb at ${vendor.label}` +
            (saved > 0 ? `, ${saved}eb off the asking price.` : ".") +
            (stockKey === "reach" ? " Sourced on Reach." : ""),
          data: {
            ...purchaseEventData({
              vendorId: vendor.id,
              kind,
              itemId,
              quantity,
              cost,
              saved,
              stockKey,
              day,
            }),
            slot,
            visit,
            minutes: quote.minutes,
            ...(got.form && { form: got.form }),
            ...(quote.panel && { panel: quote.panel }),
          } as Json,
        },
    events: [],
  };
  if (kind === "home") {
    const sent =
      character &&
      sendHome(full, character, itemId, cost, request, quote.panel, {
        vendorId: vendor.id,
        seller: vendor.label,
        day,
        price: pickup?.price ?? cost,
      });
    if (!sent || !sent.ok)
      return refuse(
        sent && sent.reason !== "no_home"
          ? "Finish settling up at home first."
          : "You'd need a place of your own to put it in.",
        "no_home",
      );
    deal.before.room = flagValue(flags, HOME_ROOM_FLAG);
    if (!holding) deal.room = sent.kept as unknown as Json;
  } else if (!holding && stacksInInventory(kind)) {
    const row = inventory.find((r) =>
      sameStack(r, { kind, item_id: itemId, notes: got.notes ?? null }),
    );
    if (row)
      deal.stack = { id: row.id, before: row.quantity, quantity: row.quantity + got.quantity };
  }
  if (!holding) {
    if (!knowsYou) deal.regulars = [...regularsFrom(flags), vendor.id];
    if (item.roll) deal.events.push(openOracleEntry(item.roll));
    if (pickup)
      deal.events.push({
        type: HOLD_ENDED_EVENT,
        summary: `Collected ${pickup.name} from ${pickup.vendorLabel}.`,
        data: {
          vendorId: vendor.id,
          itemId,
          reason: "bought",
          ...(pickup.receiptId && { holdId: pickup.receiptId }),
        },
      });
    if (quote.hot) {
      const pressure = await pressurePlan(
        campaignId,
        [{ observation: "seen", factionId: quote.hot as FactionId }],
        place ? districtOfPlace(place)?.key : null,
      );
      deal.clocks = pressure.clocks;
      deal.factions = pressure.factions;
      if (pressure.event) deal.events.push(pressure.event);
    }
  }
  const result = await commitShopDeal(deal);
  if (result === "unavailable")
    return refuse("The counter is awaiting an update. Your money is safe.", "unavailable");
  return result === "saved" ? { ok: true, quote } : refuse(CHANGED_DEAL);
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
