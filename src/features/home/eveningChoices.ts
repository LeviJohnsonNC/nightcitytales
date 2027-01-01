/** The controls and an answered sentence use the same room and the
 * same list of things people can actually do here. */
import {
  goodOf,
  isGreeting,
  isSeated,
  welcomes,
  type AtHomeAction,
  type Caller,
  type Companion,
  type Cue,
  type HomeRoom,
  type Occasion,
  type PetKind,
  type Routine,
  type Table,
  type Use,
} from "@/engine/homeRoom";
import { canShow } from "./homeActivity";

export type CompanyMember = Companion & Pick<Caller, "disposition" | "trusted">;
export type AtHome = {
  room: HomeRoom;
  people: CompanyMember[];
  routine?: Routine | undefined;
  table?: Table | undefined;
  pets: readonly { kind: PetKind; name: string }[];
  occasions: readonly Occasion[];
};
export const occasionName: Record<Occasion, string> = {
  housewarming: "The new place",
  job: "A job in the books",
  survived: "Making it home",
  friends: "Good company",
};
export const activityName: Record<AtHomeAction, string> = {
  coffee: "Coffee",
  dinner: "Dinner",
  watch: "Watching TV",
  sit: "Sitting together",
  talk: "Talking",
  dance: "Dancing",
  welcome: "Coming inside",
  toast: "A toast",
  pause: "Show paused",
  resume: "Back to the show",
  hug: "A hug",
  bump: "Fist bump",
  handshake: "Shaking hands",
  comfort: "An arm around a friend",
  close: "Side by side",
  cook: "Cooking together",
  wash: "Washing up",
  tidy: "Tidying up",
  water: "Watering the plants",
  pet: "Playing with the pet",
  photo: "A picture together",
  cards: "Cards",
  light: "The lights",
  stand: "Getting up",
  introduce: "Introductions",
};
export function available(cue: Cue, context: AtHome, reciprocal = false) {
  const { kind, keys, pet, occasion, lamp } = cue;
  const { people, room, routine, table } = context;
  const has = (use: Use) => room.items.some((it) => goodOf(it.good)?.uses?.includes(use));
  if (new Set(keys).size !== keys.length) return false;
  const selected = keys.map((k) => people.find((p) => p.key === k));
  if (
    selected.some(
      (p) =>
        !p ||
        !!p.door !== (kind === "welcome") ||
        (p.key === routine?.key && (routine.kind === "shower" || routine.kind === "doze")),
    )
  )
    return false;
  if (isGreeting(kind)) return selected.length === 1 && welcomes(kind, selected[0]!, reciprocal);
  if (kind === "welcome") return !!keys.length;
  if (kind === "light")
    return !!lamp && room.items.some((it) => it.id === lamp.id && goodOf(it.good)?.cat === "light");
  if (kind === "introduce") return keys.length >= 2;
  if (kind === "photo") return !!keys.length && routine?.kind !== "shower";
  if (kind === "toast") return !!keys.length && !!occasion && context.occasions.includes(occasion);
  if (kind === "stand") return !!table;
  if (kind === "pause" || kind === "resume")
    return table?.kind === "watch" && !!table.paused === (kind === "resume") && has("watch");
  if (kind === "cook") return !!keys.length && has("cook");
  if (kind === "wash")
    return room.items.some((it) => it.good === "sink" && goodOf(it.good)?.uses?.includes("wash"));
  if (kind === "water") return has("water");
  if (kind === "pet") return context.pets.some((p) => p.kind === pet);
  if (kind === "coffee" || kind === "watch" || kind === "dance") return canShow(room, kind);
  if (isSeated(kind)) return kind !== "cards" || !!keys.length;
  return kind === "tidy";
}
