import { beforeEach, describe, expect, it, vi } from "vitest";
import { advanceClock, placeIntel, positionKey, startingState } from "@/engine";
import type { CampaignEvent } from "@/lib/backend";
import { favoritePlaces, mapHistoryPage, saveFavorite } from "@/features/campaign/mapRecord";
import { freshDb } from "@/features/life/__tests__/lifeTurnHarness";
import { activeLayers, type PersonalSelection } from "../mapLayers";
import { directory, directoryTimes, discoveryOptions, suggest } from "../directory";
import { quoteAddress } from "../itinerary";
import { knowledgeOf, personalHistory } from "../personalMap";

const store = vi.hoisted(() => ({
  setCampaignFlag: vi.fn(),
  listLatestCampaignEventsOfTypes: vi.fn(),
}));
vi.mock("@/lib/backend", () => store);
function event(seq: number, type: string, data: unknown, summary = "") {
  return { seq, type, data, summary } as CampaignEvent;
}
const fight = (seq: number, extra: object = {}) =>
  event(
    seq,
    "life_fight_settled",
    {
      encounterId: "e",
      report: "A table went through the window.",
      day: 3,
      marks: { at: "g6", loud: true, ...extra },
    },
    "You stood your ground.",
  );
const promise = event(1, "people_remember", {
  people: {
    memories: [
      {
        id: "old",
        at: positionKey("s1", { x: 45, y: 54 }),
        who: "nova",
        name: "Nova",
        day: 1,
        kind: "promise",
        fact: "look in on Totentanz",
      },
    ],
  },
});
const later = event(4, "people_remember", {
  people: { changes: [{ id: "old", day: 4, how: "kept" }] },
});
const decision = event(
  5,
  "job_settled",
  {
    placeKey: "g6",
    day: 5,
    evidenceEnding: "leaked",
    frame: { title: "Blue glass" },
    private: "unseen opposition",
  },
  "The job ended.",
);

describe("the map belongs to one campaign", () => {
  beforeEach(() => vi.clearAllMocks());
  it("uses a separate reversible flag per canonical venue or district", async () => {
    await saveFavorite("one", "g6", true);
    await saveFavorite("two", "heywood_docks", true);
    await saveFavorite("one", "g6", false);
    expect(store.setCampaignFlag.mock.calls).toEqual([
      ["one", "map.favorite.g6", true],
      ["two", "map.favorite.heywood_docks", true],
      ["one", "map.favorite.g6", false],
    ]);
    expect(
      favoritePlaces([
        { flag: "map.favorite.g6", value: false },
        { flag: "map.favorite.f3", value: true },
        { flag: "map.favorite.s1", value: "true" },
        { flag: "map.favorite.no_map", value: true },
        { flag: "another_key", value: true },
      ]),
    ).toEqual(["f3"]);
    for (const address of ["", "G6", "not-a-place", positionKey("g6", { x: 1, y: 3 })])
      await expect(saveFavorite("one", address, true)).rejects.toThrow("Unknown map address");
    expect(store.setCampaignFlag).toHaveBeenCalledTimes(3);
  });
  it("surfaces a failed save instead of announcing a favorite", async () => {
    store.setCampaignFlag.mockRejectedValueOnce(new Error("offline"));
    await expect(saveFavorite("one", "g6", true)).rejects.toThrow("offline");
  });
  it("uses an exclusive sequence cursor without dropping or repeating the lookahead", async () => {
    const rows = Array.from({ length: 340 }, (_, i) => fight(i * 3 + 1));
    store.listLatestCampaignEventsOfTypes.mockImplementation(
      (_id, types: string[], limit: number, before: number | null) => {
        expect(types).not.toContain("gm_narration");
        return rows.filter((row) => before === null || row.seq < before).slice(-limit);
      },
    );
    const page = await mapHistoryPage("id", null);
    const next = await mapHistoryPage("id", page.before);
    const end = await mapHistoryPage("id", next.before);
    expect(end.before).toBeNull();
    expect([...end.rows, ...next.rows, ...page.rows]).toEqual(rows);
  });
});

describe("evidence at an address", () => {
  it("orders canonical memories, keeps changed promises where they were made, and deduplicates overlapping pages", () => {
    const history = personalHistory([later, decision, promise, fight(2), fight(2), promise]);
    expect([...history.keys()].sort()).toEqual(["g6", "s1"]);
    expect(history.get("s1")).toHaveLength(1);
    expect(history.get("s1")![0]!.title).toContain("In the end you did");
    expect(history.get("g6")!.map((m) => m.kind)).toEqual(["decision", "fight"]);
    expect(history.get("g6")![0]!.detail).toContain("leaked");
    expect(JSON.stringify([...history])).not.toContain("unseen opposition");
  });
  it("ignores invented coordinates, future offers, unrelated summaries, undo and unanchored receipts", () => {
    const h = personalHistory([
      event(8, "mission_started", { placeKey: "g6" }, "Secret site"),
      event(7, "gm_narration", { placeKey: "s1" }, "Unknown"),
      event(6, "place_changed", { placeKey: "fake", set: true, flag: "shut" }, "Shut"),
      event(5, "job_settled", { day: 1 }, "Closed"),
      event(4, "people_remember", { people: { memories: [{}] } }),
      fight(3, { undone: true }),
      fight(2, { quiet: true, at: "heywood_docks" }),
      fight(1, { at: "missing" }),
    ]);
    expect([...h.keys()]).toEqual(["heywood_docks"]);
    expect(h.get("heywood_docks")![0]!.kind).toBe("decision");
  });
  it("records changes at places, home moves and facts with the person who said them", () => {
    const h = personalHistory([
      event(1, "moved_house", {
        from_place: "p4",
        to_place: "s1",
        from_housing: "cube",
        to_housing: "flat",
        from_lifestyle: "x",
        to_lifestyle: "y",
        deposit: 0,
        rent: 20,
        lifestyle_cost: 0,
        day: 3,
      }),
      event(
        2,
        "place_changed",
        { placeKey: "s1", flag: "shut", set: true, day: 4 },
        "The market shut.",
      ),
      event(3, "people_remember", {
        people: {
          memories: [
            {
              kind: "kindness",
              id: "k",
              at: "p4",
              name: "Kei",
              who: "k",
              fact: "You took her in.",
              day: 2,
            },
          ],
        },
      }),
    ]);
    expect(h.get("s1")?.map((m) => m.title)).toEqual(["The market shut.", "You moved in."]);
    expect(h.get("p4")?.map((m) => m.title)).toEqual(["Kei", "You moved out."]);
  });
  it("uses the engine's visit ladder and separately credits Local Expert without fabricating a visit", () => {
    const { character } = freshDb();
    const places = { s1: { ...startingState("s1"), visits: 4 } };
    const normal = knowledgeOf(directory({}), places, character);
    expect(normal.get("s1")?.known).toEqual(placeIntel("s1", places.s1)?.known);
    expect(normal.has("s2")).toBe(false);
    character.skills.push({
      ...character.skills[0]!,
      skill_id: "local_expert",
      level: 4,
      specialization: "Heywood Docks",
    });
    const local = knowledgeOf(directory({}), places, character);
    expect(local.get("s2")?.visits).toBe(0);
    expect(local.get("s2")?.asALocal).toEqual(placeIntel("s2", undefined, 4)?.known);
    expect(local.get("s2")?.asALocal.length).toBeGreaterThan(0);
    expect(local.get("g6")).toBeUndefined();
  });
  it("keeps neighbourhood knowledge out of the four venue progress bars", () => {
    const { character } = freshDb();
    character.skills.push({
      ...character.skills[0]!,
      skill_id: "local_expert",
      level: 6,
      specialization: "Heywood Docks",
    });
    const places = { s1: { ...startingState("s1"), visits: 6 } };
    const local = knowledgeOf(directory({}), places, character);
    expect(local.get("s2")).toMatchObject({ visits: 0, opened: 3, next: 6 });
    expect(local.get("s1")).toMatchObject({ visits: 6, opened: 4, next: null });
    expect(local.get("s1")?.asALocal).toEqual(placeIntel("s1", places.s1, 6)?.asALocal);
    expect(local.get("s1")?.asALocal.length).toBeGreaterThan(0);
  });
  it("limits private search words to their chosen personal tab and topic", () => {
    const p: PersonalSelection = {
      favorites: new Set(["p4"]),
      history: personalHistory([fight(1), decision]),
      knowledge: new Map(),
      tab: "history",
      topic: null,
    };
    const base = { addresses: new Map(), unplaced: [] };
    expect(activeLayers(base, ["business"], null, p).terms.size).toBe(0);
    expect(activeLayers(base, ["personal"], null, p).terms.get("g6")).toContain("table went");
    expect(
      activeLayers(base, ["personal"], null, { ...p, topic: "decision" }).terms.get("g6"),
    ).not.toContain("table went");
    expect([
      ...activeLayers(base, ["personal"], null, { ...p, tab: "favorites" }).terms.keys(),
    ]).toEqual(["p4"]);
    expect(base.addresses.size).toBe(0);
  });
});

describe("a discovery fits the player's trip", () => {
  const entries = directory({
    home: "p4",
    knownPlaces: ["s1", "g6"],
    states: { d4: { ...startingState("d4"), flags: ["shut"] } },
  });
  const start = { from: "s1", ride: "cab" as const, clock: { day: 1, minute: 1420 } };
  it("prefers new places, rotates through known options and skips the current address, home and closures", () => {
    const matches = ["s1", "p4", "d4", "g6", "t10"].map((key) => ({
      entry: entries.get(key)!,
      minutes: 5,
    }));
    expect(suggest(matches, start.from, () => 0)?.key).toBe("t10");
    expect(suggest(matches, start.from, () => 0, ["t10"])?.key).toBe("g6");
    expect(suggest(matches, start.from, () => 0, ["t10", "g6"])?.key).toBe("t10");
    expect(
      discoveryOptions(matches, positionKey("s1", { x: 1, y: 3 }), [{ key: "g6" }]).map(
        (m) => m.entry.key,
      ),
    ).toEqual(["t10"]);
  });
  it("includes an existing deadline, pause, overnight crossing and onward leg", () => {
    const picker = { stops: [{ key: "g6" }], insert: 0, stay: 15 };
    const before = structuredClone(picker);
    const by = advanceClock(start.clock, 60);
    const trip = { ...start, by };
    const choices = discoveryOptions(
      directoryTimes(entries, trip, picker),
      start.from,
      picker.stops,
    );
    expect(choices.length).toBeGreaterThan(0);
    for (const { entry, minutes } of choices) {
      const quote = quoteAddress(trip, picker, entry.key)!;
      expect(quote.margin).toBeGreaterThanOrEqual(0);
      expect(minutes).toBe(quote.minutes);
      expect(quote.arrival.day).toBe(2);
    }
    expect(picker).toEqual(before);
  });
});
