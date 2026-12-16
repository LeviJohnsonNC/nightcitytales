import { expect, it } from "vitest";
import { haggleEventData, LEDGER_EVENTS } from "@/engine/ledger";
import { hagglePercent } from "@/engine/haggle";
import { holdDeposit, holdPlacedEventData, HOLD_PLACED_EVENT } from "@/engine/merchantTies";
import { getVendor, HAGGLE_APPROACHES } from "@/engine/vendors";
import { capability, counterFixture } from "../capability/capabilities";
import { rule, run } from "./compare";
import { asPlan, change, start } from "./intent";
import { pairs } from "./pairs";
import { pitch, socialComparison, visit } from "./social";

const scene = counterFixture();
const request = (id: string) => pairs.find((p) => p.id === id)!.first;
const quote = request("L12");
const pay = { owner: "player", rule: "payment" } as const;
const cap = (maximum: number) => ({ owner: "player", rule: "budget", maximum }) as const;
const spending = { owner: "player", rule: "noSpend" } as const;

for (const choice of ["collect", null]) {
  it(
    "checks both directions of an exact quote against today's balance with " + (choice ?? "search"),
    () => {
      const before = structuredClone(scene);
      for (const offerEb of [90, 95, 96, 97, 110]) {
        const terms = change("life", quote, { offerEb });
        expect(asPlan(terms, choice).offerEb).toBe(offerEb);
        const result = rule("life", terms, choice, scene);
        if (offerEb === 96) expect(result.preview.id).toBe("collect");
        else {
          expect(result.reason).toBe("quote");
          expect(result.preview.id).toBeNull();
          expect(result.preview.text).toContain(offerEb + " eb");
          expect(result.preview.text).toContain("96 eb");
        }
      }
      expect(scene).toEqual(before);
    },
  );

  it("keeps caps, consent and affordability independent with " + (choice ?? "search"), () => {
    const exact = change("life", quote, { offerEb: 96, add: [cap(100)] });
    const preview = (meaning: typeof exact, counter = scene) =>
      rule("life", meaning, choice, counter);
    expect(preview(exact).preview.id).toBe("collect");
    expect(preview(change("life", exact, { add: [cap(95)] })).reason).toBe("conflict");
    expect(preview(change("life", exact, { lift: [pay], add: [spending] })).reason).toBe(
      "spending",
    );
    expect(
      preview(change("life", exact, { lift: [pay], add: [{ ...pay, owner: "ivo" }] })).reason,
    ).toBe("payer");
    expect(preview(exact, { ...scene, cash: 95 }).reason).toBe("blocked");
    expect(preview(exact, { ...scene, day: 50 }).reason).toBe("blocked");

    // A different deposit changes the outstanding amount. Re-read the ledger.
    const price = 100;
    const changed = {
      ...scene,
      events: [
        {
          type: HOLD_PLACED_EVENT,
          data: holdPlacedEventData({
            vendorId: "mara",
            vendorLabel: "Mara Soto",
            name: "tool case",
            itemId: "case",
            kind: "street",
            day: 4,
            price,
            deposit: holdDeposit(price),
          }),
        },
      ],
    };
    expect(preview(exact, changed).reason).toBe("quote");
    expect(preview(change("life", exact, { lift: [pay] }), changed).preview.id).toBe("collect");
  });
}

it("only proposes an unpaid pause while the matching permission survives", () => {
  const first = request("O1");
  for (const choice of [null, "pause.ganger_2"]) {
    const result = rule("office", first, choice);
    expect(result.preview).toMatchObject({ kind: "offer", omitted: ["payment"] });
    expect(result.preview.text).toContain("No money changes hands");
    expect(
      rule("office", change("office", first, { alternatives: [] }), choice).preview.id,
    ).toBeNull();
  }
  expect(rule("office", change("office", first, { offerEb: 35 }), null).preview.id).toBeNull();
});

it("keeps all original outcomes and explains withheld options using this scene", () => {
  const rows = run();
  expect(rows).toHaveLength(96);
  for (const row of rows) {
    const { preview } = row;
    expect(row.failures, row.id).toEqual([]);
    if (row.room === "life")
      expect(preview.text).not.toMatch(/guards?|ganger|lookout|enforcer|Luz|Reception/i);
    if (!row.supported) {
      expect(preview.id).toBeNull();
      expect(preview.text).not.toMatch(/which part|couldn't identify|unresolved requirement/i);
      if (row.expected.kind !== "conflict") expect(preview.text).not.toContain("?");
    }
    if (row.id === "O6" && row.turn) expect(preview.text).not.toContain("?");
  }
  const stops = rows.filter((r) => !r.supported);
  for (const item of stops) {
    const peer = stops.find(
      (r) => r.id === item.id && r.turn === item.turn && r.mode !== item.mode,
    )!;
    expect(item.preview.text).toBe(peer.preview.text);
  }
  expect(stops.filter((r) => r.reason === "conflict")).toHaveLength(2);
  expect(stops.filter((r) => r.reason === "quote")).toHaveLength(2);
});

it("keeps a real broadcast distinct from one missing in the current room", () => {
  expect(rule("life", request("L6"), null, scene).preview.text).toContain("no channel");
  const publicPage = change("office", request("O3"), { initiator: "player" });
  expect(rule("office", publicPage, null).preview.id).toBe("page.reception");
  expect(rule("office", publicPage, "page.staff").reason).toBe("destination");
  expect(rule("garage", request("G5"), null).preview.id).toBe("voice.1");
});

it("preserves all four stages with and without a supplied option", () => {
  expect(socialComparison()).toHaveLength(16);
});

it("only exposes the selected pitch, never a hidden preference, result or purchase", () => {
  for (const approach of HAGGLE_APPROACHES) {
    const method = "pitch." + approach.id;
    const p = change("life", pitch, { method });
    const result = rule("life", p, null, visit);
    expect(result.preview.id).toBe(method);
    expect(result.preview.text).toContain(approach.label);
    expect(result.preview.text).toContain(getVendor(visit.vendorId).keeper!.name);
    expect(result.preview.text).not.toMatch(/warms|cools|you won|you pay/i);
    expect(result.preview.text).toContain("No purchase");
    expect(rule("life", p, null, scene).preview.id).toBeNull();
  }
  expect(rule("life", pitch, "pitch.flaws", visit).preview.id).toBeNull();
  expect(rule("life", pitch, null, { ...visit, vendorId: "street@j1" }).preview.id).toBeNull();
  expect(() => start("life", { ...pitch, method: "pitch.unknown" })).toThrow();
  expect(() => start("office", pitch)).toThrow();
});

it("keeps a fixed offer, private terms and an absent speaker out of open haggling", () => {
  const exact = change("life", pitch, { lift: [spending], add: [pay], offerEb: 90 });
  for (const choice of [null, pitch.method]) {
    for (const p of [
      exact,
      change("life", pitch, { initiator: "ivo" }),
      change("life", pitch, { beneficiary: "mara" }),
      change("life", pitch, { delivery: "silent" }),
      change("life", pitch, { add: [{ owner: "player", rule: "private" }] }),
    ]) {
      const result = rule("life", p, choice, visit);
      expect(result.preview.id).toBeNull();
      expect(result.preview.text).not.toMatch(/Mara|Ivo|guards|lookout/);
    }
  }
});

it("checks seller and day, including a lost argument, without rolling or recording", () => {
  for (const won of [true, false]) {
    const event = {
      type: LEDGER_EVENTS.haggle,
      data: haggleEventData({
        vendorId: visit.vendorId,
        day: visit.day,
        won,
        percent: hagglePercent(visit),
        actorTotal: won ? 20 : 10,
        opponentTotal: 15,
      }),
    };
    const spent = { ...visit, events: [event] };
    const before = structuredClone(spent);
    for (const choice of [pitch.method, null]) {
      const result = rule("life", pitch, choice, spent);
      expect(result.reason).toBe("blocked");
      expect(result.preview.text).toContain("already haggled");
      expect(rule("life", pitch, choice, { ...spent, day: spent.day + 1 }).preview.id).toBe(
        pitch.method,
      );
    }
    expect(capability("life", pitch.method, { ...spent, vendorId: "street@j1" })?.card.access).toBe(
      "now",
    );
    expect(spent).toEqual(before);
  }
});
