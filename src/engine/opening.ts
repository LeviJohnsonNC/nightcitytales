/** Four actual actions. The GM writes the scene and the words on the other
 * side. Names, gear, calls and consequences all come from the same plan. */
import night from "@/data/rules/night-one.json";
import type { CastMember } from "./cast";
import type { ShelfThing } from "./firstDoors";

export const OPENING_CHOICES = ["take_work", "see_someone", "just_living", "role_action"] as const;
export const OPENING_FLAG = "opening_choice";

export type OpeningChoice = (typeof OPENING_CHOICES)[number];

export function isOpeningChoice(value: unknown): value is OpeningChoice {
  return typeof value === "string" && (OPENING_CHOICES as readonly string[]).includes(value);
}

/**
 * What each door actually does, in the engine's words.
 *
 * This text reaches the model so it knows what it is writing flavour FOR. It is
 * deliberately mechanical: the model should understand the consequence exactly,
 * and then never mention it.
 */
export const OPENING_MEANINGS: Record<OpeningChoice, string> = {
  take_work:
    "the character goes looking for paying work tonight, and finds some. A real job lands on the table as an offer they can question, argue over or turn down.",
  see_someone: "the character reaches out to the one person named on this door, from home.",
  just_living:
    "the character takes a quiet moment at home with what they kept. Nothing needs doing and nobody is waiting.",
  role_action:
    "the character does one small thing tonight that only someone with their training and instincts would think to do — not a job, no client, no pay, just the kind of move their Role makes without thinking about it.",
};

/** Generic doors for the roster recap and older characters. */
export const OPENING_FALLBACK: Record<OpeningChoice, { label: string; line: string }> = {
  take_work: {
    label: "Find work tonight",
    line: "Somebody out there is paying. Go and be found.",
  },
  see_someone: {
    label: "Go see someone",
    line: "There is a conversation you have been putting off.",
  },
  just_living: {
    label: "Stay home tonight",
    line: "No plan. Just your own four walls and what's actually in them.",
  },
  role_action: {
    label: "Do the thing you're good at",
    line: "Not a job. Just the kind of move you make without thinking.",
  },
};

/** Every door, in the order they should be offered. */
export function openingChoiceList(): OpeningChoice[] {
  return [...OPENING_CHOICES];
}

export type OpeningDoor = {
  choice: OpeningChoice;
  label: string;
  line: string;
  person?: Pick<CastMember, "key" | "name" | "role">;
  gear?: string;
  good?: string;
};

type Habit = { move: string[]; with?: string[]; cue: string };
const habits: Record<string, Habit> = night.roles;
const quiet: Record<string, string> = night.quiet;

export function nightOne(input: {
  cast: readonly CastMember[];
  role: string | null;
  home: string | null;
  shelf: ShelfThing | null;
  inventory: readonly { kind: string; item_id: string; quantity: number; condition: string }[];
}) {
  const { cast, role, home, shelf, inventory } = input;
  const broker = cast.find((m) => m.role === "fixer");
  // Different from the work call whenever possible. Break ties consistently
  // across database reads, even when the order of the six rows changes.
  const person =
    [...cast]
      .filter((m) => m !== broker && m.role !== "enemy")
      .sort((a, b) => b.disposition - a.disposition || a.key.localeCompare(b.key))[0] ?? broker;
  const named = ({ key, name, role }: CastMember) => ({ key, name, role });
  const first = (member: CastMember) => member.name.trim().split(/\s+/)[0];
  const habit = role && Object.hasOwn(habits, role) ? habits[role] : undefined;
  const kit = habit?.with;
  const equipped =
    kit &&
    inventory.some(
      (row) =>
        row.item_id === kit[0] &&
        row.kind === "gear" &&
        row.quantity > 0 &&
        !["broken", "destroyed"].includes(row.condition),
    );
  const yard = role === "media" && home === night.yard.place;
  const doors: OpeningDoor[] = [
    {
      choice: "take_work",
      label: broker ? `Ask ${first(broker)} for work` : "Ask for work",
      line: "Hear the offer. You can pass.",
      ...(broker && { person: named(broker) }),
    },
    {
      choice: "see_someone",
      label: person ? `Talk to ${first(person)}` : "Answer the knock",
      line: !person
        ? "See who’s at the door."
        : role === "media" && equipped
          ? "For once, leave the mic off."
          : "See how they’re doing.",
      ...(person && { person: named(person) }),
    },
    {
      choice: "just_living",
      label: "Stay home",
      line: (shelf && quiet[shelf.value]) ?? "Take a moment for yourself.",
      ...(shelf && { good: shelf.stands }),
    },
    {
      choice: "role_action",
      label: equipped ? (yard ? night.yard.label : kit[1]!) : (habit?.move[0] ?? "Listen in"),
      line: equipped ? kit[2]! : (habit?.move[1] ?? "Catch the next sound outside."),
      ...(equipped && { gear: kit[0]! }),
    },
  ];
  const cue = yard ? night.yard.cue : (habit?.cue ?? "Something catches their ear outside.");
  return { doors, cue, shelf };
}

/** Opportunities expire at the start of their due day. Give this one the
 * whole first evening. Neither an instinct nor a quiet room is a debt. */
export function openingSituation(
  choice: Exclude<OpeningChoice, "take_work">,
  day: number,
  answered = false,
) {
  switch (choice) {
    case "see_someone":
      // A roster restart still has a call to make. An open line has no deadline.
      if (answered) return { category: "people", severity: 2, data: { premise: true } };
      return { category: "people", severity: 4, dueDay: day };
    case "just_living":
      return { category: "need", severity: 3, data: { premise: true } };
    case "role_action":
      return { category: "opportunity", severity: 2, dueDay: day + 1, data: { premise: true } };
  }
}
