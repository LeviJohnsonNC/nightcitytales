import { beforeEach, describe, it, expect, vi } from "vitest";
import {
  nightOne,
  everyDoor,
  SHELF,
  OPENING_CHOICES,
  ROLE_OPENING_IDS,
  readFirstNight,
  readTurnProvenance,
  shelved,
} from "@/engine";
import { madeCharacter } from "@/features/campaign/__tests__/startingCharacter";
import { CAMPAIGN_ID as id, freshDb } from "@/features/life/__tests__/lifeTurnHarness";
import { loadLife } from "@/features/life/lifeBundleOps";
import { firstMoment } from "@/features/life/lifeModel";
import { currentAgentCall } from "@/features/life/lifeAgentCall";
import { tonightFrom } from "@/features/life/gm/tonight";
import { buildOpeningFacts } from "../openingContext";
import { chooseOpening, loadOpeningBundle, OPENING_FLAG } from "../openingOps";
import type { OpeningScene } from "../openingResponse";

let db = freshDb();
let drop = false;
vi.mock("@/lib/backend", async () => {
  const { fakeBackend } = await import("@/features/life/__tests__/lifeTurnHarness");
  const base = fakeBackend(() => db);
  return {
    ...base,
    upsertSituations: async (...params: Parameters<typeof base.upsertSituations>) => {
      if (drop) throw Error("connection lost");
      return base.upsertSituations(...params);
    },
  };
});
vi.mock("../opening.server", () => ({ openingFn: vi.fn() }));

const scene: OpeningScene = {
  title: "Room Tone",
  paragraphs: ["The tape ends on a breath.", "Someone whistles back."],
  replies: {
    see_someone: "You still up?",
    just_living: "The tape winds back.",
    role_action: "The meter jumps. Is that thing on?",
  },
  provenance: {
    narrator: "life",
    promptVersion: "opening-fixture",
    model: "fixture",
    servedModel: "fixture",
  },
};
const recorder = { kind: "gear", item_id: "audio_recorder", quantity: 1, condition: "good" };

beforeEach(() => {
  drop = false;
  db = freshDb({ location: "u2", day: 1 });
  db.character = madeCharacter();
  db.character.character.role = "media";
  db.character.finance!.home_place_key = "u2";
  db.character.lifepath!.general = {
    ...(db.character.lifepath!.general as object),
    entries: shelved("A recording"),
  } as never;
  db.inventory.push({ ...recorder, id: "test" } as (typeof db.inventory)[number]);
});

describe("what the buttons promise", () => {
  it.each(ROLE_OPENING_IDS)(
    "gives %s four actions in each starting home, with every keepsake",
    (role) => {
      const homes = new Set(everyDoor(role).map((d) => d.kind));
      expect(homes.size).toBeGreaterThan(0);
      for (const kind of homes) {
        const home = everyDoor(role).find((d) => d.kind === kind)!.placeKey;
        for (const shelf of SHELF) {
          const { doors, cue } = nightOne({ role, cast: [], home, shelf, inventory: [] });
          expect(doors.map((d) => d.choice)).toEqual(OPENING_CHOICES);
          expect(new Set(doors.map((d) => d.label)).size).toBe(4);
          expect(doors[2]?.good).toBe(shelf.stands);
          expect(doors[2]?.line).not.toContain("yourself");
          expect(doors[3]?.label).not.toBe("Listen in");
          expect(cue.length).toBeGreaterThan(12);
        }
      }
    },
  );
  it("has a truthful move with or without working gear", () => {
    const move = (role: string, inventory: (typeof recorder)[], home = "u2") =>
      nightOne({ role, home, cast: [], shelf: null, inventory }).doors[3]!;
    expect(move("media", [recorder]).label).toBe("Record the yard");
    expect(move("media", [recorder], "l1").label).not.toContain("yard");
    for (const empty of [
      [],
      [{ ...recorder, quantity: 0 }],
      [{ ...recorder, condition: "broken" }],
    ])
      expect(move("media", empty).label).toBe("Listen closely");
    expect(move("rockerboy", []).line).toMatch(/Sing/);
    expect(
      move("rockerboy", [{ ...recorder, item_id: "electric_guitar_other_instrument" }]).line,
    ).toMatch(/guitar/);
  });

  it("follows the swapped keepsakes without inventing a recorder or guitar", async () => {
    db.inventory = [];
    const { character } = db;
    character.lifepath!.general = { entries: shelved("A toy") } as never;
    const media = buildOpeningFacts(await loadOpeningBundle(id));
    expect(media.keepsake?.name).toContain("neon cat");
    expect(media.doors[2]?.line).toContain("neon cat");
    expect(media.doors[3]?.label).toBe("Listen closely");
    expect(media.doors[3]).not.toHaveProperty("gear");

    character.character.role = "rockerboy";
    character.lifepath!.general = { entries: shelved("A recording") } as never;
    const rocker = buildOpeningFacts(await loadOpeningBundle(id));
    expect(rocker.home).toEqual(media.home);
    expect(rocker.keepsake?.name).toContain("tape");
    expect(rocker.doors[2]?.line).toContain("tape");
    expect(rocker.doors[3]?.line).toMatch(/Sing/);
    expect(rocker.doors[3]).not.toHaveProperty("gear");
  });
});

describe("the chosen answer becomes the first Life scene", () => {
  it.each(OPENING_CHOICES)("%s survives re-entry and reaches Life once", async (choice) => {
    const b = await loadOpeningBundle(id);
    const facts = buildOpeningFacts(b);
    expect(facts.keepsake?.name).toContain("tape");
    expect(facts.doors[3]?.label).toBe("Record the yard");
    expect(facts.doors[3]?.gear).toBe("Audio Recorder");
    expect(facts.doors.slice(0, 3).every((door) => !door.gear)).toBe(true);
    const selected = b.plan!.doors.find((d) => d.choice === choice)!;
    const start = { ...db.vitals };
    await chooseOpening(b, choice, scene);
    await chooseOpening(b, choice, scene);
    const rows = db.events.filter((e) => readFirstNight(e.data));
    expect(rows).toHaveLength(1);
    expect(db.flags.find((f) => f.flag === OPENING_FLAG)?.value).toBe(choice);
    expect((await loadOpeningBundle(id)).continued).toBe(true);
    expect(db.vitals).toEqual(start);
    const loaded = await loadLife(id);
    const event = rows[0]!;
    expect(
      firstMoment([...loaded.events, { type: "opening_selected", data: { choice } }])?.label,
    ).toBe(selected.label);
    expect(firstMoment([...loaded.events, { type: "player_input", data: {} }])).toBeNull();
    expect(db.campaign.current_mission_id).toBeNull();
    const seen = tonightFrom(loaded.events, "u2", 1).at(-1);
    expect(seen?.player).toContain(selected.label);
    expect(seen?.scene).toContain(scene.paragraphs[0]);
    if (choice === "take_work") {
      expect(loaded.phase).toBe("hook");
      expect(loaded.hook?.offer.brokerKey).toBe(selected.person?.key);
      expect(event.type).toBe("hook_offered");
      expect(seen?.scene).toContain(loaded.hook!.offer.brokerName);
      expect(JSON.stringify(event)).not.toContain(scene.replies.role_action);
      return;
    }
    expect(loaded.phase).toBe("life");
    expect(loaded.current?.key).toBe(`opening_${choice}`);
    expect(event.type).toBe("life_narration");
    expect(readTurnProvenance(event.data)).toEqual(scene.provenance);
    expect(event.summary).toContain(scene.replies[choice]);
    for (const [key, text] of Object.entries(scene.replies))
      if (key !== choice) expect(JSON.stringify(db.events)).not.toContain(text);
    expect(seen?.scene).toContain(scene.replies[choice]);
    const call = currentAgentCall(loaded.events);
    if (choice === "see_someone") {
      expect(selected.person?.name).toBe(facts.doors[1]?.contact);
      expect(call?.contactKey).toBe(selected.person?.key);
      expect(loaded.current?.npcKey).toBe(call?.contactKey);
      expect(loaded.current?.data?.["premise"]).toBe(true);
      expect(loaded.current?.dueDay).toBeUndefined();
    } else expect(call).toBeNull();
  });
  it("repairs a lost connection from the receipt before asking for more writing", async () => {
    const b = await loadOpeningBundle(id);
    drop = true;
    await expect(chooseOpening(b, "see_someone", scene)).rejects.toThrow("connection lost");
    drop = false;
    expect((await loadOpeningBundle(id)).continued).toBe(true);
    await chooseOpening(b, "take_work", scene);
    expect((await loadLife(id)).current?.key).toBe("opening_see_someone");
    expect(db.events.filter((e) => readFirstNight(e.data))).toHaveLength(1);
    expect(db.campaign.phase).toBe("life");
  });
  it("finishes the marker if the browser closed between the offer and the opening flag", async () => {
    await chooseOpening(await loadOpeningBundle(id), "take_work", scene);
    db.flags = db.flags.filter((f) => f.flag !== OPENING_FLAG);
    const offer = (await loadLife(id)).hook;
    expect(db.flags.find((f) => f.flag === OPENING_FLAG)?.value).toBe("take_work");
    expect((await loadLife(id)).hook).toEqual(offer);
    expect(db.events.filter((e) => e.type === "hook_offered")).toHaveLength(1);
  });
  it("two different taps from stale tabs can only commit the winning door", async () => {
    const b = await loadOpeningBundle(id);
    await Promise.all([
      chooseOpening(b, "role_action", scene),
      chooseOpening(b, "take_work", scene),
    ]);
    expect(db.events.filter((e) => readFirstNight(e.data))).toHaveLength(1);
    expect(
      db.situations.filter((s) => s.category === "hook" || s.situation_key.startsWith("opening_")),
    ).toHaveLength(1);
    expect(db.flags.find((f) => f.flag === OPENING_FLAG)?.value).toBe("role_action");
  });
});
