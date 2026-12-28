/**
 * The scenes a new character is made in, and what the one lit button says in each.
 *
 * Four acts, fifteen scenes (docs/character-creation-plan.md). The first eleven are built;
 * the rest are listed so the road shows how long it is. What a scene still needs is
 * decided here and nowhere else, so the button, the road and the dice agree.
 */
import {
  nightLeft,
  PINS,
  SAYINGS_PICKED,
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
export type SceneId = (typeof SCENES)[number]["id"];

/** The scenes that can be played, and `end`, the page after the last of them. */
export const BUILT = [
  "meet",
  "who",
  "role",
  "way",
  "look",
  "from",
  "people",
  "want",
  "numbers",
  "skills",
  "night",
] as const satisfies readonly SceneId[];
export type BuiltScene = (typeof BUILT)[number];
export type PageId = BuiltScene | "end";
export const PAGES: readonly PageId[] = [...BUILT, "end"];
export const isPage = (id: unknown): id is PageId => PAGES.some((p) => p === id);

/** What the page is showing that is not saved on the character yet. */
export type Showing = {
  /** The Role in the middle of the carousel. */
  role: string;
  /** Whether the picture on the file is of who is standing there now. */
  photographed: boolean;
  /** Whether it was taken the morning after the bad night. */
  morning: boolean;
  /** Whether that picture is still being painted. */
  developing: boolean;
  /** Whose pin is open on the board, or null for the board itself. */
  pin: Pin | null;
  /** Something has just happened in the bad night, and they are still reading it. */
  came: boolean;
  /** How far the reading back has got. One past the last card is everything at once. */
  card: number;
};
/** A page nobody is on: only what is saved counts. */
const NOTHING: Showing = {
  role: "",
  photographed: false,
  morning: false,
  developing: false,
  pin: null,
  came: false,
  card: 0,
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
      if (!showing.photographed) return ready("Take the picture");
      return ready(showing.developing ? "Let it develop" : "Keep it");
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
      if (numbers.by === "dice")
        return numbers.dice ? ready("Those are my numbers") : ready("Throw all ten");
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
      if (!nightLeft(youOf(state).night).over) return missing("What do you do?");
      if (!showing.morning) return ready("Take the picture");
      return ready(showing.developing ? "Let it develop" : "Keep it");
    }
    case "end":
      if (showing.card >= CARDS.length) return ready("Start over");
      return ready(showing.card === CARDS.length - 1 ? "That's me" : "Go on");
  }
}

const skillsCheck = (state: ChargenState) =>
  validateSkillEntries({ method: "complete_package", entries: state.skills });

/** Whether a scene has been answered, as the character stands. */
export function answered(page: BuiltScene, state: ChargenState, photographed: boolean): boolean {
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
    case "night":
      return nightLeft(youOf(state).night).over;
    default:
      return askOf(page, state, NOTHING).ready;
  }
}
function numbersFit(state: ChargenState): boolean {
  const { numbers } = youOf(state);
  return numbers?.by === "dice"
    ? !!numbers.dice
    : !!numbers && validateCompletePackageStats(state.stats).valid;
}

/** The furthest page that can be opened: everything before it has an answer. */
export function furthest(state: ChargenState, photographed: boolean): PageId {
  return BUILT.find((page) => !answered(page, state, photographed)) ?? "end";
}
