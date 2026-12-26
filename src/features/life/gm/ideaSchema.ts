/** What is sent when the player types their own way out of a fight, and what comes back.
 *
 * Its own small ask, not a turn: nothing is told and no time passes. The model says what
 * kind of thing it is and what would come of it; the odds, and everything after, are the
 * engine's. */
import { z } from "zod";
import { SKILLS } from "@/engine/rulesData";
import { FIGHT_AIMS, FIGHTER_KINDS } from "@/engine/lifeFight";
import { FACEDOWN_CHECK_ID } from "@/engine/reputation";
import { IDEA_ENDS, IDEA_FITS, type StandoffIdea, type StandoffMove } from "@/engine/standoff";

export const MOST_WORDS = 400;
const line = (most: number) => z.string().max(most);

export const ideaAskSchema = z
  .object({
    /** What they typed. */
    player: line(MOST_WORDS),
    you: line(600),
    /** Things on them that could matter, by name. */
    carrying: z.array(line(120)).max(60),
    place: line(300),
    /** The last of what they read, up to the moment it stopped. */
    scene: line(4000),
    facing: z
      .array(z.object({ name: line(120), kind: z.enum(FIGHTER_KINDS), feels: z.number().int() }))
      .min(1)
      .max(12),
    others: z.array(line(120)).max(30),
    wants: z.enum(FIGHT_AIMS),
    tried: z.array(z.object({ what: line(MOST_WORDS), worked: z.boolean() })).max(8),
    /** Which of the usual ways out are still open. */
    open: z.array(line(20)).max(10),
  })
  .strict();
export type IdeaAsk = z.infer<typeof ideaAskSchema>;

export const IDEA_READS = [
  "try",
  "works",
  "attack",
  "leave",
  "run",
  "pay",
  "surrender",
  "nothing",
] as const;

const SKILL_IDS = [FACEDOWN_CHECK_ID, ...SKILLS.map((s) => s.id)] as [string, ...string[]];

/** The model's own reply. Every field is required: the schema is strict. */
export const ideaReplySchema = z
  .object({
    is: z.enum(IDEA_READS),
    skill: z.enum(SKILL_IDS),
    resisted: z.boolean(),
    fit: z.enum(IDEA_FITS),
    win: z.string(),
    lose: z.string(),
    end: z.enum(IDEA_ENDS),
    says: z.string(),
  })
  .strict();
export type IdeaReply = z.infer<typeof ideaReplySchema>;

/** What the screen does with it. */
export type IdeaRead =
  | { is: "roll"; idea: StandoffIdea }
  | { is: "works"; idea: Pick<StandoffIdea, "said" | "win" | "end"> }
  /** It was one of the usual ways out, in their own words. */
  | { is: "move"; move: Extract<StandoffMove, "strike" | "leave" | "run" | "pay" | "surrender"> }
  /** Nothing to go on, or something that cannot be done. It costs them nothing. */
  | { is: "said"; says: string };
