/** What whoever lives there says about it. Never a number, and never anything that happened. */
import type { Category, Use } from "@/engine/homeRoom";

type Lines = readonly string[];
export const LINES: {
  arrive: Record<"container" | "block" | "tower", Lines>;
  empty: Lines;
  clean: Lines;
  big: Lines;
  poorSleep: Lines;
  buy: Record<Category, Lines>;
  use: Record<Use, Lines>;
  rank: readonly string[];
} = {
  arrive: {
    container: ["Home. Technically.", "All those stairs for this.", "It locks. That's something."],
    block: ["Home.", "Actual walls. Look at that.", "The neighbors are quiet. For now."],
    tower: ["Home.", "Listen to that. Nothing.", "Some view."],
  },
  empty: ["I could put a couch there.", "Echoes in here.", "Who lives like this? Me."],
  clean: ["There was a floor under there.", "Smells better already."],
  big: ["Now we're talking.", "Worth every eddie.", "Look at that. Mine."],
  poorSleep: ["Something in here is damp.", "I can feel the floor."],
  buy: {
    sleep: ["My back says thanks."],
    seat: ["Somewhere to sit. Look at me."],
    surface: ["Somewhere to put things down."],
    kitchen: ["Almost like a kitchen."],
    light: ["Better. I can see what I'm living in."],
    fun: ["That'll do for a slow night."],
    decor: ["It's starting to look like somebody lives here."],
  },
  use: {
    sleep: ["Five minutes.", "Nobody call me."],
    sit: ["That's the stuff.", "Not getting up."],
    read: ["Paper. Can't be hacked."],
    look: ["Not bad.", "Huh. I like that."],
    wash: ["Brown. Then clear. Good enough."],
    cook: ["Kibble, but fried.", "Smells like food. Nearly."],
    drink: ["Cold. Good."],
    shower: ["Hot water! Mostly."],
    watch: ["Seen this one.", "Who writes this?"],
    dance: ["Turn it up.", "Neighbors can deal."],
    play: ["Still got it.", "This one's about rent."],
    punch: ["Pretend it's the landlord.", "One. Two."],
    game: ["One more go.", "That was lag."],
    water: ["Don't die on me."],
  },
  rank: [
    "",
    "I could actually sleep here.",
    "This is a place now. An actual place.",
    "All right. This is mine.",
    "I'd come home to this.",
    "Nobody in the building has a door like this one.",
  ],
};

const HUES: readonly (readonly [number, string])[] = [
  [14, "red"],
  [42, "orange"],
  [66, "yellow"],
  [160, "green"],
  [196, "teal"],
  [252, "blue"],
  [292, "purple"],
  [342, "pink"],
  [361, "red"],
];
/** What anybody would call it. */
export function colorName(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] as const;
  const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)];
  const light = (most + least) / 2;
  const span = most - least;
  if (span < 0.09 || (light > 0.8 && span < 0.2))
    return light > 0.78 ? "white" : light > 0.6 ? "light gray" : light > 0.24 ? "gray" : "black";
  const turn =
    most === r ? ((g - b) / span + 6) % 6 : most === g ? (b - r) / span + 2 : (r - g) / span + 4;
  const hue = turn * 60;
  const name = HUES.find(([to]) => hue < to)![1];
  if (name === "orange" && span < 0.55)
    return light > 0.62 ? "cream" : light > 0.42 ? "tan" : "brown";
  return light < 0.3 ? `dark ${name}` : light > 0.66 ? `light ${name}` : name;
}

/** What somebody does to a page with whatever they have. */
export const press = () => (window.matchMedia("(pointer: coarse)").matches ? "Tap" : "Click");
export const eb = (n: number) => `${n.toLocaleString("en-US")}eb`;
