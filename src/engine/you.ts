/**
 * Who somebody said they were.
 *
 * Every answer from the interview, kept whole under one key of the general Lifepath
 * (`lifepath.general.you`), which is jsonb and needs no migration. The creator writes it,
 * and the campaign that starts from it reads it: what each answer is worth is in the data
 * it names, never in here. A character made before any of it has none, and reads as
 * somebody who was not asked. Pure.
 */
import { readNight, type NightSoFar } from "./badNight";
import type { CastPlan } from "./cast";

import { KIT_SLOTS, type KitPicks } from "./firstKit";
import { MANNERS, type MannerId } from "./firstLook";
import { originOf, wantOf } from "./origins";
import { OUTFITS } from "./outfits";
import { STAT_ORDER } from "./rulesData";
import { validateCompletePackageStats } from "./statGeneration";
import { readTenDice, type TenDice } from "./tenDice";
import type { StatBlock } from "./types";
import { friendOf, payersOffered, suppliersOffered, type Payer, type Supplier } from "./yourPeople";

/** The key in the general Lifepath that carries the new answers. */
export const YOU_KEY = "you";
/** Null is "not asked, or not answered yet", never "none". */
export type You = {
  way: string | null;
  outfit: string | null;
  manner: MannerId | null;
  from: string | null;
  want: string | null;
  /** How badly the enemy they picked wants them. Who that is goes in the cast plan. */
  danger: number;
  payer: string | null;
  supplier: string | null;
  numbers: Numbers | null;
  sayings: string[];
  night: NightSoFar | null;
  /** Whether they have been in the ripperdoc's chair. What came of it is in the loadout. */
  chair: boolean;
  /** What they moved in their kit. Null while it is still as it was packed for them. */
  kit: KitPicks | null;
  /** What the player made of a line about them, and the line they made it of. */
  lines: Record<string, Rewritten>;
};
/** Both ways of getting ten numbers, and which one they are using. */
export type Numbers = {
  by: "points" | "dice";
  /** Null while nobody has moved a point: then it is what the work asks for. */
  points: StatBlock | null;
  dice: TenDice | null;
};
/** `text` is null for a line that was struck out. */
export type Rewritten = { was: string; text: string | null };

const words = (raw: unknown): string | null => (typeof raw === "string" ? raw : null);
const fields = (raw: unknown): Record<string, unknown> =>
  raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

function readNumbers(raw: unknown): Numbers | null {
  const { by, points, dice } = fields(raw);
  if (by !== "points" && by !== "dice") return null;
  const block = fields(points) as StatBlock;
  const whole = STAT_ORDER.every((stat) => Number.isInteger(block[stat]));
  const { pointsRemaining, violations } = whole
    ? validateCompletePackageStats(block)
    : { pointsRemaining: -1, violations: [] };
  // Points still in hand are fine. Points nobody has are not.
  const legal = pointsRemaining >= 0 && violations.length <= (pointsRemaining > 0 ? 1 : 0);
  return { by, points: legal ? block : null, dice: readTenDice(dice) };
}

/** Only what names a slot. What it names in it is held to the list when the kit is packed. */
function readPicks(raw: unknown): KitPicks | null {
  const picks = fields(raw);
  const kept = KIT_SLOTS.filter(({ id }) => typeof picks[id] === "string");
  return kept.length ? Object.fromEntries(kept.map(({ id }) => [id, picks[id] as string])) : null;
}

export function readYou(general: Record<string, unknown>): You {
  const v = fields(general[YOU_KEY]);
  return {
    way: words(v["way"]),
    outfit: OUTFITS.find((o) => o.id === v["outfit"])?.id ?? null,
    manner: MANNERS.find((m) => m.id === v["manner"])?.id ?? null,
    from: originOf(words(v["from"]))?.id ?? null,
    want: wantOf(words(v["want"]))?.id ?? null,
    danger: Number.isInteger(v["danger"]) ? (v["danger"] as number) : 0,
    payer: words(v["payer"]),
    supplier: words(v["supplier"]),
    numbers: readNumbers(v["numbers"]),
    sayings: Array.isArray(v["sayings"]) ? v["sayings"].filter((s) => typeof s === "string") : [],
    night: readNight(v["night"]),
    chair: v["chair"] === true,
    kit: readPicks(v["kit"]),
    lines: fields(v["lines"]) as You["lines"],
  };
}

/** The four people behind the pins. */
export type YourPeople = {
  friend: string | null;
  enemy: { name: string; danger: number } | null;
  payer: Payer | null;
  supplier: Supplier | null;
};
/** Who is behind each pin. A fixer cannot also be the one they work for behind their own back. */
export function peopleOf(you: You, plan: CastPlan | null | undefined): YourPeople {
  const { friend, enemy, fixer = "" } = plan?.picks ?? {};
  const seed = plan?.seed ?? 0;
  return {
    friend: (friendOf(friend) && friend) || null,
    enemy: enemy && you.danger ? { name: enemy, danger: you.danger } : null,
    payer: payersOffered(seed, fixer).find((p) => p.id === you.payer) ?? null,
    supplier: suppliersOffered(seed).find((s) => s.id === you.supplier) ?? null,
  };
}
