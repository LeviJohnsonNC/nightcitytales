/** What the player can see from the door. Life, the card and the actor
 * share a single invitation. No second narrator or generated dialogue. */
import type { Belonging, Routine, RoutineKind, Shared } from "@/engine/homeRoom";

type AtHome = {
  doing: string;
  invite?: string[];
  usual?: string;
};
const MOMENTS: Record<RoutineKind, AtHome> = {
  coffee: {
    doing: "is making coffee",
    invite: [
      "I put enough on for two. Want a mug?",
      "First cup’s yours if you want it.",
      "I made it strong. You in?",
    ],
    usual: "Your usual? I kept your mug out.",
  },
  dinner: {
    doing: "is making dinner",
    invite: [
      "Taste this before I put any more heat in it?",
      "I’ve got two bowls. Pull up something.",
      "You hungry? I went a little heavy on the garlic.",
    ],
    usual: "Our usual, with the hot sauce on the side. Hungry?",
  },
  watch: {
    doing: "has the TV on",
    invite: [
      "Sit with me? You’ve got to see this.",
      "Just started. Want company?",
      "You pick the next channel if you stay.",
    ],
    usual: "Saved your spot. Ready for our show?",
  },
  dance: {
    doing: "is dancing",
    invite: [
      "I bet you know this one. Come dance.",
      "One dance before the neighbors complain?",
      "Come on. I’ll let you lead.",
    ],
    usual: "Our song. You know the steps by now.",
  },
  talk: {
    doing: "looks up as you come in",
    invite: [
      "How’d it go out there? Got a minute?",
      "Quiet in here tonight. How was your day?",
      "Tell me one good thing about today?",
    ],
    usual: "Your turn first tonight. How was your day?",
  },
  sit: {
    doing: "is taking a break",
    invite: [
      "Come sit for a bit?",
      "Could use a little company. You free?",
      "Five quiet minutes together?",
    ],
    usual: "Same place as always. Come sit?",
  },
  shower: { doing: "is in the shower" },
  read: { doing: "is reading a paperback" },
  water: { doing: "is watering the plants" },
  doze: { doing: "has nodded off" },
};

export function routineWords(routine: Routine) {
  const { kind, regular, item, variant, lunch } = routine;
  const moment = MOMENTS[kind];
  if (kind === "dinner" && (item === undefined || lunch))
    return {
      doing: item === undefined ? "is dividing up takeout" : "is making lunch",
      line: regular ? "Same time, same two bowls?" : "There’s enough here for both of us. Hungry?",
    };
  return {
    doing: moment.doing,
    line:
      regular && moment.usual
        ? moment.usual
        : moment.invite?.[Math.floor(variant * moment.invite.length)],
  };
}

export const joinWords: Record<Shared, string> = {
  coffee: "Take a mug",
  dinner: "Eat together",
  talk: "Sit and talk",
  sit: "Sit together",
  watch: "Watch together",
  dance: "Join the dance",
};
export const handedOver: Record<Shared, string> = {
  coffee: "Careful. That side of the mug gets hot.",
  dinner: "Here. You get the crispy bits.",
  watch: "There. You see what I mean?",
  dance: "That’s it. There you go.",
  talk: "I’m listening.",
  sit: "We can just sit.",
};
export const traditionWords: Record<Shared, string> = {
  coffee: "Coffee for two",
  dinner: "Dinner in",
  watch: "Movie nights",
  dance: "Dancing at home",
  talk: "End-of-day talks",
  sit: "Quiet time together",
};
export const personal: Record<Belonging, { name: string; detail: string }> = {
  clothes: { name: "Jacket", detail: "Folded with the worn elbow tucked out of sight." },
  books: { name: "Paperbacks", detail: "A transit stub marks the page." },
  photo: { name: "Photo strip", detail: "One good shot and three where somebody blinked." },
  headphones: { name: "Headphones", detail: "The left cup is held together with tape." },
  camera: { name: "Pocket camera", detail: "There’s a thumbprint on the viewfinder." },
  sprout: { name: "A cutting", detail: "The first new leaf is starting to uncurl." },
  dice: { name: "Lucky dice", detail: "The paint’s worn away at the corners." },
};
