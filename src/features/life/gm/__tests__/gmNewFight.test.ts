/**
 * One of the new fights, out of a bar and back, over an in-memory campaign.
 *
 * The model is scripted and the database is a stand-in that keeps the rules its SQL keeps.
 * Everything between is the shipping code: who is in it and with what, every turn of it
 * written down, picking it up again after a refresh, and what it leaves behind.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { seededRng, type CardId } from "@/engine";
import { cardTakenEventData, readAttackEventData, readDeathSaveEventData } from "@/engine/ledger";
import {
  act,
  exitsOf,
  SKIRMISH,
  youIn,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
} from "@/engine/skirmish";
import { anything } from "@/engine/skirmish/__tests__/fixtures";
import type { CampaignInventoryItem } from "@/lib/backend";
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
const { settleLifeFight, startLifeFight } = await import("../gmFightOps");
const { loadLiveEncounter } = await import("../../__tests__/fightHarness");
const { mendInjury, readInjury } = await import("@/features/campaign/injury");
const { BLEW_OVER, FightKeeper, loadFight } = await import("@/features/skirmish/fightOps");
const { resume, savedFight, writtenOn } = await import("@/features/skirmish/fightState");
const { whatHappened } = await import("@/features/skirmish/fightReport");

const said = (over: Partial<GmTurn> = {}): GmTurn => ({
  speaker: "",
  area: "",
  after: "a quiet drink",
  scene: "Gio slides a glass across the bar.",
  roll: null,
  earn: null,
  go: null,
  does: [],
  buys: [],
  pays: [],
  hands: [],
  call: "",
  offer: "none",
  job: null,
  story: null,
  time: "moments",
  where: "the bar",
  met: [],
  remember: [],
  settled: [],
  numbers: [],
  warmer: [],
  room: null,
  faces: [],
  noticed: [],
  threat: null,
  fight: null,
  ...over,
});
type Swing = NonNullable<GmTurn["fight"]>;
const PLAIN = { as: "street", gender: "", color: "", hair: "", hair_color: "", by: "" } as const;
const swing = (over: Partial<Swing> = {}): Swing => ({
  because: "attacked",
  words: "punch the bouncer",
  wants: "beat",
  crowd: "few",
  against: [
    { ...PLAIN, who: "the bouncer", kind: "fists" },
    { ...PLAIN, who: "the second bouncer", kind: "pistol" },
  ],
  others: [
    { ...PLAIN, who: "gio" },
    { ...PLAIN, who: "the man at the rail" },
  ],
  ground: { at: "here", light: "lamps", walls: "brick", state: "worn", weather: "dry", things: [] },
  ...over,
});
const row = (over: Partial<CampaignInventoryItem> & { id: string; item_id: string }) =>
  ({
    campaign_id: CAMPAIGN_ID,
    kind: "weapon",
    slot: "weapon",
    quantity: 1,
    equipped: true,
    ammo_loaded: null,
    current_sp: null,
    condition: "ok",
    notes: null,
    ...over,
  }) as unknown as CampaignInventoryItem;
const has = (id: string) => db.inventory.find((r) => r.id === id)!;

/** They swing, and it starts. */
async function begin(over: Partial<Swing> = {}) {
  // Nobody kills over a punch they were not warned about.
  if (over.wants === "kill") {
    turns = [said({ threat: { who: "the bouncer", over: "coming one step closer" } })];
    await liveTurn(await loadLife(CAMPAIGN_ID), "What's behind the staff door?");
  }
  turns = [said({ fight: swing(over) })];
  await liveTurn(await loadLife(CAMPAIGN_ID), "punch the bouncer");
  await startLifeFight(CAMPAIGN_ID);
  return load();
}
/** What the screen does when it is opened, or opened again. */
async function load() {
  const live = (await loadLiveEncounter())!;
  const saved = savedFight(live)!;
  const keeper = new FightKeeper(CAMPAIGN_ID, 3, live, saved, undefined, async () => undefined);
  return { live, saved, keeper, state: resume(live, saved) };
}
type Fight = Awaited<ReturnType<typeof load>>;
const rng = () => Math.random();
async function turn(fight: Fight, action: SkirmishAction) {
  const { state, events } = act(fight.state, action, rng);
  fight.state = state;
  await fight.keeper.keep({ state, events });
  return events;
}
const but = (s: Skirmish, over: (s: Skirmish) => void) => {
  const copy = structuredClone(s);
  over(copy);
  return copy;
};
/** Written down as it is, the way a turn that did this would have been. */
async function put(fight: Fight, over: (s: Skirmish) => void, events: SkirmishEvent[] = []) {
  fight.state = but(fight.state, over);
  await fight.keeper.keep({ state: fight.state, events });
}
/** Two of them get to the player, and the second is the one that ruins something. */
const hurtBy = ({ fighters }: Skirmish): SkirmishEvent[] => {
  const by = Object.values(fighters).filter((f) => f.side === "them");
  const impact = { roll: 10, need: 4, grade: "critical", damage: 9, soaked: 2 };
  const [first, second] = [30, 21].map((hp, i) => ({
    ...{ type: "strike", id: by[i]!.id, targetId: "you", blade: "fists", tenths: 7 },
    impact: { ...impact, hp },
  }));
  return [first, second, { type: "injury", id: "you", part: "arm" }] as SkirmishEvent[];
};
const since = (type: string) => db.events.filter((e) => e.type === type);
const attacks = () => since("attack").map((e) => readAttackEventData(e.data));

// Whole fights, with the whole campaign round them.
vi.setConfig({ testTimeout: 30_000 });
beforeEach(() => {
  const dice = seededRng(2045);
  vi.spyOn(Math, "random").mockImplementation(dice);
  db = freshDb({ location: "g6" });
  db.inventory = [
    row({ id: "pistol", item_id: "heavy_pistol", ammo_loaded: 5 }),
    row({ id: "rounds", item_id: "basic_ammo", slot: "ammunition", quantity: 20 }),
    row({
      id: "frags",
      item_id: "ap_ammo",
      slot: "ammunition",
      quantity: 2,
      notes: "Grenade",
    }),
  ];
  turns = [];
  packets = [];
  ground = { scene: null, fight: null };
});

describe("one of the new fights", () => {
  it("starts with the player's own things and the people the GM named, and no opening shots", async () => {
    const { live, saved, state } = await begin();
    const names = Object.values(state.fighters).map((f) => f.name);
    expect(names).toEqual(
      expect.arrayContaining(["The bouncer", "The second bouncer", "Gio Katz"]),
    );
    expect(state.fighters["you"]).toMatchObject({ hp: 40, hpMax: 40, role: "you" });
    expect(state.who).toBe("solo");
    expect(saved.from.guns).toMatchObject([{ id: "pistol", loaded: 5, magazine: 8 }]);
    expect(state.grenades).toEqual({ frag: 2 });
    expect(state.actions).toBe(2);
    expect(attacks()).toEqual([]);
    // One id for each of them, on the rows and in the fight alike.
    for (const id of Object.keys(state.fighters))
      if (id !== "you") expect(live.state.combatants[id]!.name).toBe(state.fighters[id]!.name);
  });

  it("is where it was left after a refresh, whatever has been done in it", async () => {
    for (let seed = 1; seed <= 12; seed++) {
      db = freshDb({ location: seed % 2 ? "g6" : "l1" });
      ground = { scene: null, fight: null };
      let fight = await begin({ wants: seed % 3 ? "beat" : "kill" });
      const pick = seededRng(seed);
      for (let i = 0; i < 25 && !fight.state.outcome; i++) {
        await turn(fight, anything(fight.state, pick));
        expect(fight.keeper.status).toBe("kept");
        if (fight.state.outcome) break;
        const again = await load();
        expect(again.state).toEqual(JSON.parse(JSON.stringify(fight.state)));
        // The rows say the same as the fight does.
        for (const f of Object.values(fight.state.fighters)) {
          const id =
            f.id === "you"
              ? Object.values(again.live.state.combatants).find((c) => c.isPlayer)!.id
              : f.id;
          const c = again.live.state.combatants[id];
          if (c) expect([c.hp, c.defeated], f.name).toEqual([Math.max(0, f.hp), f.down]);
        }
        expect(db.vitals.hp_current).toBe(fight.state.fighters["you"]!.hp);
        if (i % 4 === 3) fight = again;
      }
    }
  });

  it("takes the rounds and the grenades out of what they own, once, when it is over", async () => {
    const fight = await begin();
    await put(fight, (s) => {
      s.fighters["you"]!.loaded[0]!--;
      s.grenades = { frag: 1 };
      s.spare!.rounds.basic! -= 8;
    });
    // Not until it is settled: until then the fight itself knows.
    expect([has("pistol").ammo_loaded, has("rounds").quantity, has("frags").quantity]).toEqual([
      5, 20, 2,
    ]);
    const gone = (s: Skirmish) => {
      for (const f of Object.values(s.fighters)) if (f.side === "them") f.down = true;
      s.outcome = "won";
    };
    await put(fight, gone);
    expect(has("pistol").ammo_loaded).toBeLessThan(5);
    expect([has("rounds").quantity, has("frags").quantity]).toEqual([12, 1]);
  });

  it("wears the armor out by one for every time something got through to them", async () => {
    db.inventory.push(
      row({ id: "vest", item_id: "kevlar", kind: "armor", slot: "body", current_sp: 7 }),
    );
    const fight = await begin();
    expect(fight.saved.from.sp).toBe(7);
    await put(fight, (s) => {
      s.tally.struck = 3;
    });
    const player = Object.values((await load()).live.state.combatants).find((c) => c.isPlayer)!;
    expect(player.spBody).toBe(4);
  });

  it("writes down what the room did, and whose doing it was", async () => {
    const fight = await begin();
    const [one, two] = Object.values(fight.state.fighters).filter((f) => f.side === "them");
    const { id: coverId } = fight.state.arena.cover![0]!;
    const [at, from] = [one!.tile, [one!.tile]];
    const mine = fight.state.fighters["you"]!.name ?? "";
    await put(
      fight,
      (s) => {
        s.fighters[one!.id]!.hp = 6;
        s.fighters[two!.id]!.hp = 9;
        s.fighters["you"]!.hp = 25;
      },
      [
        { type: "wreck", id: "you", coverId, at, gun: "heavy_pistol", broken: null },
        {
          ...{ type: "boom", coverId, from, kind: "blows", radius: 4.2, by: "you", cover: [] },
          hurt: [
            { id: one!.id, damage: 14, hp: 12 },
            { id: "you", damage: 10, hp: 30 },
          ],
        },
        { type: "burn", id: one!.id, by: "you", damage: 6, hp: 6 },
        {
          ...{ type: "topple", id: two!.id, coverId, pieces: [coverId], dir: at, tiles: from },
          hurt: [{ id: "you", damage: 5, hp: 25 }],
        },
        { type: "burn", id: "you", by: "you", damage: 0, hp: 25 },
      ] as SkirmishEvent[],
    );
    const [boom, own, fire, shelf, burning] = attacks();
    expect(boom).toMatchObject({ playerAttack: true, damage: 14, hpAfter: 12 });
    expect(boom!.weapon).toMatch(/^Exploding /);
    // Caught in it themselves: that was the thing, and not a shot of their own.
    expect(own).toMatchObject({ playerAttack: false, playerTarget: true, weapon: null });
    expect(own!.attacker).toMatch(/^The exploding /);
    expect(fire).toMatchObject({ weapon: "Fire", attackStyle: "melee", hpAfter: 6 });
    expect(shelf).toMatchObject({ attacker: two!.name, playerTarget: true });
    expect(shelf!.weapon).toMatch(/^Falling /);
    expect(burning!.attacker).toBe("The fire");
    expect(attacks().some((a) => a!.attacker === mine && a!.target === mine)).toBe(false);
    expect(since("cover_damaged").map((e) => e.data)).toMatchObject([
      { player_attack: true, cover: coverId, destroyed: false },
      { player_attack: true, cover: coverId, went: "blew up" },
      { player_attack: false, cover: coverId, went: "pushed over" },
    ]);
  });

  it("tells the GM what went up, what burned and what came down", async () => {
    const fight = await begin();
    const them = Object.values(fight.state.fighters).filter((f) => f.side === "them");
    const [car, shelf] = fight.state.arena.cover!.map((c) => c.id);
    const at = them[0]!.tile;
    const boom = { type: "boom", from: [at], kind: "blows", radius: 4.2, by: "you", cover: [] };
    const over = { type: "topple", id: "you", pieces: [shelf], dir: at, tiles: [at], hurt: [] };
    await put(
      fight,
      (s) => {
        for (const f of them) Object.assign(s.fighters[f.id]!, { down: true, gone: true });
        s.outcome = "won";
      },
      [
        { ...boom, coverId: car, hurt: [] },
        { type: "blaze", tiles: [at], from: at, by: "you" },
        { type: "blaze", tiles: [at], from: at, by: "you" },
        { ...over, coverId: shelf },
      ] as unknown as SkirmishEvent[],
    );
    expect(since("cover_damaged")).toHaveLength(3);
    turns = [said({ scene: "Smoke." })];
    await settleLifeFight(CAMPAIGN_ID);
    const told = String(packets.at(-1)!["happened"]);
    expect(told).toMatch(/The [a-z ]+ blew up\./);
    expect(told).toContain("Part of the place was on fire. It has burned out.");
    expect(told).toMatch(/The [a-z ]+ was pushed over\./);
    // Nobody was shot at, and all the same somebody heard it.
    expect(told).toMatch(/called it in|on their way|coming|pulling up/);
  });

  it("carries on with one saved before anything could burn", async () => {
    const fight = await begin();
    const older = structuredClone(fight.saved);
    delete older.state.fires;
    delete older.state.fuses;
    const again = { ...fight, state: resume(fight.live, older) };
    expect([again.state.fires, again.state.fuses]).toEqual([[], []]);
    await turn(again, { kind: "end" });
    expect(again.keeper.status).toBe("kept");
  });

  it("hands the GM who died, who is only down and who ran, and Life carries on", async () => {
    const fight = await begin();
    const id = (name: string) =>
      Object.values(fight.state.fighters).find((f) => f.name === name)!.id;
    const [one, two] = [id("The bouncer"), id("The second bouncer")];
    await put(
      fight,
      (s) => {
        Object.assign(s.fighters[one]!, { hp: 0, down: true, beyond: true });
        Object.assign(s.fighters[two]!, { down: true, gone: true });
        s.fighters["you"]!.hp = 22;
        s.outcome = "won";
      },
      [{ type: "down", id: one, beyond: true } as unknown as SkirmishEvent],
    );
    expect(since("death_save").map((e) => readDeathSaveEventData(e.data))).toMatchObject([
      { combatant: "The bouncer", died: true },
    ]);
    turns = [said({ scene: "The music is still going." })];
    await settleLifeFight(CAMPAIGN_ID);
    const told = String(packets.at(-1)!["happened"]);
    expect(told).toContain("The player is the one still standing.");
    expect(told).toContain("Dead: the bouncer.");
    expect(told).toContain("Ran off or gave up: the second bouncer.");
    expect(told).toContain("22 of 40 HP");
    expect(db.vitals.hp_current).toBe(22);
    expect(db.campaign.phase).toBe("life");
  });

  it("takes the Luck they spent out of what they had, once it is over", async () => {
    const fight = await begin();
    expect(fight.state.luck).toBe(5);
    const target = Object.values(fight.state.fighters).find((f) => f.side === "them")!;
    await put(fight, (s) => {
      s.fighters[target.id]!.tile = { ...s.fighters["you"]!.tile };
      s.fighters[target.id]!.tile.col += 1;
    });
    await turn(fight, { kind: "strike", targetId: target.id, luck: 2 });
    expect((await load()).state.luck).toBe(3);
    expect(db.vitals.luck_current).toBe(5);
    await put(fight, (s) => {
      for (const f of Object.values(s.fighters)) if (f.side === "them") f.down = true;
      s.outcome = "won";
    });
    expect(db.vitals.luck_current).toBe(3);
    expect(Object.fromEntries(whatHappened(fight.state, fight).tally)["Luck spent"]).toBe(
      "2, with 3 left",
    );
  });

  it("knows somebody who gave themselves up from somebody who died", async () => {
    const fight = await begin();
    const [one, two] = Object.values(fight.state.fighters).filter((f) => f.side === "them");
    await put(
      fight,
      (s) => {
        Object.assign(s.fighters[one!.id]!, { hp: 0, down: true, beyond: true });
        Object.assign(s.fighters[two!.id]!, { down: true, gaveUp: true });
        s.outcome = "won";
      },
      [
        { type: "down", id: one!.id, beyond: true } as unknown as SkirmishEvent,
        {
          ...{ type: "talk", id: "you", targetId: two!.id },
          ...{ tenths: 7, need: 4, roll: 8, won: true },
        },
      ],
    );
    expect(whatHappened(fight.state, fight).people).toContain(
      `Gave up: ${two!.name!.replace("The", "the")}.`,
    );
    turns = [said({ scene: "Nobody is dancing." })];
    await settleLifeFight(CAMPAIGN_ID);
    const told = String(packets.at(-1)!["happened"]);
    expect(told).toContain(`Ran off or gave up: ${two!.name!.replace("The", "the")}.`);
  });

  it("can be walked out of", async () => {
    const fight = await begin();
    const { arena } = fight.state;
    await put(fight, (s) => {
      s.fighters["you"]!.tile = exitsOf(arena).tiles[0]!;
    });
    const events = await turn(fight, { kind: "leave" });
    expect(events.at(-1)).toMatchObject({ type: "over", won: true });
    turns = [said({ scene: "Cold air." })];
    await settleLifeFight(CAMPAIGN_ID);
    const told = String(packets.at(-1)!["happened"]);
    expect(told).toContain("The player got out while it was still going");
    expect(told).toContain("Still in there: ");
  });

  it("costs somebody who loses what losing always cost", async () => {
    const fight = await begin();
    await put(fight, (s) => {
      Object.assign(s.fighters["you"]!, { hp: 0, down: true });
      s.outcome = "lost";
    });
    expect(ground.fight!.encounter.status).toBe("friendlies_lost");
    turns = [said({ scene: "White light. A drip." })];
    await settleLifeFight(CAMPAIGN_ID);
    expect(db.vitals).toMatchObject({ hp_current: 1, eurobucks: 350 });
    expect(String(packets.at(-1)!["happened"])).toContain("The player lost.");
  });

  /** Won, with the pistol on the floor, by somebody who took ten getting there. */
  const wonWith = async (
    took: CardId,
    also: { over?: (s: Skirmish) => void; events?: (s: Skirmish) => SkirmishEvent[] } = {},
  ) => {
    db.events.push({
      ...{ id: "card", campaign_id: CAMPAIGN_ID, summary: "", beat_id: null, seq: 0 },
      ...{ type: "card_taken", data: cardTakenEventData({ rank: 5, took, left: "next" }) },
      created_at: "",
    } as never);
    const fight = await begin();
    const before = youIn(fight.state).hp;
    await put(
      fight,
      (s) => {
        for (const f of Object.values(s.fighters))
          if (f.side === "them") Object.assign(f, { hp: 0, down: true });
        youIn(s).hp = before - 10;
        s.outcome = "won";
        also.over?.(s);
      },
      [
        ...(also.events?.(fight.state) ?? []),
        {
          ...{ type: "strike", id: foes(fight.state)[0]!, targetId: "you", blade: "fists" },
          ...{ tenths: 5 },
          impact: { roll: 9, need: 5, grade: "hit", damage: 10, soaked: 0, hp: before - 10 },
        } as never,
      ],
    );
    turns = [said({ scene: "Quiet." })];
    await settleLifeFight(CAMPAIGN_ID);
    // Asked for twice, as a page that was closed halfway will.
    await settleLifeFight(CAMPAIGN_ID);
    return before;
  };
  const foes = (s: Skirmish) =>
    Object.values(s.fighters).flatMap((f) => (f.side === "them" ? [f.id] : []));
  it("puts back half of what it took, for a Medtech who stitches themselves up", async () => {
    const had = db.vitals.eurobucks;
    const before = await wonWith("stitches");
    expect(db.vitals).toMatchObject({ hp_current: before - 5, eurobucks: had });
    expect(String(packets.at(-1)!["happened"])).toContain("stitched themselves up");
  });
  it("is money for every gun left on the floor, once, for a Tech who strips them", async () => {
    const had = db.vitals.eurobucks;
    const before = await wonWith("for_parts");
    // The bouncer only had their fists.
    expect(db.vitals).toMatchObject({ hp_current: before - 10, eurobucks: had + 40 });
    expect(
      db.events.filter(
        (e) => e.type === "life_action" && JSON.stringify(e.data).includes("for_parts"),
      ),
    ).toHaveLength(1);
  });

  it("is a reward for everybody left breathing, once, for a Lawman who hands them in", async () => {
    const had = db.vitals.eurobucks;
    await wonWith("reward_money");
    const paid = db.events.filter(
      (e) => e.type === "life_action" && JSON.stringify(e.data).includes("reward_money"),
    );
    expect(paid).toHaveLength(1);
    const { amount } = paid[0]!.data as { amount: number };
    expect(amount % 60).toBe(0);
    expect(amount).toBeGreaterThan(0);
    expect(db.vitals.eurobucks).toBe(had + amount);
  });

  const shots = (s: Skirmish) =>
    [1, 2].map(
      () =>
        ({
          ...{ type: "shot", id: "you", targetId: foes(s)[0]!, gun: "heavy_pistol" },
          ...{ odds: { tenths: 5, need: 6, shield: "none", coverId: null, metres: 4, parts: [] } },
          impacts: [{ roll: 8, need: 6, grade: "hit", damage: 5, soaked: 0, hp: 10 }],
        }) as never,
    );
  it("puts every round and grenade back, for a Nomad with more in the trunk", async () => {
    const start = db.inventory;
    for (const took of ["next", "in_the_trunk"] as const) {
      db = freshDb({ location: "g6" });
      db.inventory = structuredClone(start);
      ground = { scene: null, fight: null };
      await wonWith(took, {
        events: shots,
        over: (s) => {
          youIn(s).loaded[0] = 0;
          s.grenades.frag = 0;
        },
      });
      const all = took === "in_the_trunk";
      expect(has("pistol").ammo_loaded === 5).toBe(all);
      expect(has("frags").quantity).toBe(all ? 2 : 0);
      expect(
        db.events.filter((e) => JSON.stringify(e.data).includes('"in_the_trunk","day')),
      ).toHaveLength(all ? 1 : 0);
    }
  });
  it("keeps the police out of it for a Lawman, who writes it up as nothing", async () => {
    const heat = () => db.clocks.find((c) => c.clock_key === "heat")?.filled ?? 0;
    for (const took of ["next", "paperwork"] as const) {
      db.events = [];
      db.clocks = [];
      ground = { scene: null, fight: null };
      await wonWith(took, { events: shots });
      const filed = took === "paperwork";
      expect(heat() > 0).toBe(!filed);
      expect(String(packets.at(-1)!["happened"]).includes("have it down as nothing")).toBe(filed);
    }
  });
  it("says at the end what it came to, and on a job what losing meant", async () => {
    const fight = await begin();
    const id = (name: string) =>
      Object.values(fight.state.fighters).find((f) => f.name === name)!.id;
    await put(fight, (s) => {
      Object.assign(s.fighters[id("The bouncer")]!, { hp: 0, down: true });
      Object.assign(s.fighters[id("The second bouncer")]!, { hp: 0, down: true, beyond: true });
      Object.assign(s.fighters[id("Gio Katz")]!, { down: true, gone: true });
      Object.assign(s.fighters["you"]!, { hp: 0, down: true });
      s.fighters["you"]!.loaded[0]!--;
      s.spare!.rounds.basic! -= 8;
      s.outcome = "lost";
    });
    const said = whatHappened(fight.state, fight);
    expect(said.title).toBe("You went down");
    expect(said.people).toEqual([
      "Dead: the second bouncer.",
      "Down: the bouncer.",
      "Ran: Gio Katz.",
    ]);
    expect(Object.fromEntries(said.tally)["Ammunition spent"]).toMatch(/^(9|10)$/);
    // Life's Game Master says what comes next. A job has nobody to, so the card does, and the
    // player is left with the one Hit Point it promises.
    expect(said.after).toBeNull();
    const origin = JSON.parse(JSON.stringify(fight.live.origin).replace(/life-fight:/g, "job:"));
    const job = { ...fight.live, origin } as typeof fight.live;
    expect(whatHappened(fight.state, { ...fight, live: job }).after).toContain("1 HP");
    const hp = (live: typeof job) =>
      Object.values(writtenOn(live, fight.state, fight.saved.from).state.combatants).find(
        (c) => c.isPlayer,
      )!.hp;
    expect([hp(fight.live), hp(job)]).toEqual([0, 1]);
  });

  it("kills them only when somebody meant to, and the die says so", async () => {
    for (const wants of ["beat", "kill"] as const) {
      const ends = new Set<string>();
      for (let seed = 0; seed < 12; seed++) {
        db = freshDb({ location: "g6" });
        ground = { scene: null, fight: null };
        const fight = await begin({ wants });
        await put(fight, (s) => {
          s.fighters["you"]!.hp = 1;
          for (const f of Object.values(s.fighters)) if (f.side === "them") f.skill = 40;
        });
        for (let i = 0; i < 12 && !fight.state.outcome; i++) await turn(fight, { kind: "end" });
        expect(fight.state.outcome).toBe("lost");
        const me = ground.fight!.combatants.find((c) => c.is_player)!;
        const dead = (me.data as { exitReason?: string }).exitReason === "dead";
        const saves = since("death_save").map((e) => readDeathSaveEventData(e.data));
        expect(saves.filter((d) => d?.combatant === me.name)).toHaveLength(
          wants === "kill" ? 1 : 0,
        );
        expect(fight.state.died ?? false).toBe(dead);
        ends.add(dead ? "died" : "lived");
      }
      expect([...ends].sort()).toEqual(wants === "kill" ? ["died", "lived"] : ["lived"]);
    }
  });

  it("remembers an injury until it is seen to, and takes it into the next one", async () => {
    const fight = await begin();
    const { arm } = SKIRMISH.injury;
    await put(
      fight,
      (s) => {
        s.injury = "arm";
        s.outcome = "won";
        for (const f of Object.values(s.fighters)) if (f.side === "them") f.down = true;
      },
      hurtBy(fight.state),
    );
    expect(readInjury(db.flags)).toEqual({ part: "arm", day: 3 });
    expect(attacks().map((a) => a!.criticalInjury)).toEqual([false, true]);
    turns = [said({ scene: "It hurts." })];
    await settleLifeFight(CAMPAIGN_ID);
    // Told as it happens, and there to be seen from then on.
    expect(String(packets.at(-1)!["happened"])).toContain(
      `It left them with a ${arm.name.toLowerCase()}`,
    );
    expect((packets.at(-1)!["you"] as { hurt: string }).hurt).toContain(arm.name.toLowerCase());
    ground = { scene: null, fight: null };
    const next = await begin();
    expect(next.state.injury).toBe("arm");
    await put(next, (s) => {
      s.outcome = "won";
      for (const f of Object.values(s.fighters)) if (f.side === "them") f.down = true;
    });
    // The same one, on the day it happened.
    db.campaign.day = 9;
    expect(readInjury(db.flags)).toEqual({ part: "arm", day: 3 });
    turns = [said({ scene: "Quiet, after." })];
    await settleLifeFight(CAMPAIGN_ID);
    // An old one is not this fight's doing.
    expect(String(packets.at(-1)!["happened"])).not.toContain("left them with");

    const { mending } = SKIRMISH.injury;
    const chair = { campaignId: CAMPAIGN_ID, practice: ["g6"] };
    db.vitals.eurobucks = mending.cost - 1;
    await expect(mendInjury(chair)).rejects.toThrow("on hand");
    db.vitals.eurobucks = mending.cost + 20;
    await expect(mendInjury({ ...chair, practice: ["l1"] })).rejects.toThrow("chair");
    const before = db.campaign.minute!;
    await mendInjury(chair);
    expect(readInjury(db.flags)).toBeNull();
    expect(db.vitals.eurobucks).toBe(20);
    expect((db.campaign.minute! - before + 1440) % 1440).toBe(mending.hours * 60);
    await expect(mendInjury(chair)).rejects.toThrow("nothing left");
    expect(db.vitals.eurobucks).toBe(20);
  });
});

describe("when it cannot be saved", () => {
  it("tries again by itself, then waits to be told to, and loses nothing", async () => {
    const backend = await import("@/lib/backend");
    const fight = await begin();
    const said_: string[] = [];
    const { live, saved } = fight;
    let down = 2;
    const keeper = new FightKeeper(
      CAMPAIGN_ID,
      3,
      live,
      saved,
      (s) => said_.push(s),
      async () => undefined,
    );
    fight.keeper = keeper;
    const real = backend.saveEncounter;
    const spy = vi.spyOn(backend, "saveEncounter").mockImplementation(async (p) => {
      if (down-- > 0) throw new Error("no network");
      return real(p);
    });
    await turn(fight, { kind: "hunker" });
    expect(keeper.status).toBe("kept");
    down = 99;
    await turn(fight, { kind: "end" });
    expect(keeper.status).toBe("stuck");
    await turn(fight, { kind: "hunker" });
    down = 0;
    await keeper.retry();
    expect(keeper.status).toBe("kept");
    expect((await load()).state).toEqual(JSON.parse(JSON.stringify(fight.state)));
    expect(said_).toEqual([
      "keeping",
      "kept",
      "keeping",
      "stuck",
      "keeping",
      "stuck",
      "keeping",
      "kept",
    ]);
    spy.mockRestore();
  });

  it("stops when the same fight has gone on somewhere else", async () => {
    const fight = await begin();
    const other = await load();
    await turn(other, { kind: "end" });
    await turn(fight, { kind: "end" });
    expect(fight.keeper.status).toBe("moved");
  });
});

describe("a fight left halfway on the board the game used to have", () => {
  it("blows over, leaves the player on their feet, and is in nobody's way", async () => {
    await begin();
    // What one of those looks like: no turn of the new kind on the player's row.
    const old = ground.fight!;
    const you = old.combatants.find((c) => c.is_player)!;
    delete (you.data as Record<string, unknown>)["skirmish"];
    db.vitals.hp_current = 0;
    db.vitals.wound_state = "mortal";
    db.vitals.mortal_save_failures = 2;
    const before = structuredClone(db.inventory);

    expect(await loadFight(CAMPAIGN_ID)).toEqual({ kind: "none" });
    expect(old.encounter.status).toBe("resolved");
    expect(db.vitals).toMatchObject({ hp_current: 1, mortal_save_failures: 0 });
    expect(db.vitals.wound_state).toBe("serious");
    expect(db.inventory).toEqual(before);
    expect(since("life_narration").at(-1)!.summary).toBe(BLEW_OVER);
    // Said once: opening it again finds no fight.
    const said_ = db.events.length;
    expect(await loadFight(CAMPAIGN_ID)).toEqual({ kind: "none" });
    expect(db.events).toHaveLength(said_);

    // Nothing is owed for it, and the next one starts like any other.
    await settleLifeFight(CAMPAIGN_ID);
    expect(since("life_fight_settled")).toHaveLength(0);
    const next = await begin();
    expect(next.live.id).not.toBe(old.encounter.id);
    expect((await loadFight(CAMPAIGN_ID)).kind).toBe("new");
  });
});

describe("a friend who was always good at something", () => {
  const known = (goodAt?: string) => {
    db.npcs = [
      {
        ...{ id: "gio", campaign_id: CAMPAIGN_ID, npc_id: "gio", name: "Gio Katz" },
        ...{ disposition: 2, status: "alive", data: goodAt ? { goodAt } : {} },
      } as unknown as Db["npcs"][number],
    ];
  };
  const role = ({ state }: Fight) =>
    Object.values(state.fighters).find((f) => f.name === "Gio Katz")!.role;
  it.each(["trigger", "bruiser", "sawbones", "wirehead"])(
    "steps in as a %s once there are guns out, and never over a punch",
    async (goodAt) => {
      known(goodAt);
      expect(role(await begin())).toBe(goodAt);
      db = freshDb({ location: "g6" });
      ground = { scene: null, fight: null };
      known(goodAt);
      const fists = [{ ...PLAIN, who: "the bouncer", kind: "fists" as const }];
      expect(role(await begin({ against: fists }))).not.toBe(goodAt);
    },
  );
});
