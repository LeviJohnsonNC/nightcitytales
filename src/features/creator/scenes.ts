/**
 * The scenes a new character is made in, and what the one lit button says in each.
 *
 * Four acts, fifteen scenes (docs/character-creation-plan.md). Act one is built; the
 * rest are listed so the road shows how long it is. What a scene still needs is
 * decided here and nowhere else, so the button, the road and the dice agree.
 */
import { fixerShortName } from "@/features/chargen/interview";
import type { ChargenState } from "@/features/chargen/store";
import { ROLE_NAME } from "./roleCards";
import { readYou } from "./answers";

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
export const BUILT = ["meet", "who", "role", "way", "look"] as const satisfies readonly SceneId[];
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
  /** Whether that picture is still being painted. */
  developing: boolean;
};
export type Ask = { ready: boolean; label: string };
const ready = (label: string): Ask => ({ ready: true, label });
const missing = (label: string): Ask => ({ ready: false, label });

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
      return readYou(state.lifepath.general).way
        ? ready("That's how I work")
        : missing("Pick how you work");
    case "look":
      if (!showing.photographed) return ready("Take the picture");
      return ready(showing.developing ? "Let it develop" : "Keep it");
    case "end":
      return ready("Start over");
  }
}

/** Whether a scene has been answered, as the character stands. */
export function answered(page: BuiltScene, state: ChargenState, photographed: boolean): boolean {
  if (page === "role") return !!state.roleId;
  if (page === "look") return photographed;
  return askOf(page, state, { role: state.roleId ?? "", photographed, developing: false }).ready;
}

/** The furthest page that can be opened: everything before it has an answer. */
export function furthest(state: ChargenState, photographed: boolean): PageId {
  return BUILT.find((page) => !answered(page, state, photographed)) ?? "end";
}
