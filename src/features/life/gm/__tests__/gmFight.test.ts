/**
 * Out of a bar, into a fight and back, over an in-memory campaign.
 *
 * The model is scripted and the database is a stand-in that keeps the rules its SQL
 * keeps. Reading the reply, staging the room, rolling Initiative, saving the fight,
 * walking out of the door and paying for a loss are all the shipping code.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  awayFrom,
  battlefieldFor,
  composeLifeFight,
  HEAT_CLOCK_KEY,
  lifeFightExit,
  playerCombatant,
} from "@/engine";
import { readGmNotes } from "@/engine/ledger";
import type { Ground } from "../../__tests__/fightHarness";
import { CAMPAIGN_ID, freshDb, type Db } from "../../__tests__/lifeTurnHarness";
import type { CombatFrame } from "@/features/play/combatPlayback";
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
/** What only the old board does is asked of the old board; the rest is true of either. */
let board: "old" | "new" = "new";
vi.mock("@/features/skirmish/newFights", async (original) => {
  const { theNewWay } = await original<typeof import("@/features/skirmish/newFights")>();
  return {
    newFights: () => board === "new",
    theNewWay: (...on: Parameters<typeof theNewWay>) => (board === "new" ? theNewWay(...on) : {}),
  };
});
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
const { endPlayerTurn, loadCombat, openingTurns } = await import("@/features/play/combatOps");
const { subscribeCombatFrames } = await import("@/features/play/combatPlayback");
const { loadLiveEncounter, saveLiveEncounter } = await import("@/features/campaign/encounterState");
const { lifeExit } = await import("@/features/play/lifeExitCombat");
const { hasFreeExit } = await import("@/features/play/combatTurn");
const { lookFor } = await import("@/features/play/courtyard/placeLook");

const said = (over: Partial<GmTurn> = {}): GmTurn => ({
  speaker: "",
  area: "",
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
type Seen = Swing["others"][number];
type Loose<T extends Seen> = Pick<T, "who"> & Partial<T>;
type SwingOver = Partial<Omit<Swing, "ground" | "against" | "others">> & {
  ground?: Partial<Swing["ground"]>;
  against?: (Loose<Swing["against"][number]> & Pick<Swing["against"][number], "kind">)[];
  others?: (string | Loose<Seen>)[];
};
/** Somebody the GM said nothing more about than who they are. */
const PLAIN = { as: "street", gender: "", color: "", hair: "", hair_color: "", by: "" } as const;
const ANYWHERE: Swing["ground"] = {
  at: "here",
  light: "lamps",
  walls: "brick",
  state: "worn",
  weather: "dry",
  things: [],
};
const BOUNCERS: NonNullable<SwingOver["against"]> = [
  { who: "the bouncer", kind: "fists" },
  { who: "the second bouncer", kind: "pistol" },
];
const swing = ({
  against = BOUNCERS,
  others = ["gio", "the man at the rail"],
  ground,
  ...over
}: SwingOver = {}): Swing => ({
  because: "attacked",
  words: "punch the bouncer",
  wants: "beat",
  crowd: "few",
  ...over,
  against: against.map((p) => ({ ...PLAIN, ...p })),
  others: others.map((p) => ({ ...PLAIN, ...(typeof p === "string" ? { who: p } : p) })),
  ground: { ...ANYWHERE, ...ground },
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

/** The same dice every run. Left to chance, about one fight in six hundred here is over on
 * its opening turns, before a test has looked at it. */
let dice = 0;
const roll = () => {
  dice = (dice + 0x6d2b79f5) | 0;
  let t = Math.imul(dice ^ (dice >>> 15), 1 | dice);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
beforeEach(() => {
  board = "new";
  dice = 2045;
  vi.spyOn(Math, "random").mockImplementation(roll);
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
          past: [],
          learns: false,
          step: "",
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

  it("is drawn as the place it broke out in", async () => {
    for (const [place, name] of [
      ["g6", "Club Atlantis"],
      ["g2", "Air"],
      ["g3", "Bear’s"],
    ] as const) {
      db = freshDb({ location: place });
      ground = { scene: null, fight: null };
      turns = [said({ fight: swing({ others: [] }) })];
      await say("punch the bouncer");
      await startLifeFight(CAMPAIGN_ID);
      const live = (await loadCombat(CAMPAIGN_ID)).encounter!;
      expect(lookFor(battlefieldFor(live), live.origin)?.name).toBe(name);
    }
  });
});

describe("one that starts outside", () => {
  const alley: Partial<Swing["ground"]> = {
    at: "alley",
    light: "dark",
    walls: "brick",
    state: "filthy",
  };
  const start = async (over: Partial<Swing["ground"]>, where = "the alley out the back") => {
    turns = [said({ where, fight: swing({ others: [], ground: over }) })];
    await say("punch the bouncer");
    await startLifeFight(CAMPAIGN_ID);
    return ground.scene!.manifest.scene.layout.arena;
  };

  it("is fought in the alley, the way the alley was described", async () => {
    db.campaign.minute = 23 * 60;
    const arena = await start({ ...alley, weather: "rain", things: ["fire", "dumpster"] });
    expect(arena.label).toBe("The alley out the back");
    expect(arena.environment!.interior).toBeUndefined();
    expect(arena.environment!.outdoors).toEqual({
      ground: "alley",
      light: "dark",
      walls: "brick",
      state: "filthy",
      weather: "rain",
      hour: "night",
    });
    const art = arena.environment!.props.map((p) => p.art);
    expect(art).toEqual(expect.arrayContaining(["fire-drum", "dumpster"]));
  });

  it("has the thing they were at on the map, them beside it, and them dressed as written", async () => {
    turns = [
      said({
        where: "the alley, three blocks from Air",
        fight: swing({
          words: "swing at the woman",
          against: [
            {
              who: "the woman in the coveralls",
              kind: "fists",
              as: "worker",
              gender: "female",
              color: "orange",
              hair: "tied",
              hair_color: "green",
              by: "the open utility cabinet",
            },
          ],
          others: [],
          ground: { at: "alley", things: ["crates"] },
        }),
      }),
    ];
    await say("I swing at the woman");
    await startLifeFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter(CAMPAIGN_ID))!;
    const { arena } = live.layout!;
    expect(arena.label).toBe("The alley, three blocks from Air");
    const cabinet = arena.cover!.find((c) => c.id.startsWith("cabinet"))!;
    const her = Object.values(live.state.combatants).find((c) => c.side === "hostile")!;
    expect(awayFrom(live.data[her.id]!.position, cabinet.rect)).toBeLessThan(1.5);
    expect(live.data[her.id]!.look).toEqual({
      as: "worker",
      wear: "worker",
      gender: "female",
      color: "orange",
      hair: "tied",
      dye: "green",
    });
  });
  it("is out in the daylight in the middle of the day, on the street in front", async () => {
    db.campaign.minute = 13 * 60;
    const arena = await start({ at: "street", weather: "dry" }, "the pavement");
    expect(arena.environment!.outdoors).toMatchObject({ ground: "street", hour: "day" });
    expect(arena.label).toBe("Street outside Club Atlantis");
  });

  it("believes the scene over a slip, and never takes the back of the bar for one", async () => {
    expect((await start({ at: "here" })).environment!.outdoors?.ground).toBe("alley");
    for (const where of ["behind the bar", "by the street door", "the back room"]) {
      db = freshDb({ location: "g6" });
      ground = { scene: null, fight: null };
      expect((await start({ at: "here" }, where)).environment!.interior, where).toBeTruthy();
    }
  });

  it("is the same alley the next time, and the GM is told how it looked", async () => {
    const first = await start({ ...alley, things: ["fire", "drums"] });
    const piece = first.cover!.find((c) => c.id.startsWith("drums"))!;
    ground.fight!.encounter.cover = { [piece.id]: 999 };
    const down = { hp: -5, defeated: true, data: { exitReason: "dead" } };
    await end("friendlies_won", { "The bouncer": down, "The second bouncer": down });
    turns = [said()];
    await settleLifeFight(CAMPAIGN_ID);
    turns = [said()];
    await say("Look around");
    const place = packets.at(-1)!["place"] as { outside: string[]; wrecked: string };
    expect(place.outside).toEqual([
      "the alley, yard or loading dock beside or behind it: old brick, rubbish and stains everywhere, with a burning drum and oil drums",
    ]);
    expect(place.wrecked).toContain("out in the alley, smashed in the player’s fight");

    // Called something else, by somebody with their mind on the fight. It is still there.
    turns = [
      said({
        where: "the alley",
        fight: swing({
          against: [{ who: "a tall stranger", kind: "blade" }],
          words: "hit the stranger",
          others: [],
          ground: { at: "alley", light: "neon", walls: "metal", things: ["vending"] },
        }),
      }),
    ];
    await say("hit the stranger");
    await startLifeFight(CAMPAIGN_ID);
    const again = ground.scene!.manifest.scene.layout.arena;
    expect(again.environment!.outdoors).toMatchObject({
      walls: "brick",
      state: "filthy",
      light: "neon",
    });
    expect(again.environment!.structures).toEqual(first.environment!.structures);
    expect(again.environment!.props.map((p) => p.art)).toEqual(
      expect.arrayContaining(["fire-drum", "vending"]),
    );
    expect(again.cover!.map((c) => c.id)).not.toContain(piece.id);
  });

  it("leaves a loser where they fell, not outside a door they never went in by", async () => {
    turns = [
      said({
        where: "the alley",
        fight: swing({ against: [{ who: "the bouncer", kind: "fists" }], ground: alley! }),
      }),
    ];
    await say("punch the bouncer");
    await startLifeFight(CAMPAIGN_ID);
    await end("friendlies_won", {
      player: { hp: -3, defeated: false },
      "The bouncer": { hp: 30, defeated: true, data: { exitReason: "withdrawn" } },
    });
    turns = [said()];
    await settleLifeFight(CAMPAIGN_ID);
    expect(packets.at(-1)!["happened"]).toContain("came round where they fell");
  });
});

describe("one in a room the GM made up", () => {
  const flat: NonNullable<GmTurn["room"]> = {
    name: "Ines’s flat",
    kind: "flat",
    light: "dark",
    walls: "plaster",
    color: "green",
    state: "filthy",
    things: ["books", "arcade"],
  };
  const down = { hp: 5, defeated: true, data: { exitReason: "withdrawn" } };
  const arena = () => ground.scene!.manifest.scene.layout.arena;
  const fightIn = async (room: GmTurn["room"], where = "Ines’s flat, the living room") => {
    turns = [said({ where, room, fight: swing({ others: [] }) })];
    await say("punch the bouncer");
    await startLifeFight(CAMPAIGN_ID);
    return arena();
  };
  const win = async () => {
    await end("friendlies_won", { "The bouncer": down, "The second bouncer": down });
    turns = [said({ where: "Ines’s flat, the living room" })];
    await settleLifeFight(CAMPAIGN_ID);
  };

  it("is fought in that room, looking the way it was described", async () => {
    const drawn = await fightIn(flat);
    expect(drawn.label).toBe("Ines’s flat");
    expect(drawn.environment!.indoors).toEqual({
      kind: "flat",
      light: "dark",
      walls: "plaster",
      color: "green",
      state: "filthy",
    });
    const art = drawn.environment!.props.map((p) => p.art);
    expect(art).toEqual(expect.arrayContaining(["arcade"]));
    const club = { version: 1, source: { manifest: { scene: { locationKey: "g6" } } } };
    expect(lookFor(drawn, club as never)!.name).toBe("flat");
    // Inside with a roof on: nothing is put on outside by mistake.
    expect(drawn.environment!.outdoors).toBeUndefined();
  });

  it("is the same flat hours later, when all the GM says is its name", async () => {
    turns = [said({ where: "Ines’s flat, the living room", room: flat })];
    await say("Go up to Ines’s flat");
    turns = [said({ where: "the bar" })];
    await say("Go back down to the bar");
    // Its colours are gone from the conversation by now, and the GM guesses.
    const guess = { ...flat, walls: "brick", color: "red", state: "kept", things: [] } as const;
    const drawn = await fightIn({ ...guess, things: [] });
    expect(drawn.environment!.indoors).toMatchObject({ walls: "plaster", color: "green" });
    expect(drawn.environment!.props.map((p) => p.art)).toContain("arcade");
  });

  it("is still there weeks later, when every line about it is long gone", async () => {
    const kept = () => db.events.filter((e) => e.type === "room_made_up");
    turns = [said({ where: "Ines’s flat, the living room", room: flat })];
    await say("Go up to Ines’s flat");
    turns = [said({ where: "Ines’s flat, the living room", room: { ...flat, light: "white" } })];
    await say("Put the big light on");
    // One row for the flat, not one for every line said in it.
    expect(kept()).toHaveLength(1);
    turns = [said({ where: "Ines’s flat", room: { ...flat, things: ["sofa"] } })];
    await say("Help her carry the new sofa in");
    expect(kept()).toHaveLength(2);

    db.events = kept();
    db.campaign.day += 30;
    turns = [said()];
    await say("Look around");
    const { place } = packets.at(-1)! as { place: { madeUp: string[] } };
    expect(place.madeUp).toEqual([expect.stringMatching(/^Ines’s flat: .*green.*a sofa/)]);
    const drawn = await fightIn({ ...flat, walls: "brick", color: "red", things: [] });
    expect(drawn.environment!.indoors).toMatchObject({ walls: "plaster", color: "green" });
  });

  it("is still where they are afterwards, and what broke there broke there", async () => {
    const whole = (await fightIn(flat)).cover!;
    const piece = whole[0]!;
    ground.fight!.encounter.cover = { [piece.id]: 999 };
    await win();
    turns = [said({ where: "Ines’s flat, the living room" })];
    await say("Look around");
    const packet = packets.at(-1)! as { inside: { name: string }; place: { wrecked: string } };
    expect(packet.inside.name).toBe("Ines’s flat");
    expect(packet.place.wrecked).toContain("in Ines’s flat");

    expect((await fightIn(flat)).cover!.map((c) => c.id)).not.toContain(piece.id);
    await win();
    // The club downstairs never had a mark on it.
    const club = (await fightIn(null, "the dance floor")).cover!;
    expect(arena().environment!.indoors).toBeUndefined();
    db = freshDb({ location: "g6" });
    ground = { scene: null, fight: null };
    expect(club).toEqual((await fightIn(null, "the dance floor")).cover);
  });

  it("has a loser wake up somewhere else, out of that room", async () => {
    await fightIn(flat);
    await end("friendlies_lost", { player: { hp: 0, defeated: true } });
    turns = [said()];
    await settleLifeFight(CAMPAIGN_ID);
    turns = [said()];
    await say("Look around");
    expect(packets.at(-1)!).not.toHaveProperty("inside");
  });

  it("does not follow anybody out of the door", async () => {
    turns = [said({ where: "Ines’s flat, the living room", room: flat })];
    await say("Go up to Ines’s flat");
    turns = [said({ where: "the kitchen" })];
    await say("Make some coffee");
    expect(packets.at(-1)!["inside"]).toMatchObject({ name: "Ines’s flat" });
    const go = { to: "The Afterlife", kind: "", heading: "", blocks: 0, how: "" as const };
    turns = [said({ where: "the street", go }), said()];
    await say("Go to the Afterlife");
    turns = [said()];
    await say("Look around");
    const packet = packets.at(-1)! as { around: { madeUp: string[] } };
    expect(packet).not.toHaveProperty("inside");
    expect(packet.around.madeUp).toEqual(["Ines’s flat, by Club Atlantis"]);
  });
});

describe("everybody else", () => {
  const begin = async (over: SwingOver = {}) => {
    turns = [said({ fight: swing(over) })];
    await say("punch the bouncer");
    await startLifeFight(CAMPAIGN_ID);
    return (await loadCombat(CAMPAIGN_ID)).encounter!;
  };
  const feels = (disposition: number) => {
    db.npcs = [
      {
        id: "row-gio",
        campaign_id: CAMPAIGN_ID,
        npc_id: "gio",
        name: "Gio Katz",
        status: "alive",
        notes: null,
        disposition,
        data: {},
      } as unknown as Db["npcs"][number],
    ];
  };

  it("has a friend step in, armed like the other side is, and only a friend", async () => {
    feels(1);
    const gio = (live: Awaited<ReturnType<typeof begin>>) =>
      Object.values(live.state.combatants).find((c) => c.name === "Gio Katz")!;
    expect(gio(await begin()).side).toBe("neutral");
    for (const [kind, weapon] of [
      ["pistol", /pistol/i],
      ["fists", /^(?!.*pistol)/i],
    ] as const) {
      db = freshDb({ location: "g6" });
      ground = { scene: null, fight: null };
      feels(2);
      const live = await begin({ against: [{ who: "the bouncer", kind }] });
      expect(gio(live).side).toBe("friendly");
      expect(live.data[gio(live).id]!.weaponName).toMatch(weapon);
    }
    await end("friendlies_won", {
      "The bouncer": { hp: 0, defeated: true },
      "Gio Katz": { hp: 0, defeated: true },
    });
    turns = [said()];
    await settleLifeFight(CAMPAIGN_ID);
    const told = String(packets.at(-1)!["happened"]);
    expect(told).toContain("Gio Katz stepped in and fought on the player’s side.");
    expect(told).toContain("Down, badly hurt and alive: ");
    expect(told).not.toContain("had no part in it");
  });

  it("leaves the player down the moment they fall, unless it is to kill", async () => {
    board = "old";
    for (const wants of ["beat", "kill"] as const) {
      db = freshDb({ location: "g6" });
      ground = { scene: null, fight: null };
      await begin({ against: [{ who: "the bouncer", kind: "solo" }], crowd: "empty" });
      // As if the fight had just been staged, with nothing in the player's favour.
      const { fight } = ground;
      for (const c of fight!.combatants) {
        const data = c.data as Record<string, unknown>;
        if (c.is_player)
          Object.assign(c, { hp_current: 1, sp_body: 0, sp_head: 0, wound_state: "none" });
        else if (c.side === "hostile")
          Object.assign(data, {
            attackSkill: 60,
            dex: 60,
            combatGoal: wants === "kill" ? "kill" : "repel",
          });
      }
      Object.assign(fight!.encounter, { status: "active" });
      await openingTurns(CAMPAIGN_ID);
      const bundle = await loadCombat(CAMPAIGN_ID);
      if (playerCombatant(bundle.encounter!.state)!.hp > 0) await endPlayerTurn(bundle);
      expect(db.vitals.hp_current).toBeLessThanOrEqual(0);
      expect(fight!.encounter.status === "active").toBe(wants === "kill");
      expect(types().includes("death_save_prompt")).toBe(wants === "kill");
    }
  });

  it("gets out of the way in one go, and the ones who leave are gone", async () => {
    board = "old";
    let live = await begin({ crowd: "packed", others: ["the man at the rail"] });
    const crowd = () => Object.values(live.state.combatants).filter((c) => c.side === "neutral");
    /** One more round, with the player too tough for the dice to end it early. */
    const round = async () => {
      for (const c of Object.values(live.state.combatants)) if (c.isPlayer) c.hp = 900;
      await saveLiveEncounter(live);
      await openingTurns(CAMPAIGN_ID);
      const bundle = await loadCombat(CAMPAIGN_ID);
      if (bundle.encounter) await endPlayerTurn(bundle);
      const next = await loadLiveEncounter(CAMPAIGN_ID);
      if (next) live = next;
      return !!next;
    };
    const stood = crowd().map((c) => JSON.stringify(live.data[c.id]!.position));
    const frames: CombatFrame[] = [];
    subscribeCombatFrames(CAMPAIGN_ID, (more) => frames.push(...more));
    await round();
    expect(crowd().map((c) => JSON.stringify(live.data[c.id]!.position))).not.toEqual(stood);
    expect(frames.filter((f) => f.crowd).length).toBeGreaterThan(0);
    for (let i = 0; i < 5 && (await round()); i++);
    // Nobody in the crowd was given a moment of the player's time to themselves.
    const ids = new Set(crowd().map((c) => c.id));
    expect(frames.filter((f) => f.actorId && ids.has(f.actorId))).toEqual([]);
    const gone = crowd().filter((c) => c.defeated);
    expect(gone.length).toBeGreaterThan(0);
    for (const c of gone) expect(live.data[c.id]!.exitReason).toBe("withdrawn");
  });
});

describe("coming back", () => {
  const start = async (over: SwingOver = {}) => {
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
    expect(pending()).toMatchObject({ stage: "settle", encounterId: ground.fight!.encounter.id });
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
    expect(hasFreeExit(live)).toBe(false);
    const arena = live.layout!.arena;
    const door = arena.environment!.interior!.connections.find((c) => c.to === "outside")!;
    const { rect } = arena.environment!.zones.find((z) => z.id === door.zoneId)!;
    live.data[player.id]!.position = { x: Math.floor(rect.x) + 1, y: Math.floor(rect.y) + 1 };
    expect(lifeFightExit(arena, live.data[player.id]!.position!).reached).toBe(true);
    expect(lifeExit(live, true)!.refusal).toBeNull();
    // Out of steps in the doorway, it is still their choice to make.
    expect(hasFreeExit(live)).toBe(true);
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

describe("what it leaves behind", () => {
  type Ends = Parameters<typeof end>[1];
  const dead = { hp: -9, defeated: true, data: { exitReason: "dead" } };
  const down = { hp: 0, defeated: true };
  /** One whole fight, with this many shots fired in it, and the GM's minute after. */
  const brawl = async (over: SwingOver, ends: Ends, shots = 0) => {
    turns = [said({ fight: swing(over) })];
    await say("punch the bouncer");
    await startLifeFight(CAMPAIGN_ID);
    const backend = await import("@/lib/backend");
    for (let i = 0; i < shots; i++)
      await backend.appendCampaignEvent({
        campaign_id: CAMPAIGN_ID,
        type: "attack",
        summary: "A shot.",
        data: { attacker: "V", target: "The bouncer", hit: false },
      } as never);
    await end("friendlies_won", ends);
    turns = [said({ scene: "The music is still going." })];
    await settleLifeFight(CAMPAIGN_ID);
  };
  /** What the GM is shown the next time the player does anything. */
  const next = async (day = db.campaign.day) => {
    db.campaign.day = day;
    turns = [said({ scene: "Quiet." })];
    await say("Look around");
    return packets.at(-1) as Record<string, never> & {
      dead?: { id: string; name: string }[];
      people: { id: string }[];
      contacts: { id: string }[];
      place: { wrecked?: string; changed?: string[] };
      remembered?: Record<string, string[]>;
    };
  };
  const heat = () => db.clocks.find((c) => c.clock_key === HEAT_CLOCK_KEY)?.filled ?? 0;

  it("keeps a fist fight between the people who were there", async () => {
    await brawl(
      { against: [{ who: "the bouncer", kind: "fists" }], others: ["gio"] },
      { "The bouncer": down },
    );
    expect(db.clocks).toEqual([]);
    expect((await loadLife(CAMPAIGN_ID)).sheet).toEqual([]);
    expect(String(packets.at(-1)!["happened"])).not.toMatch(/called it in|on their way/);
    const { remembered, dead: gone } = await next();
    expect(remembered).toMatchObject({
      the_bouncer: [expect.stringContaining("put on the floor by the player")],
      gio: [expect.stringContaining("saw the player fight the bouncer")],
    });
    expect(gone).toBeUndefined();
    // Somebody with only a job for a name is not a person in the player's life.
    expect(db.situations.filter((s) => s.situation_key.startsWith("grudge_"))).toEqual([]);
  });

  it("has a killing heard, printed and never undone", async () => {
    await brawl({ others: ["gio"] }, { "The bouncer": dead, "Gio Katz": dead }, 4);
    expect(String(packets.at(-1)!["happened"])).toContain(
      "Somebody has called it in, and NCPD are on their way.",
    );
    expect(heat()).toBeGreaterThan(0);
    const life = await loadLife(CAMPAIGN_ID);
    expect(life.tally.bodies).toBe(2);
    expect(life.sheet.map((s) => [s.kind, s.kicker, s.placeKey])).toEqual([
      ["place", "RAID", "g6"],
      ["fight", "BODIES", "g6"],
    ]);
    const packet = await next();
    expect(packet.place.changed).toEqual(["The law has been through, and recently."]);
    expect(packet.dead?.map((d) => d.id)).toEqual(expect.arrayContaining(["the_bouncer", "gio"]));
    expect(packet.people.map((p) => p.id)).not.toContain("gio");
    // Nor can the GM bring him back to swing at them again.
    turns = [
      said({
        fight: swing({
          against: [
            { who: "the bouncer", kind: "fists" },
            { who: "a woman with a pool cue", kind: "blade" },
          ],
          others: ["gio"],
        }),
      }),
    ];
    await say("punch the bouncer");
    expect(pending()).toMatchObject({
      fight: { against: [{ name: "A woman with a pool cue" }], others: [] },
    });
    // The barman of one bar is not the barman of the next.
    db.campaign.location_key = "o3";
    expect((await next()).dead).toBeUndefined();
  });

  it("puts somebody else in a dead fixer’s chair, with the work", async () => {
    const before = await loadLife(CAMPAIGN_ID);
    const fixer = before.npcs.find((n) => (n.data as { role?: string }).role === "fixer")!;
    const id = fixer.npc_id!;
    await brawl({ against: [{ who: id, kind: "pistol" }] }, { [fixer.name]: dead }, 1);
    const life = await loadLife(CAMPAIGN_ID);
    expect(life.npcs.find((n) => n.npc_id === id)!.status).toBe("dead");
    const fixers = life.npcs.filter(
      (n) => (n.data as { role?: string }).role === "fixer" && n.status !== "dead",
    );
    expect(fixers).toHaveLength(1);
    expect(life.wire!.brokerKey).toBe(fixers[0]!.npc_id);
    const packet = await next(db.campaign.day + 1);
    expect(packet.contacts.map((c) => c.id)).toContain(fixers[0]!.npc_id);
    expect(packet.contacts.map((c) => c.id)).not.toContain(id);
    expect(packet.dead).toMatchObject([{ id, name: fixer.name }]);
    // The news is the engine's, and it waits a day.
    expect(life.situations.map((s) => s.key)).not.toContain("took_over_fixer");
    expect((await loadLife(CAMPAIGN_ID)).situations.map((s) => s.key)).toContain("took_over_fixer");
  });

  it("leaves one person with a name and a score to settle", async () => {
    await brawl(
      {
        against: [
          { who: "a drunk", kind: "fists" },
          { who: "Dex Marlow", kind: "blade" },
          { who: "Rook", kind: "fists" },
        ],
      },
      { "A drunk": down, "Dex Marlow": down, Rook: down },
    );
    const owed = db.situations.filter((s) => s.situation_key.startsWith("grudge_"));
    expect(owed).toMatchObject([{ title: "Dex Marlow is still out there" }]);
    expect(db.npcs.find((n) => n.npc_id === owed[0]!.npc_key)).toMatchObject({
      name: "Dex Marlow",
      disposition: -2,
    });
    // Whoever beat the player has nothing to settle.
    db = freshDb({ location: "g6" });
    ground = { scene: null, fight: null };
    await brawl(
      { against: [{ who: "Dex Marlow", kind: "fists" }] },
      { player: { hp: 0, defeated: false } },
    );
    expect(db.situations.filter((s) => s.situation_key.startsWith("grudge_"))).toEqual([]);
  });

  it("leaves what was smashed smashed, for a week", async () => {
    turns = [said({ fight: swing() })];
    await say("punch the bouncer");
    await startLifeFight(CAMPAIGN_ID);
    const arena = () => ground.scene!.manifest.scene.layout.arena;
    const whole = arena().cover!;
    const piece = whole[0]!;
    ground.fight!.encounter.cover = { [piece.id]: 999 };
    await end("friendlies_won", { "The bouncer": down, "The second bouncer": down });
    turns = [said()];
    await settleLifeFight(CAMPAIGN_ID);
    expect((await next()).place.wrecked).toContain("smashed in the player’s fight on day 3");

    turns = [said({ fight: swing() })];
    await say("punch the bouncer");
    await startLifeFight(CAMPAIGN_ID);
    expect(arena().cover!.map((c) => c.id)).not.toContain(piece.id);
    expect(arena().cover).toHaveLength(whole.length - 1);
    await end("friendlies_won", { "The bouncer": down, "The second bouncer": down });
    turns = [said()];
    await settleLifeFight(CAMPAIGN_ID);
    expect((await next(10)).place.wrecked).toBeUndefined();
  });
});
