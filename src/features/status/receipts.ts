/**
 * What the last turn actually cost.
 *
 * PRODUCT.md asks the interface to "show, do not explain", and gives the form
 * outright: `Armor SP 11 -> 8`, `Kiro ^`, `-E$450 +3 days`. The values were
 * always there — a Life turn moves money, minutes, wounds, opinions and clocks
 * — and every one of them was written to a row and never shown as a change. A
 * number that silently moves teaches the player nothing.
 *
 * So this is a DIFF, not a new record. Two snapshots of state the turn already
 * produced, in; the cards the screen draws, out. Nothing here is stored, which
 * means nothing here can disagree with the rows it came from.
 *
 * Pure and React-free.
 */
import {
  DOWNTIME_MONTH_DAYS,
  isPlayersWord,
  type GoalProgress,
  type GoalStatus,
  type LifeClock,
  type MatterEnd,
  type MatterKind,
} from "@/engine";
import { formatMoney } from "./statusModel";

export type ReceiptTone = "good" | "bad" | "neutral";

export type Receipt = {
  key: string;
  /** The line the player reads. Short enough to take in at a glance. */
  text: string;
  tone: ReceiptTone;
  /** A clock's fill, so a moved clock draws its dial rather than a fraction. */
  meter?: { filled: number; segments: number };
};

/** Everything a receipt could be about, as it stood at one moment. */
export type TurnSnapshot = {
  day: number;
  minute: number;
  eurobucks: number;
  inventory?: Record<string, { name: string; quantity: number }>;
  hp: number;
  humanity: number;
  /** Disposition by npc key, with the name to print. */
  people: Record<string, { name: string; disposition: number; met?: boolean }>;
  /** Promises, plans and debts, open and finished, when the screen has them. */
  matters?: Record<string, { kind: MatterKind; name: string; how?: MatterEnd }>;
  clocks: Record<string, LifeClock>;
  /** Pinned goals and where each stands, when the screen has pins. */
  goals?: Record<string, { label: string; status: GoalStatus }>;
  /** Reputation Level and the tier of work it brings, when the screen knows them. */
  climb?: { reputation: number; tierIndex: number; tierName: string };
  /** What the Screamsheet is carrying, when the screen has it: a key, a headline, a tone. */
  sheet?: { key: string; headline: string; tone: ReceiptTone }[];
  /** What nobody can buy that is at home, by its place in the catalogue, and its name. */
  given?: Record<string, string>;
  /** What each rung of what they want says once it is reached. Nothing for one that is not. */
  want?: (string | null)[];
  /** What the player and their friends have been through, a sentence each. */
  been?: string[];
};

export function snapshotOf(input: {
  clock: { day: number; minute: number };
  vitals: { eurobucks: number; hp_current: number; humanity_current: number };
  inventory?: readonly { key: string; name: string; quantity: number }[];
  /** `met` for somebody the character met by chance, who was not always there. */
  npcs: { npc_id: string | null; name: string; disposition: number; met?: boolean }[];
  matters?: { id: string; kind: MatterKind; name: string; how?: MatterEnd }[];
  pressure: { clock: LifeClock }[];
  goals?: GoalProgress[];
  climb?: { reputation: number; tierIndex: number; tierName: string };
  sheet?: { key: string; headline: string; tone: ReceiptTone }[];
  given?: Record<string, string>;
  want?: { rungs: { done: boolean }[]; landed: string[] } | null;
  been?: string[];
}): TurnSnapshot {
  const people: TurnSnapshot["people"] = {};
  for (const npc of input.npcs) {
    const key = npc.npc_id ?? npc.name;
    people[key] = {
      name: npc.name,
      disposition: npc.disposition,
      ...(npc.met ? { met: true } : {}),
    };
  }
  const clocks: TurnSnapshot["clocks"] = {};
  for (const entry of input.pressure) clocks[entry.clock.key] = entry.clock;
  const inventory = input.inventory ? new Map<string, { name: string; quantity: number }>() : null;
  for (const item of input.inventory ?? []) {
    inventory?.set(item.key, {
      name: item.name,
      quantity: (inventory.get(item.key)?.quantity ?? 0) + item.quantity,
    });
  }
  return {
    day: input.clock.day,
    minute: input.clock.minute,
    eurobucks: input.vitals.eurobucks,
    ...(inventory ? { inventory: Object.fromEntries(inventory) } : {}),
    hp: input.vitals.hp_current,
    humanity: input.vitals.humanity_current,
    people,
    clocks,
    ...(input.matters
      ? {
          matters: Object.fromEntries(
            input.matters.map(({ id, kind, name, how }) => [
              id,
              { kind, name, ...(how ? { how } : {}) },
            ]),
          ),
        }
      : {}),
    ...(input.climb ? { climb: input.climb } : {}),
    ...(input.given ? { given: input.given } : {}),
    ...(input.been ? { been: input.been } : {}),
    ...(input.want
      ? { want: input.want.rungs.map((r, i) => (r.done ? input.want!.landed[i]! : null)) }
      : {}),
    ...(input.sheet
      ? { sheet: input.sheet.map((i) => ({ key: i.key, headline: i.headline, tone: i.tone })) }
      : {}),
    ...(input.goals
      ? {
          goals: Object.fromEntries(
            input.goals.map((g) => [g.key, { label: g.label, status: g.status }]),
          ),
        }
      : {}),
  };
}

function money(value: number): string {
  return formatMoney(Math.abs(value));
}

/**
 * Elapsed time in the largest unit that is honest.
 *
 * "+180 minutes" is arithmetic the player has to do; "+3 hours" is a fact. Days
 * win over hours because a day is the unit rent is charged in.
 */
export function elapsedLabel(days: number, minutes: number): string | null {
  const total = days * 24 * 60 + minutes;
  if (total <= 0) return null;
  if (total >= 24 * 60) {
    const wholeDays = Math.floor(total / (24 * 60));
    return `+${wholeDays} ${wholeDays === 1 ? "day" : "days"}`;
  }
  if (total >= 60) {
    const hours = Math.round(total / 60);
    return `+${hours} ${hours === 1 ? "hour" : "hours"}`;
  }
  return `+${total} min`;
}

function matterReceipt({
  kind,
  name,
  how,
}: {
  kind: MatterKind;
  name: string;
  how?: MatterEnd;
}): Pick<Receipt, "text" | "tone"> {
  if (!how)
    return {
      promise: { text: `You gave ${name} your word`, tone: "neutral" as const },
      plan: { text: `You have plans with ${name}`, tone: "neutral" as const },
      you_owe: { text: `You owe ${name}`, tone: "neutral" as const },
      owes_you: { text: `${name} owes you`, tone: "good" as const },
    }[kind];
  const yours = isPlayersWord(kind);
  if (how === "let_go")
    return yours
      ? { text: `${name} let you off`, tone: "good" }
      : { text: `You let ${name} off`, tone: "neutral" };
  if (how === "kept")
    return { text: yours ? `Kept your word to ${name}` : `${name} came through`, tone: "good" };
  return { text: yours ? `Let ${name} down` : `${name} let you down`, tone: "bad" };
}

/**
 * What changed between two moments, worst news first.
 *
 * Only differences appear. A turn where nothing moved produces no cards at all,
 * which is the honest answer and keeps the receipts meaning something: a strip
 * that is always lit is wallpaper.
 */
export function receiptsBetween(before: TurnSnapshot, after: TurnSnapshot): Receipt[] {
  const out: Receipt[] = [];

  const spent = before.eurobucks - after.eurobucks;
  if (spent !== 0) {
    out.push({
      key: "money",
      text: spent > 0 ? `−${money(spent)}` : `+${money(spent)}`,
      tone: spent > 0 ? "bad" : "good",
    });
  }

  if (before.inventory && after.inventory) {
    for (const key of new Set([
      ...Object.keys(before.inventory),
      ...Object.keys(after.inventory),
    ])) {
      const previous = before.inventory[key];
      const current = after.inventory[key];
      const change = (current?.quantity ?? 0) - (previous?.quantity ?? 0);
      if (change === 0) continue;
      out.push({
        key: `inventory:${key}`,
        text: `${change > 0 ? "+" : "−"}${Math.abs(change)} × ${current?.name ?? previous?.name}`,
        tone: change > 0 ? "good" : "neutral",
      });
    }
  }

  const hp = after.hp - before.hp;
  if (hp !== 0) {
    out.push({
      key: "hp",
      text: `HP ${before.hp} → ${after.hp}`,
      tone: hp < 0 ? "bad" : "good",
    });
  }

  const humanity = after.humanity - before.humanity;
  if (humanity !== 0) {
    out.push({
      key: "humanity",
      text: `Humanity ${before.humanity} → ${after.humanity}`,
      tone: humanity < 0 ? "bad" : "good",
    });
  }

  // Opinions, before the clock: who thinks what of you is the thing a player
  // most wants confirmed, and the thing the fiction states least clearly.
  for (const [key, now] of Object.entries(after.people)) {
    const was = before.people[key];
    if (!was || was.disposition === now.disposition) continue;
    const up = now.disposition > was.disposition;
    out.push({
      key: `person:${key}`,
      text: `${now.name} ${up ? "↑" : "↓"}`,
      tone: up ? "good" : "bad",
    });
  }

  for (const [key, now] of Object.entries(after.people)) {
    if (now.met && !before.people[key])
      out.push({ key: `met:${key}`, text: `${now.name} is in your contacts`, tone: "good" });
  }

  // What was said and what came of it. A promise the player did not notice making is a
  // trap, so making one is a card too.
  for (const [id, now] of Object.entries(before.matters ? (after.matters ?? {}) : {})) {
    const was = before.matters?.[id];
    if (was && was.how === now.how) continue;
    out.push({ key: `matter:${id}`, ...matterReceipt(now) });
  }

  // The best news there is: a step nearer the one thing they came for.
  if (before.want)
    (after.want ?? []).forEach((says, i) => {
      if (says && !before.want![i]) out.push({ key: `want:${i}`, text: says, tone: "good" });
    });

  if (before.been)
    for (const says of after.been ?? [])
      if (!before.been.includes(says)) out.push({ key: `been:${says}`, text: says, tone: "good" });

  // What the city printed about it. A headline the sheet did not carry a moment
  // ago is the world answering what the turn just did, and the one place that
  // answer is stated rather than found. Two at most: a turn that sets off three
  // headlines is a bad turn, and the sheet itself holds the rest.
  if (before.sheet && after.sheet) {
    const known = new Set(before.sheet.map((i) => i.key));
    for (const item of after.sheet.filter((i) => !known.has(i.key)).slice(0, 2)) {
      out.push({ key: `sheet:${item.key}`, text: `The Sheet · ${item.headline}`, tone: item.tone });
    }
  }

  for (const [key, now] of Object.entries(after.clocks)) {
    const was = before.clocks[key];
    if (now.hidden) continue; // a clock they cannot feel coming is not a receipt
    if (was && was.filled === now.filled) continue;
    out.push({
      key: `clock:${key}`,
      text: `${now.label} ${now.filled}/${now.segments}`,
      tone: !was || now.filled > was.filled ? "bad" : "good",
      meter: { filled: now.filled, segments: now.segments },
    });
  }

  // Being heard of, and the work that follows. Both only ever go up, and both
  // are worth a card the moment they do.
  if (before.climb && after.climb) {
    if (after.climb.reputation > before.climb.reputation) {
      out.push({ key: "reputation", text: `Reputation ${after.climb.reputation}`, tone: "good" });
    }
    if (after.climb.tierIndex > before.climb.tierIndex) {
      out.push({
        key: "tier",
        text: `Fixers offer you ${after.climb.tierName.toLowerCase()} now`,
        tone: "good",
      });
    }
  }

  // A pinned goal coming within reach, or arriving, is the moment the player
  // pinned it for. Only a change counts: pinning something already affordable
  // is not news, and neither is a goal that was already done.
  for (const [key, now] of Object.entries(after.goals ?? {})) {
    const was = before.goals?.[key];
    if (!was || was.status === now.status) continue;
    if (now.status === "done") {
      out.push({ key: `goal:${key}`, text: `Done: ${now.label}`, tone: "good" });
    } else if (now.status === "ready" && was.status !== "done") {
      out.push({ key: `goal:${key}`, text: `Within reach: ${now.label}`, tone: "good" });
    }
  }

  // Something for the shelf. It is in its box by the door until they go and look.
  for (const [key, name] of Object.entries(before.given ? (after.given ?? {}) : {}))
    if (!before.given![key])
      out.push({ key: `given:${key}`, text: `In a box at home: ${name}`, tone: "good" });

  // Time last, because it is the one thing that moves on almost every turn and
  // would otherwise be the card the eye lands on first.
  const elapsed = elapsedLabel(after.day - before.day, after.minute - before.minute);
  if (elapsed) out.push({ key: "time", text: elapsed, tone: "neutral" });

  // Crossing a rent boundary is the one time-change worth calling out on its
  // own: the money chip will have moved and the player should know why.
  const monthsBefore = Math.floor(before.day / DOWNTIME_MONTH_DAYS);
  const monthsAfter = Math.floor(after.day / DOWNTIME_MONTH_DAYS);
  if (monthsAfter > monthsBefore) {
    out.push({ key: "month", text: "A month turned over", tone: "bad" });
  }

  return out;
}

/** The character's Skill lines at one moment, by line key, with the name to print. */
export type SkillSnapshot = Record<string, { name: string; level: number }>;

/**
 * Levels bought between two moments: `Handgun 6 → 7`, the form PRODUCT.md
 * gives for exactly this.
 *
 * A diff of the sheet rather than a read of the `skill_raised` event, for the
 * same reason as the rest of this file: the sheet is what the player is looking
 * at, and a receipt that disagreed with it would be worse than none. A line that
 * appears from nowhere is a Skill bought from Level 0. Levels never fall in play,
 * so a drop is not news — it is a different character's sheet, and says nothing.
 */
export function skillReceipts(before: SkillSnapshot, after: SkillSnapshot): Receipt[] {
  const out: Receipt[] = [];
  for (const [key, now] of Object.entries(after)) {
    const was = before[key]?.level ?? 0;
    if (now.level <= was) continue;
    out.push({ key: `skill:${key}`, text: `${now.name} ${was} → ${now.level}`, tone: "good" });
  }
  return out;
}
