/**
 * A customer has a problem and one purse. The GM understands the proposed
 * service, the city supplies the customer and the engine prices the attempt.
 * These are local transactions. A fixer, a Job and its fee never enter here.
 */
import rules from "@/data/rules/life-gm.json";
import type { GameClock } from "./campaign";
import { advanceClock, formatDuration } from "./clock";
import { placeKeyOf } from "./geography";
import {
  LEDGER_EVENTS,
  readPlayerCheckData,
  readSkillCheckEventData,
  readCashFound,
  readGmStakes,
  readLifeIncome,
  type GmStakes,
  type LifeIncome,
} from "./ledger";
import { betCovered, rollHaul } from "./lifeGm";
import { PLACE_ACTION_TEMPLATES } from "./placeActions";
import { SILENCING_FLAGS, startingState, type PlaceState } from "./placeState";
import { nearestWithTag, placeProfile } from "./places";
import { resolveSkillId } from "./skillMatch";
import type { RNG } from "./types";

const { work } = rules;
export const LIFE_INCOME_LIMIT = rules.found.perDay;
export const SHIFT_SEARCH = PLACE_ACTION_TEMPLATES.find((a) => a.key === "look_for_a_shift")!;
type Entry = { type: string; data?: unknown };
export type IncomeDay = {
  day: number;
  earned: number;
  used: string[];
  pending?: LifeIncome;
};

/** Input is the whole relevant day, including pre-wage finds and winning bets.
 * The database excludes resolved prompts. A failed attempt still used a need. */
export function incomeOn(rows: readonly Entry[], day: number): IncomeDay {
  const today: IncomeDay = { day, earned: 0, used: [] };
  for (const row of rows) {
    if (row.type === "check_prompt") {
      const pending = readGmStakes(row.data)?.income;
      if (pending?.day === day) today.pending = pending;
    }
    if (row.type !== "life_action") continue;
    const paid = readCashFound(row.data);
    if (paid?.day === day) today.earned += paid.amount;
    const receipt = readLifeIncome(row.data);
    if (receipt?.day === day) today.used.push(receipt.key);
  }
  return today;
}

type SkillGroup = keyof typeof work.skills;
type Payer = "house" | "crowd";
export type LocalNeed = {
  source: Payer | "shift";
  key: string;
  at: string;
  name: string;
  walk: number;
  task: string;
  fee: number;
  minutes: number;
  skills: SkillGroup[];
};

export type WorkHere = {
  from: string;
  clock: GameClock;
  today: IncomeDay;
  places: Record<string, PlaceState>;
  barred: (key: string) => boolean;
  /** A side room does not inherit the street's crowd or the club's stage. */
  privateRoom?: boolean;
};

function open(input: WorkHere, at: string): boolean {
  const state = input.places[at] ?? startingState(at);
  return !input.barred(at) && !SILENCING_FLAGS.some((flag) => state.flags.includes(flag));
}

/** Never offer a partial wage. Jobs, sales and returns are outside this budget. */
export function unavailable(today: IncomeDay, need: Pick<LocalNeed, "key" | "fee">): string | null {
  if (today.pending) return "Finish the roll you have on the table first. Your pay is set aside.";
  if (today.used.includes(need.key))
    return need.key === "shift"
      ? "You’ve worked your shift for today. Come back tomorrow."
      : "That opening is gone for today. They’ve made other arrangements.";
  if (today.earned + need.fee > LIFE_INCOME_LIMIT)
    return "There’s too little money left in today’s local work to cover that fee. Try tomorrow.";
  return null;
}

/** A no-deposit fallback reachable on foot even with no gear or contacts. */
export function shiftNear(input: WorkHere, named?: string): LocalNeed | undefined {
  for (const place of nearestWithTag(input.from, "factory")) {
    if (named && named !== place.key) continue;
    const task = work.shifts[place.key as keyof typeof work.shifts];
    if (!task || !open(input, place.key)) continue;
    return {
      source: "shift",
      key: "shift",
      at: place.key,
      name: place.name,
      walk: place.minutes,
      task,
      skills: [],
      ...work.shift,
    };
  }
  return undefined;
}

function during(minute: number, hours: { from: number; until: number }) {
  return hours.from < hours.until
    ? minute >= hours.from && minute < hours.until
    : minute >= hours.from || minute < hours.until;
}

/** Needs are deliberately wider than the examples in the fiction. A player
 * can pitch a service no card or verb table ever mentioned. */
export function localNeeds(input: WorkHere): LocalNeed[] {
  const place = placeProfile(placeKeyOf(input.from) ?? "");
  if (!place || input.privateRoom || !open(input, place.key)) return [];
  const { key: at, name, tags } = place;
  const has = (...kinds: string[]) => kinds.some((kind) => tags.includes(kind));
  const evening = during(input.clock.minute, work.evening);
  const day = during(input.clock.minute, work.daytime);
  const music = has("club", "bar");
  const audience = music ? evening : day && has("market", "crowd", "stadium", "leisure");
  const needs: LocalNeed[] = [];
  function add(source: Payer, task: string, skills: SkillGroup[]) {
    const { fee, minutes } = work[source];
    needs.push({ at, name, key: source + ":" + at, walk: 0, source, task, skills, fee, minutes });
  }
  if (music && evening) {
    add(
      "house",
      has("club")
        ? "The PA cut out. The manager needs someone to keep the crowd here"
        : "The bar is losing its regulars to the place next door. The owner wants to keep them here",
      ["show", "craft", "people", "repair"],
    );
  } else if (has("clinic") && day) {
    add("house", "The clinic needs help getting through a backlog of walk-ins", [
      "care",
      "people",
      "trade",
      "repair",
    ]);
  } else if (
    has("factory") ||
    (day && has("shop", "market", "food", "restaurant", "hotel", "studio"))
  ) {
    add(
      "house",
      has("factory")
        ? "The foreman needs a stalled line moving before handover"
        : "The manager needs help getting orders out and bringing in customers",
      ["repair", "people", "craft", "trade", "show"],
    );
  }
  if (audience)
    add("crowd", "People waiting here will tip for a useful service or a good show", [
      "show",
      "craft",
      "people",
    ]);
  return needs;
}

export function terms(need: LocalNeed): string {
  const where = need.name + (need.walk ? " (" + formatDuration(need.walk) + " on foot)" : "");
  return (
    where +
    " — " +
    (need.source === "shift" ? "the shift lead needs someone to " : "") +
    need.task +
    ". " +
    need.fee +
    "eb for " +
    formatDuration(need.minutes) +
    (need.source === "shift" ? ". No gear or deposit." : " if you pull it off.")
  );
}

export const SERVICES = ["none", "tools", "camera", "instrument", "medical", "borrow"] as const;
export type WorkPitch = {
  payer: Payer | "shift" | "ask";
  skill: string;
  needs: (typeof SERVICES)[number];
  contact: string;
  /** The proposed customer is here and the player's idea serves them. */
  fits: boolean;
};

type Access = {
  kit: string[];
  friends: string[];
};

export function pricePitch(
  input: WorkHere,
  pitch: WorkPitch,
  access: Access,
): { need: LocalNeed; skill: string; dv: number } | { refused: string } {
  const need = localNeeds(input).find((n) => n.source === pitch.payer);
  if (!need || !pitch.fits) return { refused: "There’s no buyer for that here right now." };
  const refused = unavailable(input.today, need);
  if (refused) return { refused };
  const skill = resolveSkillId(pitch.skill, true);
  if (!skill || !need.skills.some((group) => work.skills[group].includes(skill)))
    return { refused: "They need a different approach. " + terms(need) };
  // A camera is required even if the model forgot it. Borrowing means a real
  // friend will put their name behind it, never an invented supplier.
  const gear =
    skill === "photography_film"
      ? "camera"
      : skill === "play_instrument"
        ? "instrument"
        : work.skills.repair.includes(skill)
          ? "tools"
          : work.skills.care.includes(skill)
            ? "medical"
            : pitch.needs;
  if (skill === "paint_draw_sculpt" && gear === "tools")
    return {
      refused:
        "You need something to draw with. Arrange supplies with someone here or try a digital sketch.",
    };
  if (pitch.needs === "borrow") {
    if (!pitch.contact || !access.friends.includes(pitch.contact))
      return { refused: "You’ll need someone you know who’s willing to lend the kit." };
  } else if (
    gear !== "none" &&
    gear !== "borrow" &&
    !work.kit[gear].some((item) => access.kit.includes(item))
  ) {
    const missing = {
      camera: "a video camera",
      tools: "a Techtool or Tech Bag",
      instrument: "an instrument",
      medical: "a Medtech Bag",
    };
    return { refused: "You need " + missing[gear] + " to do that. The offer’s still open." };
  }
  return { need, skill, dv: work[pitch.payer === "crowd" ? "crowd" : "house"].dv };
}

export function quoteFor(need: LocalNeed, clock: GameClock, requestId: string): LifeIncome {
  const { source, key, at, minutes, fee } = need;
  return { source, key, at, minutes, fee, ...clock, requestId };
}

/** One outcome per roll. A loss costs only a covered stake. The accepted
 * terms survive a reload and finishing after midnight. */
export function incomeForRoll(args: {
  stakes: GmStakes;
  today: IncomeDay;
  cash: number;
  clock: GameClock;
  promptId: string;
  at: string;
  won: boolean;
  rng: RNG;
}): { income: LifeIncome; change: number } {
  const { stakes, today, cash, clock, promptId, at, won, rng } = args;
  if (stakes.income) return { income: stakes.income, change: won ? stakes.income.fee : 0 };
  const source = stakes.bet ? "bet" : "find";
  const fee = stakes.bet
    ? betCovered(stakes.bet, cash, today.earned)
    : won
      ? rollHaul(stakes.cash, today.earned, rng)
      : 0;
  const income: LifeIncome = {
    source,
    key: promptId,
    at,
    ...clock,
    fee,
    requestId: promptId,
    minutes: stakes.incomeMinutes ?? 0,
  };
  return { income, change: won ? fee : -fee };
}

export function endsAt(income: LifeIncome): GameClock {
  return advanceClock(income, income.minutes);
}

/** A venue might pay for repairs and the crowd might tip a photographer.
 * Only a resolved performance for a local customer belongs on the gig wall.
 * A bad night counts as a show, even when it didn't pay. */
export function performances(rows: readonly (Entry & { id: string })[]) {
  const bookings = new Map<string, LifeIncome>();
  return rows.flatMap((row) => {
    if (row.type === LEDGER_EVENTS.checkPrompt) {
      const quote = readGmStakes(row.data)?.income;
      if (quote && (quote.source === "crowd" || quote.source === "house"))
        bookings.set(row.id, quote);
      return [];
    }
    if (row.type !== LEDGER_EVENTS.skillCheck) return [];
    const player = readPlayerCheckData(row.data);
    const roll = readSkillCheckEventData(row.data);
    if (!player || !roll || roll.success === null || !work.skills.show.includes(roll.skillId))
      return [];
    const quote = bookings.get(player.promptId);
    if (!quote) return [];
    bookings.delete(player.promptId);
    return [
      {
        id: row.id,
        at: quote.at,
        day: quote.day,
        skill: roll.skillId,
        source: quote.source,
        paid: roll.success ? quote.fee : 0,
      },
    ];
  });
}
