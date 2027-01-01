import { describe, expect, it } from "vitest";
import { startingState, travelMinutes } from "@/engine";
import { confirmedLeg } from "@/engine/mapTravel";
import { checkLead, shopLead, type LeadInput } from "../shopLead";
import { REGULARS_FLAG, type ShopContext } from "../shopping";
const seed = (n: number): LeadInput => ({
  campaignId: "shopping-review-" + n,
  start: { from: "h7", clock: { day: 9, minute: 20 }, ride: "cab" },
  here: "h7",
  eurobucks: 500,
  hasRoom: true,
  operatorRank: 0,
  context: { flags: [], events: [], places: {} },
});
const swap = seed(8);
const atSwap = { ...swap, here: "k3", start: { ...swap.start, from: "k3" } };
const away = {
  ...swap.context,
  events: [
    {
      type: "purchase",
      data: { vendorId: "street@k3", kind: "gear", itemId: "rabbit", quantity: 1, day: 9 },
    },
  ],
};
const shut = { ...swap.context, places: { k3: { ...startingState("k3"), flags: ["shut"] } } };

describe("one private lead in Life", () => {
  it("quotes the existing route, matches the till and rechecks the exact offer on arrival", () => {
    const lead = shopLead(swap)!;
    expect(lead).toMatchObject({
      vendor: { id: "street@k3" },
      item: { itemId: "rabbit", price: 50 },
      restock: 15,
    });
    expect(lead.trip.minutes).toBe(travelMinutes("h7", "k3", "cab"));
    expect(confirmedLeg(lead.trip, swap.start)).toMatchObject({
      to: "k3",
      minutes: lead.trip.minutes,
    });
    expect(checkLead(atSwap, lead)).toEqual(lead.item);
    for (const context of [away, shut]) {
      expect(checkLead({ ...atSwap, context }, lead)).toBeUndefined();
      expect(shopLead({ ...swap, context })).toBeNull();
    }
    expect(shopLead(atSwap)).toBeNull();
  });

  it("only sends a character to The Swap for furniture after a stock request", () => {
    const context: ShopContext = {
      ...away,
      flags: [
        { id: "regular", campaign_id: swap.campaignId, flag: REGULARS_FLAG, value: ["street@k3"] },
      ],
      events: [...away.events, { type: "shop_interests", data: { needs: ["home"] } }],
    };
    const lead = shopLead({ ...swap, context })!;
    expect(lead.item.kind).toBe("home");
    expect(checkLead({ ...atSwap, context }, lead)).toEqual(lead.item);
    expect(checkLead({ ...atSwap, context, hasRoom: false }, lead)).toBeUndefined();
    expect(shopLead({ ...swap, context, hasRoom: false })).toBeNull();
  });

  it("uses a real vehicle and will not send you to an expired shelf", () => {
    const vehicle = { label: "roadbike", kmh: 75, readyMinutes: 0, spanMinutes: 1 };
    const start = { ...swap.start, ride: "vehicle" as const, vehicle };
    const lead = shopLead({ ...swap, start })!;
    expect(lead.trip.minutes).toBe(travelMinutes("h7", "k3", vehicle));
    expect(confirmedLeg(lead.trip, start)?.to).toBe("k3");
    expect(shopLead({ ...swap, start: { ...start, clock: { day: 14, minute: 1439 } } })).toBeNull();
  });

  it("goes quiet with no offer, no place for a delivery, no money or a seller who won't serve you", () => {
    expect(shopLead(seed(1))).toBeNull();
    expect(shopLead(seed(0))?.item.itemId).toBe("last_stop");
    expect(shopLead(seed(6))?.item.itemId).toBe("borrowed_sun");
    expect(shopLead({ ...seed(6), hasRoom: false })).toBeNull();
    expect(shopLead({ ...swap, eurobucks: 49 })).toBeNull();
    for (const event of [
      { type: "life_fight_settled", data: { day: 9, marks: { at: "k3", barred: "Marrow" } } },
      { type: "shop_seen", data: { day: 8, vendorId: "street@k3" } },
    ])
      expect(shopLead({ ...swap, context: { ...swap.context, events: [event] } })).toBeNull();
  });

  it("can send you back to Steve with a recovered panel even after a visit this week", () => {
    const panel = { id: "last_stop_0", encounterId: "won", day: 9, place: "Totentanz", damage: 4 };
    const events = [
      { type: "shop_seen", data: { day: 8, vendorId: "home@h3" } },
      { type: "panel_recovered", data: { panels: [panel] } },
    ];
    const input = { ...seed(1), context: { ...seed(1).context, events } };
    expect(shopLead(input)?.item).toMatchObject({ panel, price: 50, itemId: "last_stop_table" });
    expect(shopLead({ ...input, hasRoom: false })).toBeNull();
    expect(
      shopLead({
        ...input,
        context: {
          ...input.context,
          events: [
            ...events,
            {
              type: "purchase",
              data: {
                vendorId: "home@h3",
                itemId: "last_stop_table",
                kind: "home",
                day: 9,
                quantity: 1,
                panel,
              },
            },
          ],
        },
      }),
    ).toBeNull();
  });

  it("lets a real, affordable request beat proximity, without reserving or rolling anything", () => {
    const context: ShopContext = {
      events: [{ type: "shop_interests", data: { needs: ["home"] } }],
      flags: [{ flag: REGULARS_FLAG, value: ["home@h3", "bogus"] }] as ShopContext["flags"],
      places: {},
    };
    const input = { ...seed(7), context };
    expect(shopLead(input)?.item).toMatchObject({
      itemId: "borrowed_sun",
      forYou: true,
      key: "special",
    });
    expect(shopLead({ ...input, eurobucks: 20 })?.item).toMatchObject({
      itemId: "cab_light",
      forYou: true,
      key: "fixture",
    });
    expect(shopLead({ ...input, context: { ...context, flags: [] }, eurobucks: 20 })).toBeNull();
    expect(context.events).toHaveLength(1);
  });
});
