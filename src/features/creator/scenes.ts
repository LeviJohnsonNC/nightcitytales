/**
 * The scenes a new character is made in, and what the one lit button says in each.
 *
 * Four acts, fifteen scenes (docs/character-creation-plan.md), and between the third act and
 * the fourth the fixer reads it all back. What a scene still needs is decided here and
 * nowhere else, so the button, the road and the dice agree.
 */
import {
  nightLeft,
  NOT_THROWN,
  PINS,
  SAYINGS_PICKED,
  STAT_ORDER,
  toThrow,
  validateCompletePackageStats,
  validateSkillEntries,
  type Pin,
} from "@/engine";
import { fixerShortName } from "@/features/chargen/interview";
import type { ChargenState } from "@/features/chargen/store";
import { youOf } from "./answers";
import { originNow, peopleNow, saidNow, wantNow } from "./past";
import { CARDS } from "./readback";
import { ROLE_NAME } from "./roleCards";
import { canWalk, chromeNow, paidFor, shelfThingNow, weigh } from "./street";

export const ACTS = ["The meet", "Your past", "What you're made of", "The street"] as const;

export const SCENES = [
  { id: "meet", act: 0, name: "The meet" },
  { id: "who", act: 0, name: "Who's asking" },
  { id: "role", act: 0, name: "What you do" },
  { id: "way", act: 0, name: "How you do it" },
  { id: "look", act: 0, name: "How you look" },
  { id: "from", act: 1, name: "Where you're from" },
  { id: "people", act: 1, name: "Your people" },
  { id: "want", act: 1, name: "What you want" },
  { id: "numbers", act: 2, name: "Your numbers" },
  { id: "skills", act: 2, name: "What you're good at" },
  { id: "night", act: 2, name: "The bad night" },
  { id: "chrome", act: 3, name: "The chair" },
  { id: "carry", act: 3, name: "What you carry" },
  { id: "home", act: 3, name: "Where you sleep" },
  { id: "file", act: 3, name: "The file" },
] as const;
/** Every scene there is something to answer in. The last is only the way out. */
export const ANSWERED = SCENES.map((s) => s.id).filter((id) => id !== "file");
export type SceneId = (typeof SCENES)[number]["id"];

/** Every page, in order. `end` is the end of the interview, where it is all read back. */
export type PageId = SceneId | "end";
export const PAGES: readonly PageId[] = SCENES.flatMap(({ id }) =>
  id === "chrome" ? (["end", id] as const) : [id],
);
export const isPage = (id: unknown): id is PageId => PAGES.some((p) => p === id);

/** What the page is showing that is not saved on the character yet. */
export type Showing = {
  /** The Role in the middle of the carousel. */
  role: string;
  /** Whether the picture on the file is of who is standing there now. */
  photographed: boolean;
  /** Whether it was taken the morning after the bad night, or since. */
  morning: boolean;
  /** Whether it is the one for the file: them as they walk out, chrome and all. */
  filed: boolean;
  /** Whether that picture is still being painted. */
  developing: boolean;
  /** Whose pin is open on the board, or null for the board itself. */
  pin: Pin | null;
  /** Something has just happened in the bad night, and they are still reading it. */
  came: boolean;
  /** They have been told what the bad night is, and are in it. */
  back: boolean;
  /** How far the reading back has got. One past the last card is everything at once. */
  card: number;
  /** Whether there is a city to walk into from here: somebody signed in, on the real page. */
  account: boolean;
};
/** A page nobody is on: only what is saved counts. */
export const NOTHING: Showing = {
  role: "",
  photographed: false,
  morning: false,
  filed: false,
  developing: false,
  pin: null,
  came: false,
  back: false,
  card: 0,
  account: false,
};
export type Ask = { ready: boolean; label: string };
const ready = (label: string): Ask => ({ ready: true, label });
const missing = (label: string): Ask => ({ ready: false, label });

/** What each pin on the board is for, and who to look for behind it. */
export const PIN_SAYS: Record<Pin, { name: string; ask: string; pick: string }> = {
  friend: { name: "Has your back", ask: "Who has your back?", pick: "Pick a friend" },
  enemy: { name: "Wants you dead", ask: "Who wants you dead?", pick: "Pick an enemy" },
  payer: { name: "Pays you", ask: "Who pays you?", pick: "Pick who pays you" },
  supplier: { name: "Supplies you", ask: "Who supplies you?", pick: "Pick a supplier" },
};
export const nextPin = (state: ChargenState): Pin | null => {
  const people = peopleNow(state);
  return PINS.find((pin) => !people[pin]) ?? null;
};

/** What the lit button says: what it will do, or the one thing still missing. */
export function askOf(page: PageId, state: ChargenState, showing: Showing): Ask {
  const picture = (taken: boolean): Ask =>
    ready(!taken ? "Take the picture" : showing.developing ? "Let it develop" : "Keep it");
  const fixer = state.castPlan?.picks.fixer;
  switch (page) {
    case "meet":
      return fixer
        ? ready(`Sit down with ${fixerShortName(fixer)}`)
        : missing("Pick who to sit down with");
    case "who":
      if (!state.handle.trim()) return missing("Say what they call you");
      return state.sex ? ready("That's me") : missing("Pick a gender");
    case "role":
      return ready(`Be the ${ROLE_NAME[showing.role] ?? "Solo"}`);
    case "way":
      return youOf(state).way ? ready("That's how I work") : missing("Pick how you work");
    case "look":
      return picture(showing.photographed);
    case "from":
      return originNow(state) ? ready("That's where I'm from") : missing("Pick where you're from");
    case "people": {
      const next = nextPin(state);
      if (showing.pin && !peopleNow(state)[showing.pin]) return missing(PIN_SAYS[showing.pin].pick);
      if (next) return ready(PIN_SAYS[next].ask);
      return ready(showing.pin ? "Pin them up" : "That's everybody");
    }
    case "want":
      return wantNow(state) ? ready("That's what I want") : missing("Pick what you want");
    case "numbers": {
      const { numbers } = youOf(state);
      if (!numbers) return missing("Points or dice?");
      if (numbers.by === "dice") {
        const left = toThrow(numbers.dice ?? NOT_THROWN).length;
        if (left === STAT_ORDER.length) return ready("Throw all ten");
        return ready(left ? `Throw the other ${left}` : "Those are my numbers");
      }
      const { pointsRemaining: left } = validateCompletePackageStats(state.stats);
      return left > 0 ? missing(`Spend ${left} more`) : ready("Those are my numbers");
    }
    case "skills": {
      const short = SAYINGS_PICKED - saidNow(state).picked.length;
      if (short > 0) return missing(`Pick ${short} more`);
      const { pointsRemaining: left } = skillsCheck(state);
      return left > 0 ? missing(`Spend ${left} more`) : ready("That's what they say");
    }
    case "night": {
      if (showing.came) return ready("Go on");
      if (!showing.back && !youOf(state).night?.turns.length) return ready("Go back to it");
      if (!nightLeft(youOf(state).night).over) return missing("Pick what you did");
      return picture(showing.morning);
    }
    case "end":
      if (showing.card >= CARDS.length) return ready("Go and get in the chair");
      return ready(showing.card === CARDS.length - 1 ? "That's me" : "Go on");
    case "chrome":
      if (!youOf(state).chair) return missing("Pick a job, or a part");
      if (!canWalk(weigh(state))) return missing("Take something out");
      return ready(chromeNow(state).length ? "That's enough of me" : "Leave me as I am");
    case "carry":
      return paidFor(state) ? picture(showing.filed) : missing("Put something back");
    case "home":
      return shelfThingNow(state) ? ready("That's my door") : missing("Pick one thing to keep");
    case "file":
      return ready(showing.account ? "Enter Night City" : "Start over");
  }
}

const skillsCheck = (state: ChargenState) =>
  validateSkillEntries({ method: "complete_package", entries: state.skills });

/** Whether a page has been answered, as the character stands. */
export function answered(page: PageId, state: ChargenState, photographed: boolean): boolean {
  switch (page) {
    case "role":
      return !!state.roleId;
    case "look":
      return photographed;
    case "people":
      return !nextPin(state);
    case "numbers":
      return numbersFit(state);
    case "skills":
      return askOf(page, state, NOTHING).ready && skillsCheck(state).valid;
    // It has all been said by then. Hearing it back again is up to them.
    case "end":
    case "night":
      return nightLeft(youOf(state).night).over;
    // It comes packed, so it is done as soon as there is somebody to have packed it for.
    case "carry":
      return youOf(state).chair && paidFor(state);
    case "file":
      return false;
    default:
      return askOf(page, state, NOTHING).ready;
  }
}
function numbersFit(state: ChargenState): boolean {
  const { numbers } = youOf(state);
  return numbers?.by === "dice"
    ? !!numbers.dice && !toThrow(numbers.dice).length
    : !!numbers && validateCompletePackageStats(state.stats).valid;
}

/** The furthest page that can be opened: everything before it has an answer. */
export const furthest = (state: ChargenState, photographed: boolean): PageId =>
  PAGES.find((page) => !answered(page, state, photographed))!;
