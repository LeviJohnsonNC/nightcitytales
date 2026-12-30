/**
 * Pending skill checks — the bridge between "the GM proposed a check" and "the
 * player rolled it". Pure: it reads the ledger and the sheet and describes what
 * is at stake. Every number here comes from the engine and the rules JSON; this
 * file never invents a DV, a STAT, or a Skill Level.
 */
import { CRITICAL_INJURY_BONUS_DAMAGE } from "@/engine/combat";
import { readStandoffRolled } from "@/engine/ledger";
import {
  areaForCheck,
  checkOutlook,
  DIFFICULTY_VALUES,
  FACEDOWN_CHECK_ID,
  describeDV,
  getSkill,
  shapeForSkill,
  skillCheckLabel,
  skillLevelFor,
  isNumb,
  woundPenalty,
  type WoundStateCode,
  type OpposedCheckResult,
  type Opposition,
  type SkillCheckResult,
  type SocialShape,
} from "@/engine";
import type {
  CampaignEvent,
  CampaignInventoryItem,
  CampaignVitals,
  FullCharacter,
} from "@/lib/backend";
import { actorFor, effectiveStatsRecord, type CurrentStatsContext } from "./playModel";

/**
 * The live context a prompt is read through: worn armor, current Humanity, and
 * the district underfoot. The card prints what the roll will add, so it is
 * asked the same question the roll is — including where the character is
 * standing, without which a Local Expert prompt promised a Level the character
 * only has in another neighbourhood.
 */
/**
 * What a pending check is read against. `reputation` is only read by a
 * Facedown, whose "Skill" is the character's Reputation; it is derived from the
 * ledger by the caller (`reputationFromLedger`), and a caller that has not got
 * it reads a Facedown at 0 rather than inventing one.
 */
type LiveCheckContext = CurrentStatsContext & { reputation?: number };
const numbIn = (context?: LiveCheckContext) =>
  isNumb((context?.cyberware ?? []).map((c) => c.item_id));

/** The published DV bands, lowest first (src/data/rules/dv-table.json). */
export const DV_BANDS = [...DIFFICULTY_VALUES].sort((a, b) => a.dv - b.dv);

/** Snap an arbitrary proposed DV to the nearest published Difficulty Value. */
export function snapToPublishedDv(dv: number): number {
  let best = DV_BANDS[0]!;
  for (const band of DV_BANDS) {
    if (Math.abs(band.dv - dv) < Math.abs(best.dv - dv)) best = band;
  }
  return best.dv;
}

/** The band name for a DV, when it sits on the published table. */
export function dvBandName(dv: number): string | null {
  return describeDV(dv)?.name ?? null;
}

/**
 * The other side of an opposed check, as the table sees it before the dice: who
 * is resisting, with what, and what they add to their own d10.
 */
export type PendingOpposition = {
  npcKey: string;
  npcName: string;
  /** The printed skill they resist with. */
  skillId: string;
  skillName: string;
  /** Governing STAT key of THEIR skill, e.g. "emp". */
  stat: string;
  statValue: number;
  skillLevel: number;
  /** STAT + Skill, before their die. */
  base: number;
  /** True when these numbers came from the campaign's memory of this NPC. */
  remembered: boolean;
};

/** What an approach can reach, and what it costs to try. Never what is there. */
export type SocialReadOffer = {
  shape: SocialShape;
  label: string;
  blurb: string;
  /** True when using it makes them more guarded, landed or not. */
  costsTrust: boolean;
};

export type PendingCheck = {
  /** The ledger row that proposed this check. */
  eventId: string;
  skillId: string;
  skillName: string;
  /** Governing STAT key, e.g. "int". */
  stat: string;
  statValue: number;
  skillLevel: number;
  /** STAT + Skill, before the die. */
  base: number;
  /**
   * The wound penalty riding on this check: 0 unwounded, −2 Seriously Wounded,
   * −4 Mortally Wounded. Shown before the roll so the player can see why the
   * number got worse, and why patching up in downtime is worth the days.
   */
  woundPenalty: number;
  /** The Difficulty Value, or null when another character's roll is the target. */
  dv: number | null;
  bandName: string | null;
  /** The number the d10 must show or beat, before any crit. Null when opposed. */
  needed: number | null;
  /** Set when this check is resolved against a person rather than a DV. */
  opposition: PendingOpposition | null;
  /**
   * Who a DV check is aimed AT, when it is aimed at a person.
   *
   * An opposed check always names its target; a DV check named nobody, which
   * quietly cost the social model most of its reach — reading somebody could
   * only happen on an opposed roll, and the model picks freely between the two.
   * A Persuasion check against DV 13 on a named bartender is now the same kind
   * of exchange it obviously is.
   */
  target: { npcKey: string; npcName: string } | null;
  /**
   * What this Skill, used on this person, can get you — set only when the check
   * is against somebody and the Skill reads people at all.
   *
   * Shown BEFORE the die, because the point of giving the Social Skills
   * different shapes is that choosing between them is a decision, and a
   * decision the player cannot see is not one. It says what the approach
   * reaches and what having tried costs; it never says what is there to find.
   */
  reads: SocialReadOffer | null;
  /** What else is on their side for this one, by name: what they have on show, the name they
   * go by. It is rolled with, on any check, a Facedown included. */
  edges?: { label: string; value: number }[];
  /** It is being said down a phone, so nobody can see how they are dressed. */
  away?: true;
  intent: string;
  beatId: string | null;
};

/**
 * A rolled check, tagged by how it was resolved, carrying the Luck it was made
 * with. The points ride along on the roll rather than being deducted up front:
 * Luck is dedicated before the dice and paid for once they have been thrown, so
 * a card the player never rolls costs them nothing.
 */
export type CheckRoll = {
  luckSpent: number;
  /** What they got ready at home was some of it, and has now been used. */
  readied?: true;
  /** The first go at it, which failed and was not the one that counted (`look_again`). */
  first?: number;
} & ({ kind: "dv"; result: SkillCheckResult } | { kind: "opposed"; result: OpposedCheckResult });

/** The opposing side of a pending check, as the engine wants it. */
export function oppositionFor(pending: PendingCheck): Opposition | null {
  if (!pending.opposition) return null;
  return {
    name: pending.opposition.npcName,
    skillId: pending.opposition.skillId,
    skillLevel: pending.opposition.skillLevel,
    statValue: pending.opposition.statValue,
  };
}

type PromptOpposition = {
  npcKey?: unknown;
  npcName?: unknown;
  skillId?: unknown;
  skillLevel?: unknown;
  statValue?: unknown;
  remembered?: unknown;
};

type PromptData = {
  skillId?: unknown;
  dv?: unknown;
  intent?: unknown;
  away?: unknown;
  opposition?: PromptOpposition;
};

/** Read the opposing side off a prompt row. Null when it is a plain DV check. */
function describeOpposition(raw: PromptOpposition | undefined): PendingOpposition | null {
  if (!raw || typeof raw !== "object") return null;
  const skillId = typeof raw.skillId === "string" ? raw.skillId : null;
  const npcName = typeof raw.npcName === "string" ? raw.npcName : null;
  const statValue = typeof raw.statValue === "number" ? raw.statValue : null;
  const skillLevel = typeof raw.skillLevel === "number" ? raw.skillLevel : null;
  if (!skillId || !npcName || statValue === null || skillLevel === null) return null;

  // A Facedown's other side is their COOL and their Reputation, not a Skill.
  if (skillId === FACEDOWN_CHECK_ID) {
    return {
      npcKey: typeof raw.npcKey === "string" ? raw.npcKey : npcName,
      npcName,
      skillId,
      skillName: "Reputation",
      stat: "cool",
      statValue,
      skillLevel,
      base: statValue + skillLevel,
      remembered: raw.remembered === true,
    };
  }

  let skill;
  try {
    skill = getSkill(skillId);
  } catch {
    return null;
  }
  return {
    npcKey: typeof raw.npcKey === "string" ? raw.npcKey : npcName,
    npcName,
    skillId,
    skillName: skill.name,
    stat: skill.stat,
    statValue,
    skillLevel,
    base: statValue + skillLevel,
    remembered: raw.remembered === true,
  };
}

/**
 * The person a DV check is aimed at, or null. Both halves are required: a key
 * with no name cannot be shown to the player, and a name with no key cannot be
 * written back to a row.
 */
function describeTarget(data: PromptData): { npcKey: string; npcName: string } | null {
  const raw = data as { npcKey?: unknown; npcName?: unknown };
  const npcKey = typeof raw.npcKey === "string" ? raw.npcKey : null;
  const npcName = typeof raw.npcName === "string" ? raw.npcName : null;
  return npcKey && npcName ? { npcKey, npcName } : null;
}

/** The offer line for a Skill used on a person, or null when it reads nobody. */
function readOfferFor(skillId: string): SocialReadOffer | null {
  const shape = shapeForSkill(skillId);
  if (!shape || !shape.reaches.length) return null;
  return {
    shape: shape.shape,
    label: shape.label,
    blurb: shape.blurb,
    costsTrust: shape.suspicion > 0,
  };
}

/** Describe a proposed check against a saved character. Null if unreadable. */
export function describePendingCheck(
  event: Pick<CampaignEvent, "id" | "beat_id" | "data">,
  character: FullCharacter,
  woundState: WoundStateCode = "none",
  context?: LiveCheckContext,
): PendingCheck | null {
  const data = (event.data ?? {}) as PromptData;
  const skillId = typeof data.skillId === "string" ? data.skillId : null;
  if (!skillId) return null;

  // A check is settled EITHER by a DV or by another character's roll. An opposed
  // prompt carries no DV, and inventing one for it would be a difficulty nobody
  // set at the table.
  const opposition = describeOpposition(data.opposition);
  const target = describeTarget(data);
  const dvRaw = typeof data.dv === "number" ? data.dv : null;
  if (!opposition && dvRaw === null) return null;

  if (skillId === FACEDOWN_CHECK_ID) {
    return opposition
      ? describeFacedown(event, data, opposition, character, woundState, context)
      : null;
  }

  let skill;
  try {
    skill = getSkill(skillId);
  } catch {
    return null;
  }

  const stats = context
    ? effectiveStatsRecord(character, context)
    : (character.stats as Record<string, unknown> | null);
  const statValue =
    stats && typeof stats[skill.stat] === "number" ? (stats[skill.stat] as number) : null;
  if (statValue === null) return null;

  // Read through the same lookup the engine rolls with, so a place-scoped Skill
  // is worth its Level here and nothing where the character is not a local.
  const actor = actorFor(character, context);
  const area = areaForCheck(actor, skillId);
  const skillLevel = skillLevelFor(actor, skillId, area);
  const base = statValue + skillLevel;
  const penalty = woundPenalty(woundState, numbIn(context));
  const dv = opposition || dvRaw === null ? null : snapToPublishedDv(dvRaw);

  return {
    eventId: event.id,
    skillId,
    // Named for the ground it is about, so a Local Expert prompt says which
    // neighbourhood the Level on the card belongs to.
    skillName: skillCheckLabel(actor, skillId, area),
    stat: skill.stat,
    statValue,
    skillLevel,
    base,
    woundPenalty: penalty,
    dv,
    bandName: dv === null ? null : dvBandName(dv),
    // Being hurt raises the number on the die, not the DV: the difficulty was
    // set by the beat, the penalty is carried by the character.
    needed: dv === null ? null : checkOutlook(base + penalty, dv).needed,
    opposition,
    target,
    // Offered for either shape of check against a person: what the approach
    // reaches and what having tried costs.
    reads: opposition || target ? readOfferFor(skillId) : null,
    ...(data.away === true && { away: true as const }),
    intent: typeof data.intent === "string" ? data.intent : "",
    beatId: event.beat_id ?? null,
  };
}

/**
 * A Facedown, as the card shows it before the dice: the character's COOL and
 * Reputation against theirs. Reputation stands where a Skill would; there is no
 * Skill, so there is no social read to offer and no Role bonus to add.
 */
function describeFacedown(
  event: Pick<CampaignEvent, "id" | "beat_id">,
  data: PromptData,
  opposition: PendingOpposition,
  character: FullCharacter,
  woundState: WoundStateCode,
  context?: LiveCheckContext,
): PendingCheck | null {
  const stats = context
    ? effectiveStatsRecord(character, context)
    : (character.stats as Record<string, unknown> | null);
  const statValue = stats && typeof stats["cool"] === "number" ? (stats["cool"] as number) : null;
  if (statValue === null) return null;
  const skillLevel = Math.max(0, Math.trunc(context?.reputation ?? 0));
  return {
    eventId: event.id,
    skillId: FACEDOWN_CHECK_ID,
    skillName: "Facedown",
    stat: "cool",
    statValue,
    skillLevel,
    base: statValue + skillLevel,
    woundPenalty: woundPenalty(woundState, numbIn(context)),
    dv: null,
    bandName: null,
    needed: null,
    opposition,
    target: null,
    reads: null,
    intent: typeof data.intent === "string" ? data.intent : "",
    beatId: event.beat_id ?? null,
  };
}

/**
 * Every check still awaiting a die, oldest first.
 *
 * A turn may post more than one prompt, so a prompt is not simply "the last one
 * before a skill_check": each resolved roll names the prompt it answered
 * (data.prompt_event_id), and those prompts are struck off. Rows written before
 * that link existed carry no id, so an unlinked roll falls back to striking off
 * the oldest outstanding prompt for the same skill — which is what the old
 * one-at-a-time flow guaranteed anyway.
 */
export function pendingChecksFrom(
  events: CampaignEvent[],
  character: FullCharacter,
  woundState: WoundStateCode = "none",
  context?: LiveCheckContext,
): PendingCheck[] {
  const resolvedIds = new Set<string>();
  const unlinkedBySkill = new Map<string, number>();
  let unlinkedUnknownSkill = 0;

  for (const event of events) {
    if (event?.type !== "skill_check") continue;
    const data = (event.data ?? {}) as {
      prompt_event_id?: unknown;
      skill_id?: unknown;
      command?: unknown;
    };
    // Scene interactions resolve their own checks. They cannot settle a later GM prompt.
    if (data.command === "decoy" || data.command === "dispatch") continue;
    if (typeof data.prompt_event_id === "string") {
      resolvedIds.add(data.prompt_event_id);
    } else if (typeof data.skill_id === "string") {
      unlinkedBySkill.set(data.skill_id, (unlinkedBySkill.get(data.skill_id) ?? 0) + 1);
    } else {
      unlinkedUnknownSkill += 1;
    }
  }

  const pending: PendingCheck[] = [];
  for (const event of events) {
    if (event?.type !== "check_prompt") continue;
    // One of these is rolled on its own card, or not at all.
    if (readStandoffRolled(event.data)) continue;
    if (resolvedIds.has(event.id)) continue;
    const described = describePendingCheck(event, character, woundState, context);
    if (!described) continue;
    const bySkill = unlinkedBySkill.get(described.skillId) ?? 0;
    if (bySkill > 0) {
      unlinkedBySkill.set(described.skillId, bySkill - 1); // an older roll settled this one
      continue;
    }
    if (unlinkedUnknownSkill > 0) {
      unlinkedUnknownSkill -= 1; // a legacy roll that named no skill settles the oldest
      continue;
    }
    pending.push(described);
  }
  return pending;
}

/** The next check awaiting a roll, if any. Prompts are answered in the order posted. */
export function pendingCheckFrom(
  events: CampaignEvent[],
  character: FullCharacter,
  woundState: WoundStateCode = "none",
  context?: LiveCheckContext,
): PendingCheck | null {
  return pendingChecksFrom(events, character, woundState, context)[0] ?? null;
}

/** One line of the session's dice record. */
export type RollRecord = {
  id: string;
  skillName: string;
  total: number;
  /** The DV, or on an opposed check the total the player was up against. */
  dv: number | null;
  success: boolean | null;
  critical: "success" | "failure" | null;
  /** Who opposed it, when the target number was another character's roll. */
  opposedBy: string | null;
  /**
   * The arithmetic, and what it cost — the lines behind the headline.
   *
   * A roll reads `22 vs 15 · HIT` by default and opens to its working, because
   * length should be earned: the player wants to know whether it landed far
   * more often than they want to audit the addition, and both have to be
   * available without one burying the other.
   */
  detail: string[];
};

/** `16 damage · SP 7 → 6 · 9 HP lost`, from what the attack actually applied. */
function damageLines(data: Record<string, unknown>): string[] {
  const num = (key: string): number | null =>
    typeof data[key] === "number" ? (data[key] as number) : null;
  const lines: string[] = [];
  const damage = num("damage");
  const spBefore = num("sp_before");
  const spAfter = num("sp_after");
  const hpBefore = num("hp_before");
  const hpAfter = num("hp_after");
  if (damage !== null) {
    const parts = [`${damage} damage`];
    if (spBefore !== null && spAfter !== null && spBefore !== spAfter) {
      parts.push(`SP ${spBefore} → ${spAfter}`);
    }
    if (hpBefore !== null && hpAfter !== null) parts.push(`${hpBefore - hpAfter} HP lost`);
    lines.push(parts.join(" · "));
  }
  if (data["critical_injury"] === true)
    lines.push(`Critical Injury · ${CRITICAL_INJURY_BONUS_DAMAGE} bonus damage bypasses armor`);
  if (typeof data["target_wound_state"] === "string" && data["target_wound_state"] !== "none") {
    lines.push(`${data["target"]} is ${String(data["target_wound_state"]).replace("_", " ")}`);
  }
  return lines;
}

/**
 * One rolled check as the rail shows it. An opposed roll is logged with both
 * sides, so it is read back as the player's total against the total they were
 * actually up against — the opposing roll IS the number they had to beat.
 */
function recordFrom(event: CampaignEvent, name: string): RollRecord {
  const roll = event.roll as
    (Partial<SkillCheckResult> & Partial<OpposedCheckResult> & { formula?: unknown }) | null;
  const data = (event.data ?? {}) as Record<string, unknown>;
  // The engine already wrote the arithmetic out; the UI never recomputes it.
  const formula = typeof roll?.formula === "string" ? [roll.formula] : [];
  const detail = event.type === "attack" ? [...formula, ...damageLines(data)] : formula;

  if (roll?.actor && roll.opponent) {
    return {
      id: event.id,
      skillName: name,
      total: roll.actor.total,
      dv: roll.opponent.total,
      success: roll.success ?? null,
      critical: roll.actor.critical ?? null,
      opposedBy: roll.opponentSide?.name ?? null,
      detail: [
        ...(typeof roll.actor.formula === "string" ? [roll.actor.formula] : []),
        ...(typeof roll.opponent.formula === "string"
          ? [`opposed by ${roll.opponent.formula}`]
          : []),
      ],
    };
  }
  return {
    id: event.id,
    skillName: name,
    total: typeof roll?.total === "number" ? roll.total : 0,
    dv: typeof roll?.dv === "number" ? roll.dv : null,
    success: typeof roll?.success === "boolean" ? roll.success : null,
    critical: roll?.critical ?? null,
    opposedBy: null,
    detail,
  };
}

export function rollHistory(events: CampaignEvent[], limit = 10): RollRecord[] {
  const out: RollRecord[] = [];
  for (let i = events.length - 1; i >= 0 && out.length < limit; i -= 1) {
    const event = events[i];
    if (!event) continue;
    // Attacks belong here. They are the rolls the player cares most about
    // auditing and the only ones the rail did not show, which made the roll
    // log quietly untrue about the loudest part of the game.
    if (event.type !== "skill_check" && event.type !== "attack") continue;
    const data = (event.data ?? {}) as {
      skill_name?: unknown;
      skill_id?: unknown;
      weapon?: unknown;
      target?: unknown;
    };
    const name =
      event.type === "attack"
        ? [data.weapon, data.target].every((v) => typeof v === "string")
          ? `${data.weapon as string} → ${data.target as string}`
          : "Attack"
        : typeof data.skill_name === "string"
          ? data.skill_name
          : typeof data.skill_id === "string"
            ? data.skill_id
            : "Check";
    out.push(recordFrom(event, name));
  }
  return out;
}

/**
 * The `check_prompt` a proposed Facedown becomes, in either loop. Written once
 * here so the Job and Life turns post the same shape `describePendingCheck`
 * reads back: their COOL is the opposing STAT, their Reputation the opposing
 * "Skill", and the character's own Reputation is read at roll time from the
 * ledger, never from the model.
 */
export function facedownPrompt(action: {
  npcKey: string;
  npcName: string;
  opposingCool: number;
  opposingReputation: number;
  intent: string;
  /** True when the numbers are the person's own, read off their row. */
  remembered?: boolean;
}): { summary: string; data: Record<string, unknown> } {
  return {
    summary: `Facedown — ${action.npcName}`,
    data: {
      skillId: FACEDOWN_CHECK_ID,
      skillName: "Facedown",
      intent: action.intent,
      opposition: {
        npcKey: action.npcKey,
        npcName: action.npcName,
        skillId: FACEDOWN_CHECK_ID,
        skillLevel: action.opposingReputation,
        statValue: action.opposingCool,
        ...(action.remembered ? { remembered: true } : {}),
      },
    },
  };
}

/**
 * What a Facedown's result means, for the narrator: somebody backed down. Empty
 * for every other check. The engine has already decided who; this only says it
 * in the words the rule uses, so the narration cannot have both of them stand
 * firm.
 */
export function facedownOutcomeLine(
  pending: Pick<PendingCheck, "skillId" | "opposition">,
  success: boolean,
): string {
  if (pending.skillId !== FACEDOWN_CHECK_ID) return "";
  const them = pending.opposition?.npcName ?? "they";
  return success
    ? ` It was a Facedown: ${them} backs down.`
    : ` It was a Facedown: the character is the one who backs down.`;
}
