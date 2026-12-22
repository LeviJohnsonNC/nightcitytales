/**
 * Out of a bar, into a fight and back, over an in-memory campaign.
 *
 * The model is scripted and the database is a stand-in that keeps the rules its SQL
 * keeps. Reading the reply, staging the room, rolling Initiative, saving the fight,
 * walking out of the door and paying for a loss are all the shipping code.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { composeLifeFight, lifeFightExit, playerCombatant } from "@/engine";
import { readGmNotes } from "@/engine/ledger";
import type { Ground } from "../../__tests__/fightHarness";
import { CAMPAIGN_ID, freshDb, type Db } from "../../__tests__/lifeTurnHarness";
import type { GmAsk, GmTurn } from "../schema";

let db: Db = freshDb();
let turns: GmTurn[] = [];
let packets: Record<string, unknown>[] = [];
let ground: Ground = { scene: null, fight: null };

vi.mock("@/lib/backend", async () => {
  const { withFights } = await import("../../__tests__/fightHarness");
  return withFights(
    () => db,
    () => ground,
  );
});
vi.mock("@/lib/backend/campaigns", async () => {
  const { withFights } = await import("../../__tests__/fightHarness");
  return withFights(
    () => db,
    () => ground,
  );
});
vi.mock("@/lib/backend/life", async () => {
  const { withFights } = await import("../../__tests__/fightHarness");
  return withFights(
    () => db,
    () => ground,
  );
});
vi.mock("@/lib/backend/chatInventory", () => ({ listSceneItems: async () => [] }));
vi.mock("../../lifeTurn.server", () => ({ lifeTurnFn: vi.fn() }));
vi.mock("../gmTurn.server", async () => {
  const { answerGm } = await import("../answer.server");
  const { askSchema } = await import("../schema");
  return {
    gmLifeTurnFn: ({ data }: { data: GmAsk }) =>
      answerGm(askSchema.parse(data), "test-model", async (packet) => {
        packets.push(packet as Record<string, unknown>);
        const turn = turns.shift();
        if (!turn) throw new Error("The GM was asked for a turn the test did not script.");
        return { turn, servedModel: "served" };
      }),
  };
});
vi.mock("@/features/campaign/oracles", async (original) => ({
  ...(await original<object>()),
  askOracle: vi.fn(async () => {}),
  answerPendingQuestion: vi.fn(async () => null),
  consultWire: vi.fn(async () => ({ offered: false })),
  consultStreet: vi.fn(async () => null),
  spendWire: vi.fn(async () => {}),
}));
vi.mock("@/features/campaign/worldTick", async (original) => ({
  ...(await original<object>()),
  runWorldTick: vi.fn(async () => {}),
}));

const { liveTurn, loadLife } = await import("../../lifeOps");
const { pendingFight, settleLifeFight, startLifeFight } = await import("../gmFightOps");
const { loadCombat } = await import("@/features/play/combatOps");
const { loadLiveEncounter, saveLiveEncounter } = await import("@/features/campaign/encounterState");
const { lifeExit } = await import("@/features/play/lifeExitCombat");

const said = (over: Partial<GmTurn> = {}): GmTurn => ({
  after: "a quiet drink",
  scene: "Gio slides a glass across the bar.",
  roll: null,
  go: null,
  does: [],
  buys: [],
  pays: [],
  hands: [],
  call: "",
  offer: "none",
  time: "moments",
  where: "the bar",
  met: [],
  remember: [],
  warmer: [],
  faces: [],
  noticed: [],
  threat: null,
  fight: null,
  ...over,
});
const swing = (over: Partial<NonNullable<GmTurn["fight"]>> = {}): GmTurn["fight"] => ({
  because: "attacked",
  words: "punch the bouncer",
  against: [
    { who: "the bouncer", kind: "fists" },
    { who: "the second bouncer", kind: "pistol" },
  ],
  wants: "beat",
  others: ["gio", "the man at the rail"],
  crowd: "few",
  ...over,
});
const say = async (text: string) => liveTurn(await loadLife(CAMPAIGN_ID), text);
const types = () => db.events.map((e) => e.type);
const pending = () => pendingFight(db.events);

/** End the fight as the board would, with these people out of it. */
async function end(
  status: "friendlies_won" | "friendlies_lost",
  over: Record<string, { hp: number; defeated: boolean; data?: object }>,
) {
  const live = (await loadLiveEncounter(CAMPAIGN_ID))!;
  for (const c of Object.values(live.state.combatants)) {
    const change = over[c.isPlayer ? "player" : c.name];
    if (!change) continue;
    c.hp = change.hp;
    c.defeated = change.defeated;
    c.woundState = change.hp <= 0 ? "mortal" : c.woundState;
    Object.assign(live.data[c.id]!, change.data);
  }
  await saveLiveEncounter({ ...live, state: { ...live.state, status } });
}

beforeEach(() => {
  db = freshDb({ location: "g6" });
  turns = [];
  packets = [];
  ground = { scene: null, fight: null };
});

describe("starting one", () => {
  it("takes the player’s own swing, and nobody else’s word for it", async () => {
    turns = [said({ fight: swing({ words: "punch the bouncer in the throat" }) })];
    await say("I tell the bouncer he has a nice jacket");
    expect(pending()).toBeNull();
    // It is still a warning: somebody was ready to go.
    expect(readGmNotes(db.events.at(-1)!.data)!.threat).toMatchObject({ who: "the bouncer" });

    turns = [said({ fight: swing({ words: "I punched the bouncer" }) })];
    await say("Punch the bouncer!");
    expect(pending()).toMatchObject({
      stage: "start",
      at: "g6",
      fight: {
        against: [
          { name: "The bouncer", kind: "fists" },
          { name: "The second bouncer", kind: "pistol" },
        ],
        others: [{ id: "gio" }, { name: "The man at the rail" }],
        wants: "beat",
      },
    });
  });

  it("follows a warning that was given out loud, and is forgotten once they leave", async () => {
    const defied = swing({ because: "defied", words: "", wants: "kill" });
    turns = [said({ threat: { who: "the bouncer", over: "going through the staff door" } })];
    await say("What's behind the staff door?");
    turns = [said({ fight: defied })];
    await say("I go through the staff door");
    expect(packets[1]).toMatchObject({
      warned: [{ who: "the bouncer", over: "going through the staff door" }],
    });
    expect(pending()).toMatchObject({ stage: "start", fight: { wants: "kill" } });

    db = freshDb({ location: "g6" });
    turns = [said({ fight: defied })];
    await say("I go through the staff door");
    expect(pending()).toBeNull();
  });

  it("does nothing else in the same breath", async () => {
    turns = [
      said({
        fight: swing(),
        roll: {
          skill: "brawling",
          against: "",
          dv: 13,
          win: "",
          lose: "",
          cash: "none",
          bet: 0,
          item: "",
        },
        go: { to: "o3", kind: "", heading: "", blocks: 0, how: "" },
        offer: "made",
      }),
    ];
    await say("punch the bouncer and run");
    expect(types()).toEqual(["player_input", "life_narration"]);
    expect(db.campaign.location_key).toBe("g6");
  });

  it("puts everybody who was there on the map of that place, once", async () => {
    turns = [said({ fight: swing() })];
    await say("punch the bouncer");
    await startLifeFight(CAMPAIGN_ID);
    const { encounter } = await loadCombat(CAMPAIGN_ID);
    const people = Object.values(encounter!.state.combatants);
    expect(people.filter((c) => c.side === "hostile").map((c) => c.name)).toEqual(
      expect.arrayContaining(["The bouncer", "The second bouncer"]),
    );
    expect(people.filter((c) => c.side === "neutral").map((c) => c.name)).toEqual(
      expect.arrayContaining(["Gio Katz", "The man at the rail", "Bystander 1", "Bystander 2"]),
    );
    expect(playerCombatant(encounter!.state)).toBeTruthy();
    expect(pending()).toBeNull();
    // Asked for twice, it is the same fight.
    const before = db.events.length;
    await startLifeFight(CAMPAIGN_ID);
    expect(db.events).toHaveLength(before);
  });
});

describe("coming back", () => {
  const start = async (over: Partial<NonNullable<GmTurn["fight"]>> = {}) => {
    turns = [said({ fight: swing(over) })];
    await say("punch the bouncer");
    await startLifeFight(CAMPAIGN_ID);
  };
  const happened = () => String(packets.at(-1)!["happened"]);

  it("has the GM write what really happened, and costs a winner nothing", async () => {
    await start();
    await end("friendlies_won", {
      "The bouncer": { hp: -5, defeated: true, data: { exitReason: "dead" } },
      "The second bouncer": { hp: 9, defeated: true, data: { exitReason: "withdrawn" } },
    });
    expect(pending()).toMatchObject({ stage: "settle", encounterId: "fight-1" });
    turns = [said({ scene: "The music is still going." })];
    await settleLifeFight(CAMPAIGN_ID);
    expect(happened()).toContain("The player is the one still standing.");
    expect(happened()).toContain("Dead: the bouncer.");
    expect(happened()).toContain("Ran off or gave up: the second bouncer.");
    expect(db.vitals.eurobucks).toBe(500);
    expect(db.campaign.minute).toBeLessThan(18 * 60 + 30);
    expect(db.events.at(-1)!.summary).toBe("The music is still going.");
    expect(pending()).toBeNull();
    // They can start another tomorrow, and nobody remembers a warning from before.
    turns = [said({ scene: "Quiet." })];
    await say("Look around");
    expect(packets.at(-1)!["warned"]).toBeUndefined();
  });

  it("puts a loser back on their feet somewhere else, lighter and later", async () => {
    await start();
    await end("friendlies_won", {
      player: { hp: -3, defeated: false },
      "The bouncer": { hp: 30, defeated: true, data: { exitReason: "withdrawn" } },
      "The second bouncer": { hp: 9, defeated: true, data: { exitReason: "withdrawn" } },
    });
    expect(db.vitals.hp_current).toBe(-3);
    turns = [said({ scene: "White light. A drip." })];
    await settleLifeFight(CAMPAIGN_ID);
    expect(db.vitals).toMatchObject({ hp_current: 1, wound_state: "serious", eurobucks: 350 });
    expect(db.campaign.location_key).not.toBe("g6");
    expect(db.campaign.minute + db.campaign.day * 1440).toBeGreaterThan(3 * 1440 + 23 * 60);
    expect(happened()).toContain("The player lost.");
    expect(happened()).toContain("It cost them 150eb.");
    expect(happened()).toContain("1 of 40 HP");
    expect(types().filter((t) => t === "life_fight_settled")).toHaveLength(1);
  });

  it("is charged once when the GM drops out halfway", async () => {
    await start({ wants: "rob" });
    await end("friendlies_won", { player: { hp: 0, defeated: false } });
    turns = [];
    await expect(settleLifeFight(CAMPAIGN_ID)).rejects.toThrow();
    expect(db.vitals.eurobucks).toBe(250);
    expect(pending()).toMatchObject({ stage: "tell" });
    turns = [said({ scene: "Rain on your face." })];
    await settleLifeFight(CAMPAIGN_ID);
    expect(db.vitals.eurobucks).toBe(250);
    expect(happened()).toContain("pockets turned out");
    expect(pending()).toBeNull();
  });

  it("never brings back somebody who died in it", async () => {
    await start();
    await end("friendlies_lost", {
      player: { hp: -9, defeated: true, data: { exitReason: "dead" } },
    });
    db.campaign.status = "lost";
    await settleLifeFight(CAMPAIGN_ID);
    expect(db.vitals.hp_current).toBe(-9);
    expect(types()).not.toContain("life_fight_settled");
  });

  it("can be walked out of by the door", async () => {
    await start();
    const live = (await loadLiveEncounter(CAMPAIGN_ID))!;
    const player = playerCombatant(live.state)!;
    const exit = lifeExit(live, true)!;
    expect(exit.metres).toBeGreaterThan(0);
    const arena = live.layout!.arena;
    const door = arena.environment!.interior!.connections.find((c) => c.to === "outside")!;
    const { rect } = arena.environment!.zones.find((z) => z.id === door.zoneId)!;
    live.data[player.id]!.position = { x: Math.floor(rect.x) + 1, y: Math.floor(rect.y) + 1 };
    expect(lifeFightExit(arena, live.data[player.id]!.position!).reached).toBe(true);
    expect(lifeExit(live, true)!.refusal).toBeNull();
    await saveLiveEncounter({ ...live, state: { ...live.state, status: "resolved" } });
    turns = [said({ scene: "Cold air." })];
    await settleLifeFight(CAMPAIGN_ID);
    expect(happened()).toContain("The player got out while it was still going");
    expect(happened()).toContain("Still in there: ");
  });
});

it("is the same room twice, from the same narration", () => {
  const input = {
    id: "x",
    locationKey: "g6",
    name: "Club Atlantis",
    where: "the bar",
    fight: {
      against: [{ id: "a", name: "A", kind: "fists" as const }],
      others: [],
      crowd: "packed" as const,
      wants: "beat" as const,
    },
  };
  expect(composeLifeFight(input)).toEqual(composeLifeFight(input));
});
