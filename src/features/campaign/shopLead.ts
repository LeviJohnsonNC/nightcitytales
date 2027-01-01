/** One private lead. The map learns nothing and looking at it doesn't visit a shop.
 * Pass the old lead back on arrival to check that particular item again. */
import {
  getVendor,
  hasFlag,
  interestsFrom,
  shopBarred,
  startingState,
  stockPeriod,
  type Vendor,
} from "@/engine";
import { planRoute, type RouteStart } from "@/engine/mapTravel";
import { regularsFrom, shopShelf, type ShopContext, type StockedItem } from "./shopping";

export type Lead = {
  vendor: Vendor;
  item: StockedItem;
  trip: ReturnType<typeof planRoute>["legs"][number]["request"];
  restock: number;
};

export type LeadInput = {
  start: RouteStart;
  here: string | null;
  campaignId: string;
  context: ShopContext;
  eurobucks: number;
  hasRoom: boolean;
  operatorRank: number;
};

function shelf(input: LeadInput, vendor: Vendor) {
  const {
    clock: { day },
  } = input.start;
  const { context } = input;
  const at = vendor.place;
  if (
    !at ||
    (vendor.deals.includes("home") && !input.hasRoom) ||
    hasFlag(context.places[at] ?? startingState(at), "shut") ||
    shopBarred(context.events, at, day)
  )
    return;
  return shopShelf({
    vendor,
    day,
    campaignId: input.campaignId,
    operatorRank: input.operatorRank,
    context,
    eurobucks: input.eurobucks,
  });
}

export function checkLead(input: LeadInput, lead: Lead) {
  if (input.here !== lead.vendor.place) return;
  const { item } = lead;
  return shelf(input, lead.vendor)?.shelf.find(
    (i) =>
      i.available &&
      !i.pickup &&
      i.itemId === item.itemId &&
      i.kind === item.kind &&
      (i.kind !== "home" || input.hasRoom) &&
      i.panel?.encounterId === item.panel?.encounterId &&
      i.panel?.id === item.panel?.id,
  );
}

export function shopLead(input: LeadInput): Lead | null {
  const { start, context } = input;
  const day = start.clock.day;
  const requested = interestsFrom(context.events).length ? regularsFrom(context.flags) : [];
  const sellers = new Set(["street@k3", "gun_shop@d3", "home@h3", ...requested]);
  const offers: Lead[] = [];
  for (const id of sellers) {
    let vendor: Vendor;
    try {
      vendor = getVendor(id);
    } catch {
      continue; // retired regular
    }
    if (!vendor.place || vendor.place === input.here) continue;
    const shop = shelf(input, vendor);
    if (!shop) continue;
    // A panel can come back from a fight after a visit to Steve this week.
    const options = shop.shelf.filter(
      (i) =>
        i.available &&
        i.affordable &&
        !i.pickup &&
        // Mixed counters advertise furniture when the character asked for it.
        // Dedicated furniture sellers can still put a rare piece on the wire.
        (i.kind !== "home" || (input.hasRoom && (vendor.deals.includes("home") || i.forYou))) &&
        (i.panel || (shop.firstLookThisWeek && (i.forYou || i.key === "special"))),
    );
    if (!options.length) continue;
    const { request, arrival } = planRoute(start, [{ key: vendor.place }]).legs[0]!;
    // Never promise another day's discount or a shelf about to turn over.
    if (stockPeriod(arrival.day) !== stockPeriod(day)) continue;
    for (const item of options) {
      if (arrival.day !== day && item.price !== item.asking) continue;
      offers.push({ vendor, item, trip: request, restock: day + shop.restockIn });
    }
  }
  // A personal story or an explicit request outranks a general tip. Break
  // ties on travel time so a cheap item doesn't cost the whole evening.
  return (
    offers.sort(
      (a, b) =>
        Number(!!b.item.panel) - Number(!!a.item.panel) ||
        Number(!!b.item.forYou) - Number(!!a.item.forYou) ||
        Number(b.item.key === "special") - Number(a.item.key === "special") ||
        a.trip.minutes - b.trip.minutes,
    )[0] ?? null
  );
}
