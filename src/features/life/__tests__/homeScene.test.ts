import { describe, expect, it } from "vitest";
import { homeMomentEventData, readHomeMoment } from "@/engine/ledger";
import { homeSleepEventData, readHomeSleep, gmNotesEventData, type GmNotes } from "@/engine";
import { buy, groundOfHome, moveIn, onTheMat, openAt, squareUp } from "@/engine/homeRoom";
import { alreadyHome, sceneSpot } from "@/features/home/stage/guests/scene";
import type { CampaignEvent, CampaignNpc, Json } from "@/lib/backend";
import { homeScene } from "../homeScene";

const doorway =
  "You crack the front door. Sal Ozturk stands in the container lane with a tester screwdriver tucked behind one ear. Behind you, Yuri stays planted by the low table, eyes fixed on the open doorway.\n\nSal asks, “Did you touch the building line?”";
const contact = (npc_id: string, name: string): CampaignNpc => ({
  id: "id-" + npc_id,
  npc_id,
  name,
  disposition: 0,
  status: "alive",
  campaign_id: "fixture",
  location: null,
  notes: null,
  created_at: "",
  updated_at: "",
  data: {
    met: { is: "a neighbour", was: { at: "p4", who: npc_id }, day: 1, look: { gender: "male" } },
  },
});
const notes: GmNotes = {
  where: "Zero’s container",
  room: { name: "Zero’s container", kind: "bedsit", things: [] },
  with: ["yuri", "sal"],
  view: { at: "p4", speaker: { kind: "contact", id: "sal" } },
};
function passage(summary = doorway, meta: GmNotes = notes): CampaignEvent {
  return {
    id: "row",
    type: "life_narration",
    seq: 2,
    summary,
    data: { at: "p4", day: 8, ...gmNotesEventData(meta) } as Json,
    campaign_id: "fixture",
    created_at: "",
    roll: null,
    beat_id: null,
  };
}
const scene = (
  row: CampaignEvent,
  extra: Partial<Parameters<typeof homeScene>[0]> = {},
  faces: Parameters<typeof homeScene>[4] = [],
  phone?: string,
) =>
  homeScene(
    {
      npcs: [contact("sal", "Sal Ozturk"), contact("yuri", "Yuri")],
      clock: { day: 8, minute: 1095 },
      events: [row],
      guests: { here: [], kept: { v: 1, people: {}, here: [] } },
      dead: [],
      ...extra,
    },
    "p4",
    ["Zero"],
    row,
    faces,
    phone,
  );

describe("watching an answered Life turn", () => {
  it("uses the matching input, speaker and reply, keeping the other person at the door", () => {
    const row = passage("Sal stands at the door. Yuri takes a mug. “I needed that.”", {
      ...notes,
      view: { at: "p4", speaker: { kind: "contact", id: "yuri" } },
    });
    const input = {
      ...row,
      type: "player_input",
      seq: 1,
      summary: "I make us both coffee and sit down with Yuri.",
    };
    const events = [input, row];
    expect(scene(row, { events })?.action).toEqual({
      activity: "coffee",
      with: "yuri",
      reply: "I needed that.",
    });
    expect(scene(row, { events }, [], "Sal")?.action).toBeUndefined();
    for (const type of [
      "player_input",
      "action_refused",
      "travelled",
      "check_prompt",
      "life_action",
    ]) {
      expect(scene(row, { events: [...events, { ...row, seq: 3, type }] })?.action).toBeUndefined();
    }
    expect(scene(row)?.action).toBeUndefined();
    expect(
      scene(row, { events: [{ ...input, summary: "I make coffee for Sal." }, row] })?.action,
    ).toBeUndefined();
  });
  it("can find a handoff even without a companion tag and leaves remote images out", () => {
    const row = passage("Yuri takes the other mug. On the feed, Sal takes a cup.", {
      where: "Home",
    });
    const input = { ...row, type: "player_input", seq: 1, summary: "I brew coffee for Yuri." };
    const stage = scene(row, { events: [input, row] });
    expect(stage?.people.map((p) => p.key)).toEqual(["yuri"]);
    expect(stage?.action).toEqual({ activity: "coffee", with: "yuri" });
  });
  it("keeps a spoken reply during a seated conversation separate from a new movement", () => {
    const row = passage("Sal says, “I've had better.”");
    const input = { ...row, type: "player_input", seq: 1, summary: "How was it?" };
    const stage = scene(row, { events: [input, row] });
    expect(stage?.action).toBeUndefined();
    expect(stage?.reply).toEqual({ key: "sal", line: "I've had better." });
  });
  it("pairs an invited guest once and never attributes another speaker's words", () => {
    const row = passage();
    const guest = { name: "Yuri", key: "yuri", since: 20, visit: 1, enjoyed: [] };
    const guests = { here: [guest], kept: { v: 1 as const, here: [guest], people: {} } };
    const input = { ...row, type: "player_input", seq: 1, summary: "We eat dinner together." };
    const stage = scene(row, { guests, events: [input, row] });
    expect(stage?.people.map((p) => p.key)).toEqual(["sal"]);
    expect(stage?.action).toEqual({ activity: "dinner", with: "yuri" });
  });
  it("remembers which offer was answered across a change of period, only on this visit", () => {
    const row = passage("Yuri holds out a mug. “Careful.”", {
      ...notes,
      with: ["yuri"],
      view: { at: "p4", speaker: { kind: "contact", id: "yuri" } },
    });
    const action = { key: "yuri", activity: "coffee" as const, hosted: true, visit: 2 };
    row.data = { ...(row.data as object), ...homeMomentEventData(action) };
    const guest = { key: "yuri", name: "Yuri", since: 7 * 1440 + 570, visit: 2, enjoyed: [] };
    const kept = {
      v: 1 as const,
      people: {},
      here: [guest],
      spare: { ...guest, lives: true as const, day: 7 },
    };
    const events = [{ ...row, type: "player_input", seq: 1, summary: "I'll join him." }, row];
    const bundle = { guests: { kept, here: [guest] }, events, clock: { day: 8, minute: 605 } };
    expect(scene(row, bundle)).toMatchObject({
      answered: "shared",
      action: { with: "yuri", activity: "coffee", hosted: true, reply: "Careful." },
    });
    expect(
      scene(row, { ...bundle, guests: { kept, here: [{ ...guest, visit: 3 }] } })?.action,
    ).toBeUndefined();
    expect(
      scene(row, {
        ...bundle,
        guests: { kept: { ...kept, spare: { key: "yuri", name: "Yuri", day: 7 } }, here: [guest] },
      })?.action,
    ).toBeUndefined();
    expect(scene(row, bundle, [], "Yuri")?.action).toBeUndefined();
    row.data = {
      ...(row.data as object),
      ...homeMomentEventData({ ...action, activity: "pass", hosted: false }),
    };
    expect(scene(row, bundle)?.answered).toBe("passed");
    expect(scene(row, bundle)?.action).toBeUndefined();
    for (const invalid of [{ activity: "shower" }, { visit: -1 }, { key: "" }, { hosted: 1 }]) {
      expect(readHomeMoment({ homeMoment: { ...action, ...invalid } })).toBeNull();
    }
  });
  it("crosses midnight only for the recorded bedtime and reuses the same shout", () => {
    const sleep = { day: 9, minute: 370, shout: true };
    const row = passage();
    row.data = { ...(row.data as object), ...homeSleepEventData(sleep) };
    const events = [row, { ...row, seq: 3, type: "day_began" }];
    expect(readHomeSleep(row.data)).toEqual(sleep);
    expect(readHomeSleep({ homeSleep: { ...sleep, shout: "yes" } })).toBeNull();
    expect(scene(row, { events, clock: sleep })).toEqual({
      seq: row.seq,
      people: [],
      action: { activity: "sleep", shout: true },
    });
    expect(scene(row, { events, clock: { ...sleep, minute: 450 } })).toBeUndefined();
    expect(
      scene(row, { events: [...events, { ...row, type: "travelled", seq: 4 }], clock: sleep }),
    ).toBeUndefined();
  });
});

describe("sharing a Life scene with the apartment", () => {
  it("keeps the identified Sal at the door if a namesake is in the contacts", () => {
    const npcs = [
      contact("other", "Sal Ozturk"),
      contact("sal", "Sal Ozturk"),
      contact("yuri", "Yuri"),
    ];
    const people = scene(passage(), { npcs })?.people;
    expect(people).toHaveLength(2);
    expect(people?.[0]).toMatchObject({ key: "sal", speaking: true, by: "door" });
  });
  it("recognizes the speaker on an older contact row without relying on an invitation", () => {
    const row = passage("“Can we talk?”", {
      where: "Home",
      view: { at: "p4", speaker: { kind: "contact", id: "sal" } },
    });
    expect(
      scene(row, { npcs: [{ ...contact("sal", "Sal Ozturk"), data: {} }] })?.people,
    ).toMatchObject([{ key: "sal", name: "Sal Ozturk", speaking: true }]);
  });
  it("stages the speaker at the threshold and the other contact inside, without requiring a friendship", () => {
    expect(scene(passage())?.people).toMatchObject([
      {
        key: "sal",
        name: "Sal Ozturk",
        speaking: true,
        by: "door",
        disposition: 0,
        look: { gender: "male" },
      },
      { key: "yuri", name: "Yuri", speaking: false, by: "table" },
    ]);
  });
  it("resolves first names, walk-ons and clear placements even if the old row lacked a list", () => {
    expect(scene(passage(doorway, { where: "" }), { npcs: [] })?.people).toMatchObject([
      { name: "Sal Ozturk", by: "door" },
      { name: "Yuri", by: "table" },
    ]);
    const walkon = {
      kind: "walkon",
      name: "Yuri",
      subject: "neighbor",
      label: "Neighbor",
      gender: "male",
      key: "walkon:neighbor",
    } as const;
    expect(scene(passage(), {}, [walkon])?.people.map((p) => p.key)).toEqual(["sal", "yuri"]);
    expect(scene(passage("Sal stands by the front door.", { where: "" }))?.people).toMatchObject([
      { key: "sal", by: "door" },
    ]);
    const tagged = passage("“Hello.”", {
      where: "",
      view: { at: "p4", speaker: { kind: "walkon", id: "neighbor" } },
    });
    expect(scene(tagged, { npcs: [] }, [walkon])?.people).toMatchObject([
      { key: "walkon:neighbor", speaking: true },
    ]);
  });
  it("doesn't turn recollections, a caller or a person who left into guests", () => {
    const text = "You remember Sal Ozturk. “Yuri stands by the table.” Sal appears on the phone.";
    expect(scene(passage(text, { where: "" }))?.people).toEqual([]);
    expect(scene(passage(), {}, [], "Sal Ozturk")?.people.map((p) => p.key)).toEqual(["yuri"]);
    expect(scene(passage(doorway + " Yuri walks out."))?.people.map((p) => p.key)).toEqual(["sal"]);
    expect(
      scene(passage(doorway + " Yuri leaves a mug on the table."))?.people.map((p) => p.key),
    ).toEqual(["sal", "yuri"]);
    expect(
      scene(passage("Yuri is gone. “Goodbye.”", { where: "", with: ["yuri"] }))?.people,
    ).toEqual([]);
  });
  it("doesn't duplicate invited visitors or bring back unavailable people", () => {
    const guest = { name: "Sal Ozturk", key: "sal", since: 60, visit: 2, enjoyed: [] };
    expect(
      scene(passage(), {
        guests: { here: [guest], kept: { v: 1, here: [guest], people: {} } },
      })?.people.map((p) => p.key),
    ).toEqual(["yuri"]);
    const sal = { ...contact("sal", "Sal Ozturk"), status: "dead" };
    const yuri = {
      ...contact("yuri", "Yuri"),
      data: { laidUp: { at: "hospital", day: 7, until: 9 } },
    };
    expect(scene(passage(), { npcs: [sal, yuri] })?.people).toEqual([]);
  });
  it("drops the cast on travel, sleep, a new day, another address or someone else's room", () => {
    const row = passage();
    for (const type of ["travelled", "rested", "moved_house", "life_fight_settled"]) {
      expect(scene(row, { events: [row, { ...row, seq: 3, type }] })).toBeUndefined();
    }
    expect(scene(row, { clock: { day: 9, minute: 360 } })).toBeUndefined();
    expect(scene({ ...row, data: { at: "x3", day: 8 } })).toBeUndefined();
    expect(scene(passage(doorway, { where: "In the container lane" }))).toBeUndefined();
    expect(
      scene(
        passage(doorway, {
          where: "Next door",
          room: { name: "Sal's flat", kind: "flat", things: [] },
        }),
      ),
    ).toBeUndefined();
  });
  it("uses free floor near the player in a bare container and the actual table when one exists", () => {
    const room = moveIn("container", { look: 0 });
    const table = buy(room, squareUp(room, { good: "coffee", x: 4, y: 2, turn: 0 }));
    if (!table.ok) throw Error(table.reason);
    for (const home of [room, table.home]) {
      const you = alreadyHome(home, true);
      const sal = sceneSpot(home, "door", you, [you])!;
      const yuri = sceneSpot(home, "table", you, [you, sal])!;
      expect(sal).toEqual(onTheMat(home));
      for (const at of [you, sal, yuri]) expect(openAt(groundOfHome(home), at)).toBe(true);
      expect(Math.hypot(you.x - yuri.x, you.y - yuri.y)).toBeGreaterThan(0.49);
      if (home === table.home) expect(Math.hypot(yuri.x - 4, yuri.y - 2)).toBeLessThan(2);
      else {
        const across = [sal, you, yuri]
          .map((p) => (p.x + p.y) * Math.SQRT1_2)
          .sort((a, b) => a - b);
        for (let i = 1; i < across.length; i++)
          expect(across[i]! - across[i - 1]!).toBeGreaterThan(0.5);
      }
    }
  });
});
