/**
 * Rolling a pending check: one function, for every way a check gets rolled.
 *
 * The Job screen and the Life screen each had their own copy of this, and they
 * had already drifted: the Job copy added what the character's Role brings to
 * the check (a Solo's Threat Detection on Perception, a Tech's Field Expertise)
 * and the Life copy did not, so the same Perception roll was worth more on a
 * job than on a Tuesday. A third caller — the engine rolling a small check by
 * itself — would have been a third copy. It is one now.
 *
 * Pure: the engine rolls, this only assembles what the engine is asked.
 */
import {
  DEFAULT_START,
  FACEDOWN_CHECK_ID,
  checkPercent,
  clampLuckSpend,
  facedown,
  kitBonuses,
  luckModifier,
  luckRemaining,
  opposedCheckForCharacter,
  opposedPercent,
  areaForCheck,
  getSkill,
  skillLevelFor,
  type StatKey,
  type RNG,
  resolvePosition,
  skillCheckForCharacter,
  dressedFor,
  getFashion,
  isNumb,
  outfitPieces,
  woundPenalty,
  type WoundStateCode,
} from "@/engine";
import { readyForCheck, type Ready } from "@/engine/homeRoom";
import { readyOnJob } from "@/features/campaign/homeReady";
import { youFrom } from "@/features/campaign/you";
import type { Campaign, CampaignInventoryItem, CampaignVitals, FullCharacter } from "@/lib/backend";
import { oppositionFor, type CheckRoll, type PendingCheck } from "./checkPrompt";
import { actorFor, statsRecord, type Fitted } from "./playModel";
import { roleCheckModifiers } from "./roleAbilityModel";

export type RollCheckInput = {
  campaign: Campaign;
  character: FullCharacter;
  vitals: CampaignVitals;
  inventory: CampaignInventoryItem[];
  cyberware: Fitted[];
  pending: PendingCheck;
  /** Luck the player dedicated. Clamped to what is actually left. */
  luckSpend?: number;
  /** What they got ready at home for the job they are on. Only for a roll the player makes. */
  ready?: Ready | null;
  /** They can have another go at a Stealth roll that fails, and have not yet on this job. */
  lookAgain?: boolean;
};

/** What is riding on a check besides STAT + Skill, assembled once. */
type CheckSetup = {
  luckSpent: number;
  /** Luck, wounds and what the check itself came with: a Facedown carries these too. */
  personal: { label: string; value: number }[];
  /** What the Role brings to this particular Skill; a Facedown has none. */
  role: { label: string; value: number }[];
  /** What the carried kit prints for this Skill (a Medscanner on First Aid); a Facedown has none. */
  kit: { label: string; value: number }[];
  /** Being dressed for the room they are talking in; a Facedown has none. */
  clothes: { label: string; value: number }[];
  /** What they got ready at home, on the first roll it is any help with; a Facedown has none. */
  ready: { label: string; value: number }[];
};

/**
 * Everything beyond STAT + Skill that rides on one check: the Luck dedicated,
 * the wound tax, what the Role brings to the Skill, and what the kit prints for it.
 *
 * Rolling and previewing both read it, so the chance the card shows is made of
 * the very modifiers the die is rolled with. They used to be assembled apart:
 * the card's outlook subtracted a wound penalty that is already negative — so a
 * wounded character was told they were better off than they were — and never
 * saw a Role bonus at all. A preview that is built beside the roll can only
 * agree with it by luck.
 */
function checkSetup(input: RollCheckInput): CheckSetup {
  const { campaign, character, vitals, pending } = input;
  // Clamp against the live pool, not against what the card offered: the
  // stepper cannot talk the engine into spending points that are not there.
  const luckSpent = clampLuckSpend(
    input.luckSpend ?? 0,
    luckRemaining(vitals.luck_current, statsRecord(character)),
  );
  const spend = luckModifier(luckSpent);
  // Being hurt follows you out of the fight: the same −2/−4 the engine already
  // applies to attacks rides on every other Check too.
  const wounds = woundPenalty(
    vitals.wound_state as WoundStateCode,
    isNumb(input.cyberware.map((c) => c.item_id)),
  );
  return {
    luckSpent,
    personal: [
      ...(spend ? [spend] : []),
      ...(wounds !== 0 ? [{ label: "Wounds", value: wounds }] : []),
      ...(pending.edges ?? []),
    ],
    role: roleCheckModifiers({ campaign, character, skillId: pending.skillId }),
    kit: kitBonuses(
      [...input.inventory.filter((row) => row.quantity > 0), ...input.cyberware].map(
        (row) => row.item_id,
      ),
      pending.skillId,
    ),
    clothes: clothesFor(input),
    ready: [readyForCheck(readyOnJob(input.ready, input), pending.skillId) ?? []].flat(),
  };
}

/** Somebody dressed for the room is listened to in it, unless it is all over the phone, or a
 * piece of what they have on is already on their side by name. */
function clothesFor({ campaign, character, pending }: RollCheckInput) {
  const { outfit } = youFrom(character);
  if (!outfit || pending.away) return [];
  const pieces = outfitPieces(outfit).map((id) => getFashion(id).name);
  if (pending.edges?.some((e) => pieces.includes(e.label))) return [];
  return dressedFor(outfit, campaign.location_key ?? DEFAULT_START, pending.skillId);
}

/** What Look Again looks at. */
const LOOK_AGAIN_SKILL = "stealth";

/** What a check looks like before the die: the real total it rolls from, and the chance. */
export type CheckPreview = {
  /** STAT + Skill + every modifier — what `result.modifier` will be once rolled. */
  base: number;
  /** The target the total is held against: a DV, or their base (before their die). */
  against: number;
  /** Chance of success, a whole percentage. */
  percent: number;
  /** Luck, wounds and Role bonuses, labelled, so the chip can say what moved it. */
  modifiers: { label: string; value: number }[];
  /** The ones the player brought it by being who they are: said out loud, before the die. */
  helps: { label: string; value: number }[];
  /** It is rolled again if it fails, and the chance is the chance of either. */
  again?: true;
};

/**
 * The chance a pending check succeeds with `luckSpend` dedicated. A Facedown,
 * an Opposed Check and a DV check each read the numbers their roll reads.
 * Null when the card carries no target to hold the total against.
 */
export function previewPendingCheck(input: RollCheckInput): CheckPreview | null {
  const { pending } = input;
  const setup = checkSetup(input);
  const isFacedown = pending.skillId === FACEDOWN_CHECK_ID && pending.opposition;
  const modifiers = isFacedown
    ? setup.personal
    : [...setup.personal, ...setup.role, ...setup.kit, ...setup.clothes, ...setup.ready];
  const helps = [...(pending.edges ?? []), ...(isFacedown ? [] : setup.clothes)];
  // STAT + Skill is read from the actor the roll will use, by the lookups the
  // roll uses, rather than from the number the card was drawn with: a card can
  // be a few turns old, and the roll is made from what is true now.
  const actor = rollingActor(input);
  const stat = isFacedown ? undefined : actor.stats[getSkill(pending.skillId).stat as StatKey];
  const carried =
    isFacedown || typeof stat !== "number"
      ? pending.base
      : stat + skillLevelFor(actor, pending.skillId, areaForCheck(actor, pending.skillId));
  const base = carried + modifiers.reduce((sum, m) => sum + m.value, 0);

  if (pending.opposition) {
    const theirs = pending.opposition.statValue + pending.opposition.skillLevel;
    return twice(input, {
      ...{ base, against: theirs, percent: opposedPercent(base, theirs), modifiers, helps },
    });
  }
  if (pending.dv === null) return null;
  const percent = checkPercent(base, pending.dv);
  return twice(input, { base, against: pending.dv, percent, modifiers, helps });
}

/** The chance of either of two, for a roll that would be made again. */
function twice(input: RollCheckInput, seen: CheckPreview): CheckPreview {
  if (!goesAgain(input)) return seen;
  const miss = 1 - seen.percent / 100;
  return { ...seen, percent: Math.round(100 * (1 - miss * miss)), again: true };
}

/** The character as the roll reads them: live stats, and the ground they stand on. */
function rollingActor(input: RollCheckInput) {
  const { campaign, character, vitals, inventory, cyberware } = input;
  return actorFor(character, {
    vitals,
    inventory,
    cyberware,
    // A Local Expert check is about the neighbourhood the character is
    // standing in, and is worth nothing in one they are not a local in.
    districtKey: resolvePosition(campaign.location_key ?? DEFAULT_START)?.districtKey ?? null,
  });
}

/** Whether a roll that fails would be rolled again. */
const goesAgain = ({ lookAgain, pending }: RollCheckInput) =>
  !!lookAgain && pending.skillId === LOOK_AGAIN_SKILL;

export function rollPendingCheck(input: RollCheckInput, rng?: RNG): CheckRoll {
  const roll = rollOnce(input, rng);
  if (roll.result.success || !goesAgain(input)) return roll;
  const first = roll.kind === "opposed" ? roll.result.actor.total : roll.result.total;
  return { ...rollOnce(input, rng), first };
}

function rollOnce(input: RollCheckInput, rng?: RNG): CheckRoll {
  const { character, pending } = input;
  const actor = rollingActor(input);
  const { luckSpent, personal, role, kit, clothes, ready } = checkSetup(input);
  // What the Role and the kit bring to this particular check ride after Luck and wounds.
  const situational = [...personal, ...role, ...kit, ...clothes, ...ready];
  const readied = ready.length ? { readied: true as const } : {};
  const modifiers = situational.length > 0 ? { modifiers: situational } : {};

  // A Facedown is COOL + Reputation on both sides. Luck and wounds ride on it as
  // on any Action; what a Role brings to a Skill does not, because there is none.
  if (pending.skillId === FACEDOWN_CHECK_ID && pending.opposition) {
    return {
      kind: "opposed",
      luckSpent,
      result: facedown(
        {
          actorName: character.character.name,
          actorCool: pending.statValue,
          actorReputation: pending.skillLevel,
          ...(personal.length > 0 ? { actorModifiers: personal } : {}),
          opponentName: pending.opposition.npcName,
          opponentCool: pending.opposition.statValue,
          opponentReputation: pending.opposition.skillLevel,
        },
        rng,
      ),
    };
  }

  const opposition = oppositionFor(pending);
  if (opposition) {
    return {
      kind: "opposed",
      luckSpent,
      ...readied,
      result: opposedCheckForCharacter(actor, pending.skillId, opposition, rng, {
        actorName: character.character.name,
        ...modifiers,
      }),
    };
  }
  if (pending.dv === null) throw new Error("That check has neither a DV nor an opponent.");
  return {
    kind: "dv",
    luckSpent,
    ...readied,
    result: skillCheckForCharacter(actor, pending.skillId, pending.dv, rng, modifiers),
  };
}
