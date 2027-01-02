/** What the GM answers with, what the browser sends it and what comes back.
 *
 * The browser never sees a person's private profile or the prompt. It sends what
 * the campaign knows, and gets prose plus things the engine can act on. */
import type { CloserStep } from "@/engine/closer";
import { z } from "zod";
import { METHODS } from "@/engine/stories/storyWays";
import type { GmNotes, GmStakes, TurnProvenance } from "@/engine/ledger";
import { CROWDS, FIGHT_AIMS, FIGHTER_KINDS } from "@/engine/lifeFight";
import {
  GROUNDS,
  OUTDOOR_LIGHTS,
  OUTDOOR_STATES,
  OUTDOOR_THINGS,
  OUTDOOR_WALLS,
  OUTDOOR_WEATHERS,
} from "@/engine/outdoors";
import {
  ROOM_COLORS,
  ROOM_KINDS,
  ROOM_LIGHTS,
  ROOM_STATES,
  ROOM_THINGS,
  ROOM_WALLS,
} from "@/engine/indoors";
import { MATTER_ENDS, MEMORY_KINDS, type PeopleSaid } from "@/engine/memories";
import { CLOTH_COLORS, HAIR_DYES, HAIR_IDS, LOOK_GENDERS, LOOK_IDS } from "@/engine/personLook";
import type { Observation } from "@/engine/clocks";
import { SERVICES } from "@/engine/lifeEarnings";
import { HAULS, TURN_LENGTHS } from "@/engine/lifeGm";
import { JOB_PARTS, JOB_THINGS, type JobPart, type JobThing } from "@/engine/jobMoves";
import { PACKET_BUDGET } from "@/features/narration/packetBudget";
import type { LifeProposedAction } from "../lifeResponse";

/** Things only the game's own hands can do, wherever they are standing. */
export const CHORES = [
  "reader",
  "sleep",
  "shop",
  "use",
  "reload",
  "patch_up",
  "repair_armor",
  "pay_bills",
] as const;
/** What a turn did about work: put tonight's job in front of them, or their answer to it. */
export const OFFERS = ["none", "made", "yes", "no", "pay", "patron", "risk"] as const;

/** Why a fight is allowed to start: they swung first, or they pushed on past a threat. */
export const FIGHT_REASONS = ["attacked", "defied"] as const;

const text = z.string();
const int = z.number().int();

/** Somebody the map has to draw, and what they were at. */
const seen = {
  who: text,
  as: z.enum(LOOK_IDS),
  gender: z.enum(["", ...LOOK_GENDERS]),
  color: z.enum(["", ...CLOTH_COLORS]),
  hair: z.enum(["", ...HAIR_IDS]),
  hair_color: z.enum(["", ...HAIR_DYES]),
  by: text,
};

/** The model's own reply. Every field is required: the schema is strict. */
export const turnSchema = z
  .object({
    after: text,
    scene: text,
    speaker: text,
    earn: z
      .object({
        payer: z.enum(["house", "crowd", "shift", "ask"]),
        skill: text,
        needs: z.enum(SERVICES),
        contact: text,
        fits: z.boolean(),
      })
      .strict()
      .nullable(),
    roll: z
      .object({
        skill: text,
        against: text,
        dv: int,
        win: text,
        lose: text,
        cash: z.enum(HAULS),
        bet: int,
        item: text,
        past: z.array(z.enum(JOB_PARTS)),
        learns: z.boolean(),
        step: text,
      })
      .strict()
      .nullable(),
    go: z
      .object({
        to: text,
        kind: text,
        heading: text,
        blocks: int,
        how: z.enum(["", "foot", "cab"]),
      })
      .strict()
      .nullable(),
    does: z.array(z.object({ what: z.enum(CHORES), with: text, much: int }).strict()),
    buys: z.array(z.object({ item: text, quantity: int }).strict()),
    pays: z.array(z.object({ amount: int, to: text }).strict()),
    hands: z.array(z.object({ item: text, way: z.enum(["got", "gave"]), who: text }).strict()),
    threat: z.object({ who: text, over: text }).strict().nullable(),
    fight: z
      .object({
        because: z.enum(FIGHT_REASONS),
        words: text,
        against: z.array(z.object({ ...seen, kind: z.enum(FIGHTER_KINDS) }).strict()),
        wants: z.enum(FIGHT_AIMS),
        others: z.array(z.object(seen).strict()),
        crowd: z.enum(CROWDS),
        ground: z
          .object({
            at: z.enum(GROUNDS),
            light: z.enum(OUTDOOR_LIGHTS),
            walls: z.enum(OUTDOOR_WALLS),
            state: z.enum(OUTDOOR_STATES),
            weather: z.enum(OUTDOOR_WEATHERS),
            things: z.array(z.enum(OUTDOOR_THINGS)),
          })
          .strict(),
      })
      .strict()
      .nullable(),
    call: text,
    offer: z.enum(OFFERS),
    job: z
      .object({
        past: z.array(z.enum(JOB_PARTS)),
        heard: z.boolean(),
        thing: z.enum(JOB_THINGS),
        fixed: z.boolean(),
        quits: z.boolean(),
      })
      .strict()
      .nullable(),
    story: z
      .object({ did: z.array(text), quits: z.boolean() })
      .strict()
      .nullable(),
    time: z.enum(TURN_LENGTHS),
    where: text,
    area: text,
    room: z
      .object({
        name: text,
        kind: z.enum(ROOM_KINDS),
        light: z.enum(ROOM_LIGHTS),
        walls: z.enum(ROOM_WALLS),
        color: z.enum(ROOM_COLORS),
        state: z.enum(ROOM_STATES),
        things: z.array(z.enum(ROOM_THINGS)),
      })
      .strict()
      .nullable(),
    met: z.array(text),
    remember: z.array(
      z.object({ who: text, what: z.enum(MEMORY_KINDS), fact: text, days: int }).strict(),
    ),
    settled: z.array(z.object({ id: text, how: z.enum(MATTER_ENDS) }).strict()),
    numbers: z.array(z.object({ who: text, is: text }).strict()),
    warmer: z.array(z.object({ who: text, by: int }).strict()),
    faces: z.array(
      z.object({ id: text, gender: z.enum(["", "male", "female"]), name: text }).strict(),
    ),
    noticed: z.array(z.object({ what: text, by: text }).strict()),
  })
  .strict();
export type GmTurn = z.infer<typeof turnSchema>;

/** Cut to size rather than refused: a long note must never cost the player a turn. */
const upTo = (max: number) => z.string().transform((s) => s.slice(0, max));
const key = z.string().max(120);
const line = upTo(500);
const lines = z.array(line).max(40);
const passage = upTo(6000);

/** One thing the player typed and everything that came of it. */
const exchange = z
  .object({
    at: line.optional(),
    player: passage,
    scene: passage,
    then: lines.optional(),
  })
  .strict();
export type Exchange = z.infer<typeof exchange>;

/** Somebody who is part of the place: a keeper, or a walk-on with a face of their own. */
const staff = z
  .object({ id: line, name: line.optional(), role: line, looks: line.optional() })
  .strict();

/** A room the GM made up on some earlier turn, and the place it is by. */
const madeUp = z
  .object({
    at: key,
    name: line,
    kind: z.enum(ROOM_KINDS),
    light: z.enum(ROOM_LIGHTS).optional(),
    walls: z.enum(ROOM_WALLS).optional(),
    color: z.enum(ROOM_COLORS).optional(),
    state: z.enum(ROOM_STATES).optional(),
    things: z.array(z.enum(ROOM_THINGS)).max(12),
  })
  .strict();

/** Work they have taken, as the engine has it. The guards and what they resist with are
 * for reading the answer: the GM is shown them as people (`gmPacket`). */
const onAJob = z
  .object({
    after: line,
    target: line.optional(),
    the: line,
    from: line,
    broker: line,
    brokerId: line,
    pays: line,
    by: line.optional(),
    told: lines.optional(),
    here: z.literal(true).optional(),
    keptIn: line.optional(),
    lastSeen: z.literal(true).optional(),
    inTheWay: z
      .array(
        z
          .object({
            id: z.enum(JOB_PARTS),
            what: line,
            dv: int,
            easyWay: line.optional(),
            outOfSight: z.literal(true).optional(),
          })
          .strict(),
      )
      .max(3)
      .optional(),
    guards: z
      .array(
        z
          .object({
            id: key,
            name: line,
            kind: z.enum(FIGHTER_KINDS),
            look: z.record(z.string(), z.unknown()),
            is: line,
            looks: line,
          })
          .strict(),
      )
      .max(4)
      .optional(),
    resist: z.object({ stat: int, level: int }).strict().optional(),
    mood: line.optional(),
    /** The one thing somebody who would know may simply tell them. */
    word: line.optional(),
    inHand: z.literal(true).optional(),
    meeting: z.object({ at: line, here: z.boolean() }).strict().optional(),
    worth: int.optional(),
    wrong: line.optional(),
    problem: key.optional(),
  })
  .strict();

const drawn = {
  id: key,
  name: line,
  kind: z.enum(FIGHTER_KINDS),
  look: z.record(z.string(), z.unknown()),
};
const storyRoom = z
  .object({
    name: line,
    kind: z.enum(ROOM_KINDS),
    light: z.enum(ROOM_LIGHTS).optional(),
    walls: z.enum(ROOM_WALLS).optional(),
    color: z.enum(ROOM_COLORS).optional(),
    state: z.enum(ROOM_STATES).optional(),
    things: z.array(z.enum(ROOM_THINGS)).max(12),
  })
  .strict();
const threat = z.object({ who: line, over: line }).strict();

/** Whoever wants them dead has come for them, or sent somebody, and it is now. Only `is` and
 * `who` are shown to the GM. */
const somebodyComes = z
  .object({
    n: int,
    is: passage,
    against: z.array(z.object(drawn).strict()).min(1).max(4),
    beside: z.array(z.object(drawn).strict()).max(1),
    wants: z.enum(FIGHT_AIMS),
  })
  .strict();

/** A story they are in the middle of, as far as it can be got at from where they are
 * (`storyForGm`). Its people are shown among everybody else, and who fights beside whom,
 * what each one resists with and how hard a thing is are for reading the answer. */
const inAStory = z
  .object({
    title: line,
    goal: line,
    waiting: line.optional(),
    broker: line,
    brokerId: line,
    pays: line,
    by: line,
    knows: z.array(line).max(40),
    here: z
      .array(z.object({ name: line, is: z.array(passage).max(6), room: line.optional() }).strict())
      .max(6),
    people: z
      .array(
        z
          .object({
            ...drawn,
            is: passage,
            voice: line,
            wants: line,
            shows: passage,
            where: z.enum(["here", "with", "phone"]),
            how: passage.optional(),
            looks: line,
            resist: z.object({ stat: int, level: int }).strict().optional(),
          })
          .strict(),
      )
      .max(20),
    /** Which of them came along because the player asked. */
    partner: key.optional(),
    extras: z.array(z.object(drawn).strict()).max(10),
    simply: z
      .array(
        z
          .object({
            id: key,
            what: line,
            gives: passage,
            who: key.optional(),
            costs: int.optional(),
            final: z.literal(true).optional(),
          })
          .strict(),
      )
      .max(20),
    rolls: z
      .array(
        z
          .object({
            id: key,
            what: line,
            dv: int.optional(),
            aim: line.optional(),
            risk: line.optional(),
            retry: z.literal(true).optional(),
            ways: z
              .array(
                z
                  .object({
                    via: z.enum(METHODS),
                    risk: line,
                    reason: line,
                    words: line,
                    skill: key,
                  })
                  .strict(),
              )
              .max(METHODS.length)
              .optional(),
            against: key.optional(),
            final: z.literal(true).optional(),
            who: key.optional(),
          })
          .strict(),
      )
      .max(20),
    blocked: lines.optional(),
    notAgainToday: lines,
    happens: z
      .object({ id: key, is: passage, threat: threat.optional(), fight: key.optional() })
      .strict()
      .optional(),
    goingOn: z.array(passage).max(6),
    fights: z
      .array(
        z
          .object({
            id: key,
            who: z.array(key).max(6),
            beside: z.array(key).max(3),
            /** Which of them does as the player says. */
            mate: key.optional(),
            wants: z.enum(FIGHT_AIMS),
            crowd: z.enum(CROWDS),
            room: storyRoom.optional(),
            ground: z.record(z.string(), z.unknown()).optional(),
            where: line.optional(),
          })
          .strict(),
      )
      .max(8),
    /** Everywhere the player knows to look for it, and what each may be called. The GM is not
     * told: it is for reading where they said they are going. */
    places: z.array(z.object({ at: key, names: z.array(line).max(3) }).strict()).max(30),
  })
  .strict();

const job = {
  title: line,
  broker: line,
  brokerId: line,
  pays: line,
  asks: passage,
};

/** What the browser sends. A place's written people and prices are added on the server. */
export const askSchema = z
  .object({
    location: key,
    network: upTo(1000).optional(),
    place: z
      .object({
        name: line,
        district: line,
        about: passage.optional(),
        streetsAre: line.optional(),
        ifTheStreetNotices: line.optional(),
        gangs: lines.optional(),
        visits: int,
        theirRegular: z.literal(true).optional(),
        theyGrewUpAroundHere: z.literal(true).optional(),
        theyKnow: lines.optional(),
        theyFound: lines.optional(),
        /** What the place has become since the dossier was written: raided, shut, glad of them. */
        changed: lines.optional(),
        /** What a fight smashed that nobody has replaced yet. */
        wrecked: line.optional(),
        /** What the alley or the street by it looked like, once there has been a fight there. */
        outside: lines.optional(),
        somethingToWorkOut: line.optional(),
      })
      .strict(),
    staff: z.array(staff).max(12),
    sellers: lines,
    around: z.object({ nearest: lines, districts: lines, alsoClose: lines }).strict(),
    you: z
      .object({
        name: line,
        role: line,
        readsAs: line.optional(),
        /** What they told their fixer about themselves, and how what they wear goes down here. */
        whoTheyAre: upTo(PACKET_BUDGET.whoTheyAre).optional(),
        wears: line.optional(),
        /** What they are after, how far along they are and what comes next. */
        wants: upTo(PACKET_BUDGET.want).optional(),
        reputation: line.optional(),
        home: upTo(PACKET_BUDGET.homeChars).optional(),
        hurt: line.optional(),
        seenTo: line.optional(),
        cash: int,
        skills: z.record(z.string().max(60), z.number()),
        carrying: lines,
        chrome: lines.optional(),
        ability: line.optional(),
        vehicle: line.optional(),
        finds: lines.optional(),
      })
      .strict(),
    time: line,
    /** Where in the place they were last standing, once they have been here a while. */
    where: line.optional(),
    /** Every room the GM has made up, and the name of the one they are in now. */
    madeUp: z.array(madeUp).max(20).optional(),
    inRoom: line.optional(),
    contacts: z
      .array(
        z
          .object({
            id: line,
            name: line,
            role: line.optional(),
            readsAs: line.optional(),
            standing: line.optional(),
            tie: line.optional(),
            known: lines.optional(),
            guarded: z.literal(true).optional(),
            feelsAboutThem: z.number(),
            /** What they went by here before the player knew them. */
            alsoId: line.optional(),
            hereTonight: z
              .enum([
                "coming over to them now",
                "already came over",
                "their guest, asked in to their home",
                "yes",
              ])
              .optional(),
            lately: line.optional(),
            /** What has become of them: a hospital bed, or that they are turning on the player. */
            now: line.optional(),
            /** How far the two of them have come, which only the game counts. */
            trust: z
              .object({
                is: line,
                been: lines,
                would: line.optional(),
                showIt: line.optional(),
              })
              .strict()
              .optional(),
          })
          .strict(),
      )
      .max(40),
    /** Who has died, here or among the people the player knew. */
    dead: z
      .array(z.object({ id: line, name: line, how: line }).strict())
      .max(20)
      .optional(),
    /** Who has already said what happens if the player goes on, and over what. */
    warned: z
      .array(z.object({ who: line, over: line }).strict())
      .max(8)
      .optional(),
    lyingHere: lines,
    feelings: z.record(key, z.number()),
    remembered: z.record(key, z.array(line).max(20)),
    /** Promises, plans and debts that nothing has come of yet, and when each is due. */
    between: z
      .array(
        z
          .object({
            ...{ id: key, who: line, what: line, when: line },
            /** Money the player owes them. Only paying all of it settles it. */
            owed: z.number().int().positive().optional(),
          })
          .strict(),
      )
      .max(20)
      .optional(),
    /** What the campaign has going on, all of it the engine's. */
    arriving: line.optional(),
    coming: somebodyComes.optional(),
    onTheirMind: lines.optional(),
    /** What is really going on with whoever is in trouble, on a turn that could bring it out. */
    behindIt: line.optional(),
    tonightIs: line.optional(),
    record: lines.optional(),
    atTheCounter: lines.optional(),
    counter: z
      .object({
        vendorId: key,
        keeper: line,
        description: line,
        cash: int,
        shelf: z
          .array(z.object({ name: line, eb: int, details: line.optional() }).strict())
          .max(12),
        recent: z.array(z.object({ player: line, scene: upTo(850) }).strict()).max(3),
        mug: line.optional(),
        exactReply: passage.optional(),
      })
      .strict()
      .optional(),
    onTheLine: line.optional(),
    work: z
      .object({ ...job, where: line, pitch: passage, theyKnow: lines.optional() })
      .strict()
      .optional(),
    /** The job they are on. */
    job: onAJob.optional(),
    /** The same, when it is one of the big ones. */
    story: inAStory.optional(),
    offered: z
      .object({
        ...job,
        answerBy: line.optional(),
        learned: lines.optional(),
        stillToPush: z.array(z.enum(["pay", "patron", "risk"])),
      })
      .strict()
      .optional(),
    /** They are looking for work, and the game has none for them tonight. */
    noWork: z.literal(true).optional(),
    local: z.array(line).max(3).optional(),
    tonight: z.array(exchange).max(20),
    player: z.string().max(4000),
    /** They have only just got here, and how. */
    arrived: line.optional(),
    /** Something the engine has already settled, for the GM to write. */
    happened: passage.optional(),
    /** Already charged by the engine for what they typed. */
    paid: line.optional(),
    /** The first half of this turn, when the dice have since settled it. */
    sofar: passage.optional(),
    rolled: z
      .object({
        skill: line,
        worked: z.boolean(),
        win: upTo(1000).optional(),
        lose: upTo(1000).optional(),
        found: line.optional(),
        bet: line.optional(),
        got: line.optional(),
        kept: line.optional(),
        also: lines.optional(),
        /** What this turn already charged them for, before the dice. */
        paid: lines.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
export type GmAsk = z.infer<typeof askSchema>;

export type GmCheck = { skillId: string; stakes: GmStakes } & (
  | { dv: number; opposition?: never }
  | {
      dv?: never;
      opposition: {
        npcKey: string;
        npcName: string;
        skillId: string;
        skillLevel: number;
        statValue: number;
      };
    }
);

/** What the browser gets back: prose, and things the engine can act on. */
export type GmAnswer = {
  scene: string;
  reader?: true;
  after: string;
  check: GmCheck | null;
  earn?: NonNullable<GmTurn["earn"]>;
  /** Priced off the menu, or an amount the player named themselves. */
  costs: { what: string; amount: number }[];
  /** Money they tried to hand over without saying how much. */
  unsaid: boolean;
  hands: GmTurn["hands"];
  /** A trip, a night's sleep, a shop's counter: what ordinary Life already does. */
  does: LifeProposedAction[];
  /** The id of whoever is on the line as the scene ends, or "". */
  call: string;
  offer: GmTurn["offer"];
  /** What this scene did to the job they are on, with no roll in it. */
  job: {
    past: JobPart[];
    heard: boolean;
    saw?: JobPart[];
    thing: JobThing;
    fixed: boolean;
    quits: "quit" | "gone" | null;
  } | null;
  /** The same for a story: steps taken, what has now happened to them, whom they came
   * across, and what it takes out of their pocket. */
  story: { did: string[]; seen?: string; met: string[]; quits: boolean; costs: number } | null;
  minutes: number;
  /** Contacts they really dealt with, by id. */
  met: string[];
  faces: GmTurn["faces"];
  noticed: { observation: Observation; factionId: string | null }[];
  notes: GmNotes;
  /** What it left in people's heads, and whoever gave them a number. */
  people: PeopleSaid & { numbers: { who: string; name: string; is: string }[] };
  provenance: TurnProvenance;
  /** Somebody who has just shown the player, for the first time, that they trust them. */
  showed?: { who: string; name: string; step: CloserStep };
};
