/** What the GM answers with, what the browser sends it and what comes back.
 *
 * The browser never sees a person's private profile or the prompt. It sends what
 * the campaign knows, and gets prose plus things the engine can act on. */
import { z } from "zod";
import type { GmNotes, GmStakes, TurnProvenance } from "@/engine/ledger";
import { HAULS, TURN_LENGTHS } from "@/engine/lifeGm";

/** The model's own reply. Every field is required: the schema is strict. */
export const turnSchema = z
  .object({
    after: z.string(),
    elsewhere: z.boolean(),
    scene: z.string(),
    roll: z
      .object({
        skill: z.string(),
        against: z.string(),
        dv: z.number().int(),
        win: z.string(),
        lose: z.string(),
        cash: z.enum(HAULS),
        bet: z.number().int(),
        item: z.string(),
      })
      .strict()
      .nullable(),
    buys: z.array(z.object({ item: z.string(), quantity: z.number().int() }).strict()),
    pays: z.array(z.object({ amount: z.number().int(), to: z.string() }).strict()),
    hands: z.array(
      z.object({ item: z.string(), way: z.enum(["got", "gave"]), who: z.string() }).strict(),
    ),
    time: z.enum(TURN_LENGTHS),
    where: z.string(),
    remember: z.array(z.object({ who: z.string(), fact: z.string() }).strict()),
    warmer: z.array(z.object({ who: z.string(), by: z.number().int() }).strict()),
  })
  .strict();
export type GmTurn = z.infer<typeof turnSchema>;

const line = z.string().max(400);
const lines = z.array(line).max(40);

/** One thing the player typed and everything that came of it. */
const exchange = z
  .object({
    at: line.optional(),
    player: z.string().max(4000),
    scene: z.string().max(6000),
    then: lines.optional(),
  })
  .strict();
export type Exchange = z.infer<typeof exchange>;

/** What the browser sends. The venue's own people and prices are added on the server. */
export const askSchema = z
  .object({
    location: z.string().max(40),
    you: z
      .object({
        name: line,
        role: line,
        readsAs: line.optional(),
        hurt: line.optional(),
        cash: z.number().int(),
        skills: z.record(z.string().max(60), z.number()),
        carrying: lines,
      })
      .strict(),
    time: line,
    visits: z.number().int(),
    where: line,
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
            feelsAboutThem: z.number(),
            hereTonight: z.literal(true).optional(),
          })
          .strict(),
      )
      .max(40),
    lyingHere: lines,
    feelings: z.record(line, z.number()),
    remembered: z.record(line, z.array(line).max(20)),
    tonight: z.array(exchange).max(20),
    player: z.string().max(4000),
    /** They have only just walked in, and how. */
    arrived: line.optional(),
    /** Already charged by the engine for what they typed. */
    paid: line.optional(),
    /** The first half of this turn, when the dice have since settled it. */
    sofar: z.string().max(6000).optional(),
    rolled: z
      .object({
        skill: line,
        worked: z.boolean(),
        win: z.string().max(1000).optional(),
        lose: z.string().max(1000).optional(),
        found: line.optional(),
        bet: line.optional(),
        got: line.optional(),
        kept: line.optional(),
        also: lines.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
export type GmAsk = z.infer<typeof askSchema>;

export type GmCheck = {
  skillId: string;
  stakes: GmStakes;
} & (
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
  /** Something ordinary Life has hands for. Nothing else here is set. */
  elsewhere: boolean;
  scene: string;
  after: string;
  check: GmCheck | null;
  /** Priced off the menu, or an amount the player named themselves. */
  costs: { what: string; amount: number }[];
  /** Money they tried to hand over without saying how much. */
  unsaid: boolean;
  hands: GmTurn["hands"];
  minutes: number;
  notes: GmNotes;
  provenance: TurnProvenance;
};
