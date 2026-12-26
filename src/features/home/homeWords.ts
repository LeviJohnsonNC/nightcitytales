/** What whoever lives there says about it. Never a number, and never anything that happened. */
import { getSkill } from "@/engine";
import type { Category, Ready, Use } from "@/engine/homeRoom";

type Lines = readonly string[];
export const LINES: {
  arrive: Record<"container" | "block" | "tower", Lines>;
  empty: Lines;
  clean: Lines;
  big: Lines;
  poorSleep: Lines;
  buy: Record<Category, Lines>;
  use: Record<Use, Lines>;
  pets: Record<"stray" | "taken" | "found" | "sulk" | "forgiven", Lines>;
  rank: readonly string[];
} = {
  arrive: {
    container: ["Home. Technically.", "All those stairs for this.", "It locks. That's something."],
    block: ["Home.", "Actual walls. Look at that.", "The neighbors are quiet. For now."],
    tower: ["Home.", "Listen to that. Nothing.", "Some view."],
  },
  pets: {
    stray: ["Who let you in?", "Oh. Hello.", "You're not on the lease."],
    taken: ["Fine. You can stay.", "One night. I mean it."],
    found: ["You shouldn't have. Really.", "Where did you get that?"],
    sulk: ["Come on. I said sorry.", "I had work.", "That's fair."],
    forgiven: ["There you are.", "Friends again?"],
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
    pet: ["It'd better like this."],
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
    soak: ["Nobody knock."],
    keys: ["It's a bit out of tune. So am I."],
    eat: ["Dinner."],
    fortune: ["Go on, then. What's she got?"],
    ride: ["Wheee. Shut up."],
    feed: ["Mind the fingers."],
    build: ["Hold still. Hold still.", "That goes there. Probably."],
    mix: ["Don't breathe in.", "A drop more. Not that much."],
    record: ["Good evening, Night City.", "Is this on?"],
    call: ["Talk to me.", "Who gave you this number?"],
    fix: ["There's your problem.", "Come on. Turn over."],
    jack: ["Going under.", "Nobody touch the plug."],
    fill: ["Dinner's up.", "Real meat. Nearly."],
    tease: ["Get it. Get it.", "So close."],
    fuss: ["Who's this? Who's this?", "Yeah. There.", "Don't tell anybody."],
    talk: [],
    listen: [],
    clean: ["One round left in it. Good thing I looked.", "Oil. Best smell there is."],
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

/** What is said about one piece and no other, instead of what is said of anything like it. */
export const ABOUT: Record<string, Lines> = {
  stag: ["He's judging the couch.", "Never been outside the city. Neither have I."],
  barber: ["Just a little off the top.", "It goes up. It goes down. Best eddies I ever spent."],
  grandfather: ["Wrong again. I'm not fixing it.", "It's always been some time or other."],
  tub: ["I'm never getting out.", "It's got feet. My bath has feet."],
  jukebox: ["They don't make them like this. They don't make them.", "My song. My house."],
  piano: ["Only know the one tune.", "Somebody loved this once. You can hear it."],
  samurai: ["Evening, boss.", "Don't get up."],
  teddy: ["Not a word to anyone.", "He gets it."],
  funhouse: ["I look tall.", "Preem legs. Shame about the head."],
  popcorn: ["Dinner.", "Is this real butter? No. Don't care."],
  claw: ["It's rigged. One more.", "I nearly had the octopus."],
  fortune: ["She says beware of a tall stranger. Narrows it down.", "Ask again later. Every time."],
  horse: ["Nobody's looking.", "Giddy up. Quietly."],
  tires: ["There you go, tough guy."],
  backseat: ["Are we there yet?", "Seat belt still works."],
  motorbike: ["Vroom.", "Fastest thing in the building."],
  hand: ["Got me in the palm of its hand.", "Don't close."],
  skull: ["What are you smiling at?", "It's looking at me again."],
  cube: ["It was on the other side a minute ago.", "How's it do that? No, don't tell me."],
  angel: ["Somebody's looking out for me.", "She's heavier than she looks. So's everybody."],
  cactus: ["That's you done till spring.", "Older than me. Better kept."],
  lemon: ["An actual lemon. On an actual tree."],
  flytrap: ["Who's a good boy, Gerald?", "Mind the fingers. Gerald. Gerald."],
  cherry: ["Petals everywhere. Worth it.", "Look at you. Showing off."],
  lounger: ["I should own a cat.", "I could run a company from here."],
  bar: ["The usual? The usual.", "On the house. It's my house."],
  fireplace: ["Not hot. Still helps.", "I could stare at that all night."],
  canopy: ["Curtains. On a bed. I've made it.", "Wake me for the revolution."],
  r_solo: ["Again.", "Too slow. Me, not it."],
  r_lawman: ["What am I not seeing?", "It's always the brother-in-law."],
  r_exec: ["Send them in. There's nobody. Send them in anyway.", "Hold my calls."],
  hottub: ["This. This is what it was all for.", "If the phone rings, it can swim."],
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

/** What can be done with a thing, as its button says it. */
export const USE: Record<Use, string> = {
  sleep: "Sleep",
  sit: "Sit down",
  read: "Read",
  look: "Look at it",
  wash: "Wash",
  cook: "Cook",
  drink: "Have a drink",
  shower: "Shower",
  watch: "Watch",
  dance: "Dance",
  play: "Play",
  punch: "Hit it",
  game: "Play",
  water: "Water it",
  soak: "Get in",
  keys: "Play",
  eat: "Have some",
  fortune: "Ask her",
  ride: "Get on",
  feed: "Feed it",
  build: "Work at it",
  mix: "Mix something",
  record: "Go on air",
  call: "Make a call",
  fix: "Work on it",
  jack: "Jack in",
  clean: "Clean one",
  fill: "Fill them",
  tease: "Set it going",
  fuss: "Make a fuss of it",
  talk: "Talk",
  listen: "Listen",
};

const or = (names: readonly string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
/** What having got something ready is good for, in full. */
export function readyDoes({
  hp,
  sure,
  check,
  learn,
}: Pick<Ready, "hp" | "sure" | "check" | "learn">) {
  if (hp) return `The first ${hp} damage you take in a fight costs you nothing.`;
  if (sure)
    return `${sure.tenths * 10}% likelier to hit with your first ${
      sure.left > 1 ? `${sure.left} ` : ""
    }${sure.hands ? "attack" : "shot"}${sure.left > 1 ? "s" : ""} in a fight.`;
  if (!check) return "";
  const roll = `+${check.value} on your first roll of ${or(check.skills.map((s) => getSkill(s).name))}`;
  return learn
    ? `If the job is to go and get something, a way round one thing in your way. If not, ${roll}.`
    : `${roll}.`;
}
/** What the night did for them, for the line at the bottom in the morning. */
export const slept = ({
  mended,
  back,
  humanity,
}: {
  mended: number;
  back: number;
  humanity: number;
}) =>
  [
    mended > 0 ? ` ${mended} HP better for it.` : "",
    back > 0 ? ` +${back} Humanity, up to ${humanity}.` : "",
  ].join("");
