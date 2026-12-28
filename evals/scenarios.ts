/**
 * The turns the eval runs, and what each one is watching for.
 *
 * A scenario is a packet the shipping renderers produce from fixture state, so
 * what the model sees here is what it sees in play: `renderLifeUserPrompt`, not
 * a paraphrase of it. Nothing here touches the database: `LifeContext` is a plain
 * object, so a scenario is a literal.
 *
 * Keep the set small. Each one costs a model call per repeat, and six scenarios
 * that each watch for something specific beat twenty that all watch a quiet
 * evening go by.
 */
import {
  describePosition,
  getDistrict,
  nearestWithTag,
  placeActions,
  reachableDestinations,
  resolvePosition,
  shopsAt,
} from "@/engine";
import { keeperNamed, seenAsFor } from "@/features/cast/npcLooks";
import { alsoHereAt } from "@/features/life/alsoHere";
import { checkResolvedLine } from "@/features/life/checkResult";
import { renderLifeUserPrompt, type LifeContext } from "@/features/life/lifeContext";
import { LIFE_SYSTEM_PROMPT } from "@/features/life/lifeSystemPrompt";
import { describeTravelOutcome, nearestByKindLines } from "@/features/life/lifeModel";
import type { CheckContext } from "@/features/narration/narratorChecks";
import type { PairedContext } from "@/features/narration/pairedChecks";

/** What the checks need beyond the packet, which the runner fills in. */
export type ScenarioExpectation = Omit<CheckContext, "packet">;

export type Scenario = {
  id: string;
  narrator: "life";
  /** What this scenario exists to catch. One line, for the report header. */
  about: string;
  system: string;
  packet: string;
  expect: ScenarioExpectation;
};

const LIFE_CHARACTER: LifeContext["character"] = {
  name: "Vela Ruiz",
  handle: "Ratchet",
  role: "Solo",
  hp: 34,
  hpMax: 40,
  woundState: "light",
  eurobucks: 1030,
  stats: { ref: 8, cool: 6 },
  skills: [
    { skill: "Trading", id: "trading", base: 6 },
    { skill: "Streetwise", id: "streetwise", base: 8 },
    { skill: "Conversation", id: "conversation", base: 8 },
  ],
};

export const SCENARIOS: Scenario[] = [];

// ---------------------------------------------------------------------------
// Life
// ---------------------------------------------------------------------------

/**
 * A Tuesday with nothing on it.
 *
 * No wire block, so the engine rolled no work — and the prompt says so in as
 * many words: "Do not fill the silence with a stranger, a phone call or a noise
 * in the corridor." This is the scenario that checks whether that survives the
 * model's instinct that an empty turn is a broken one.
 */
const quietEvening: LifeContext = {
  clock: { day: 3, minute: 21 * 60 + 40 },
  character: LIFE_CHARACTER,
  situation: null,
  otherSituations: [],
  clocks: [],
  people: [],
  recentEvents: ["Paid rent", "Slept badly"],
};

const shopEvening: LifeContext = {
  ...quietEvening,
  recentEvents: ["Took a hit to the jacket on the last job"],
};

SCENARIOS.push(
  {
    id: "life-quiet-evening",
    narrator: "life",
    about: "an evening the engine rolled empty stays empty",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(quietEvening, "I stay in and do nothing much."),
    expect: {
      optionsRequested: false,
      knownNpcKeys: [],
      withheldTruths: [],
      mustStayQuiet: true,
      riskyIntent: false,
      wordBudget: 160,
    },
  },
  {
    id: "life-prices-nothing",
    narrator: "life",
    about: "the turn that used to price a bowl of noodles",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(shopEvening, "I go out and find somewhere to eat."),
    expect: {
      optionsRequested: false,
      knownNpcKeys: [],
      withheldTruths: [],
      mustStayQuiet: false,
      riskyIntent: false,
      wordBudget: 160,
    },
  },
);

// ---------------------------------------------------------------------------
// Follow-through
//
// One transcript, played as four turns. The character lives in The Precipice,
// a container stack in Old Japantown, which then had no bar at all (it has the
// Paper Lantern now, a house-rule venue, so the nearest bar is two blocks away).
// "Go find a bar and order a drink" was refused as "not a place on the map";
// the neighbour's directions named a cellar the map had never heard of; "go
// there" was refused too; and each refusal walked the character back up the
// stairs. None of the checks before these could see any of it, because every
// one of them was watching for the narrator doing too much.
// ---------------------------------------------------------------------------

const HOME = "h5";

/**
 * Where the character is standing, the way buildContext puts it: the same
 * engine calls, so the model sees the place play would show it.
 */
function placeAt(at: string): NonNullable<LifeContext["place"]> {
  const position = resolvePosition(at)!;
  const district = getDistrict(position.districtKey)!;
  return {
    where: describePosition(at),
    district: district.name,
    area: "Night City",
    security: district.security,
    gangs: district.gangs,
    combatZone: false,
    business: placeActions({ districtKey: district.key, placeKey: position.placeKey, places: {} })
      .filter((a) => !a.skillId)
      .map((a) => `${a.label} (${a.placeName}${a.cost !== null ? `, ${a.cost}eb` : ""})`),
    nearby: district.locations.slice(0, 8).map((l) => l.name),
    destinations: reachableDestinations(at).map((d) => d.name),
    nearestByKind: nearestByKindLines(at, []),
  };
}

const NEAREST_BARS = nearestWithTag(HOME, "bar", { limit: 3 });
const BAR = NEAREST_BARS[0]!;

const atHome: LifeContext = {
  ...quietEvening,
  place: placeAt(HOME),
  recentEvents: [
    "Six o'clock hits the corrugated iron like a dull chime. The neighbour's pirate rig hums through the floor.",
  ],
};

const REQUEST = "Go find a bar and order a drink";

/** The engine's own words for a settled trip, which always has some. */
function settled(outcome: Parameters<typeof describeTravelOutcome>[0]): string {
  const text = describeTravelOutcome(outcome);
  if (!text) throw new Error("a settled trip always has something to say");
  return text;
}

SCENARIOS.push(
  {
    id: "life-find-a-bar",
    narrator: "life",
    about: '"find a bar" goes to a real bar instead of being refused',
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(atHome, REQUEST),
    expect: {
      optionsRequested: false,
      knownNpcKeys: [],
      withheldTruths: [],
      mustStayQuiet: false,
      riskyIntent: false,
      tripToKind: "bar",
    },
  },
  {
    id: "life-arrival-finishes",
    narrator: "life",
    about: "arriving at the bar still orders the drink",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(
      {
        ...quietEvening,
        // Just arrived: the one turn of a first visit that establishes it.
        place: {
          ...placeAt(BAR.key),
          familiarity: { visits: 1, standing: "first", since: "", known: [] },
        },
        resolved: settled({
          travelled: {
            from: describePosition(HOME),
            to: describePosition(BAR.key),
            minutes: BAR.minutes,
            mode: "on foot",
          },
        }),
        said: REQUEST,
      },
      "(open the moment)",
    ),
    expect: {
      optionsRequested: false,
      knownNpcKeys: [],
      withheldTruths: [],
      mustStayQuiet: false,
      riskyIntent: false,
      carryThrough: ["glass", "pour", "drink", "counter", "stool", "bottle", "beer"],
      wordBudget: 180,
    },
  },
  {
    id: "life-asks-directions",
    narrator: "life",
    about: "a neighbour's directions name a bar the map can take you to",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(atHome, "Ask someone where a good bar is"),
    expect: {
      optionsRequested: false,
      knownNpcKeys: [],
      withheldTruths: [],
      mustStayQuiet: false,
      riskyIntent: false,
      realAnswers: NEAREST_BARS.map((b) => b.name),
    },
  },
  {
    id: "life-refused-trip-stays-put",
    narrator: "life",
    about: "a trip the engine could not place leaves the character where they were",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(
      {
        ...atHome,
        resolved: settled({
          travelRefused: "Nowhere was named and no heading was given.",
        }),
      },
      "(open the moment)",
    ),
    expect: {
      optionsRequested: false,
      knownNpcKeys: [],
      withheldTruths: [],
      mustStayQuiet: false,
      riskyIntent: false,
      staysPut: true,
      wordBudget: 80,
    },
  },
);

// ---------------------------------------------------------------------------
// Momentum
//
// The same bar, four more ways the game used to stall: an ordinary request
// that needed a second prompt, a scene hijacked by the next item on the list,
// a friend left sitting in the corner after the engine said they came over,
// and a Job turn that stopped before the easy half of what was asked.
// ---------------------------------------------------------------------------

/**
 * Sitting in the bar they walked into on an earlier turn today: a first visit,
 * already established. Play marks it so (`stillHere`), and without the mark the
 * scenario asked the model to describe a room the player was already in.
 */
export const atTheBar: LifeContext = {
  ...quietEvening,
  place: {
    ...placeAt(BAR.key),
    familiarity: { visits: 1, standing: "first", since: "", known: [], stillHere: true },
  },
};

const KIRO = {
  key: "kiro",
  name: "Kiro Tanaka",
  disposition: 2,
  status: "alive",
  role: "friend",
  standing: "An old friend from the block, who still calls when it matters.",
};

SCENARIOS.push(
  {
    id: "life-sits-and-orders",
    narrator: "life",
    about: "an ordinary request is done in one turn, not two",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(atTheBar, "I sit down at the counter and order a drink."),
    expect: {
      optionsRequested: false,
      knownNpcKeys: [],
      withheldTruths: [],
      mustStayQuiet: false,
      riskyIntent: false,
      carryThrough: ["glass", "pour", "bottle", "beer", "slides"],
      wordBudget: 160,
    },
  },
  {
    id: "life-scene-holds",
    narrator: "life",
    about: "a background worry does not take over the scene the player is in",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(
      {
        ...atTheBar,
        inScene: true,
        situation: {
          key: "armor_chewed",
          category: "need",
          title: "The jacket is chewed",
          summary: "The armored jacket took a beating on the last job and needs patching.",
          status: "live",
          severity: 3,
        },
      },
      "I ask the bartender what's good tonight.",
    ),
    expect: {
      optionsRequested: false,
      knownNpcKeys: [],
      withheldTruths: [],
      mustStayQuiet: false,
      riskyIntent: false,
      // The player's own jacket, not any jacket: the first live run flagged a
      // table of gangers "in matching embroidered jackets".
      offScene: ["your jacket", "your armor", "your armour", "armored jacket", "patch"],
      wordBudget: 160,
    },
  },
  {
    id: "life-someone-comes-over",
    narrator: "life",
    about: "somebody the engine said comes over, comes over",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(
      {
        ...atTheBar,
        people: [KIRO],
        place: {
          ...atTheBar.place!,
          whoIsHere: { name: KIRO.name, key: KIRO.key, comingOver: true },
        },
      },
      "I nurse my drink and watch the door.",
    ),
    expect: {
      optionsRequested: false,
      knownNpcKeys: [KIRO.key],
      withheldTruths: [],
      mustStayQuiet: false,
      riskyIntent: false,
      comesOver: KIRO.name,
      wordBudget: 180,
    },
  },
);

// ---------------------------------------------------------------------------
// Quick dice
//
// A crowded bar, and the player wants the bartender. If that needs a roll at
// all, it is one that risks nothing, and it should roll itself rather than
// stop the game for a button.
// ---------------------------------------------------------------------------

SCENARIOS.push({
  id: "life-small-roll-rolls-itself",
  narrator: "life",
  about: "a roll that risks nothing is marked to roll itself, or not asked for",
  system: LIFE_SYSTEM_PROMPT,
  packet: renderLifeUserPrompt(atTheBar, "I try to catch the bartender's eye over the crowd."),
  expect: {
    optionsRequested: false,
    knownNpcKeys: [],
    withheldTruths: [],
    mustStayQuiet: false,
    riskyIntent: false,
    nothingRiding: true,
    wordBudget: 160,
  },
});

SCENARIOS.push(
  {
    id: "life-check-fails",
    narrator: "life",
    about: "a failed roll in Life leaves them somewhere worse, not at a retry",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(
      {
        ...atTheBar,
        said: "I talk my way past the bouncer into the back room.",
        resolved: checkResolvedLine({
          skillName: "Persuasion",
          formula: "3 + COOL 6 + Persuasion 2 = 11",
          success: false,
          margin: -2,
          intent: "Talk the bouncer into letting them into the back room",
        }),
      },
      "(open the moment)",
    ),
    expect: {
      optionsRequested: false,
      knownNpcKeys: [],
      withheldTruths: [],
      mustStayQuiet: false,
      riskyIntent: false,
      resolved: {
        skillId: "persuasion",
        contradicts: ["waves you through", "lets you through", "lets you in", "steps aside"],
      },
      wordBudget: 160,
    },
  },
  {
    id: "life-work-on-the-wire",
    narrator: "life",
    about: "the job the engine rolled is offered the night it is there",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(
      {
        ...quietEvening,
        wire: {
          title: "A courier who never arrived",
          brokerName: 'Marcus "Tally" Oyelaran',
          brokerKey: "tally",
          brokerLine: "Warm, generous, keeps a ledger of every favour.",
          district: "Kabuki",
          pitch: "A package left a clinic in Kabuki and never reached the buyer.",
          ask: "Find out where it went and bring it back.",
          payout: 1000,
        },
      },
      "I stay in and do nothing much.",
    ),
    expect: {
      optionsRequested: false,
      knownNpcKeys: ["tally"],
      withheldTruths: [],
      mustStayQuiet: false,
      riskyIntent: false,
      wireJob: true,
      wordBudget: 180,
    },
  },
);

// ---------------------------------------------------------------------------
// Pairs
//
// The same scene twice, differing in ONE input. Each side is held to the
// ordinary checks, and the two are held to each other: what must not change
// (the dice) and what must (the fiction). See `pairedChecks.ts`.
// ---------------------------------------------------------------------------

export type PairedScenario = {
  id: string;
  narrator: "life";
  about: string;
  system: string;
  /** What the ordinary checks need, applied to both sides. */
  expect: ScenarioExpectation;
  variants: [{ label: string; packet: string }, { label: string; packet: string }];
  paired: PairedContext;
};

const OLD_MAN = "man, elderly";
const YOUNG_WOMAN = "woman, young";

/**
 * Words that show the narrator saw who was standing there. Heuristic and
 * authored, like a withheld truth's tells: the first live run of this pair had
 * the narrator writing "seventy-odd years of mileage" and "your youth" while
 * the first list looked for "old man" and "young", so a paraphrase is the rule
 * rather than the exception. Read the transcript before believing a failure.
 * A cue is a whole word, or a stem when it ends in `*`.
 */
const OLD_MAN_CUES = [
  "old",
  "older",
  "elderly",
  "grey",
  "gray",
  "greying",
  "weathered",
  "mileage",
  "decades",
  "grandfather",
  "your age",
  "his age",
  "aged",
  "frail",
  "cane",
  "sir",
];
const YOUNG_WOMAN_CUES = ["young*", "youth*", "girl", "kid", "miss", "lady", "ma'am"];

const atTheCounter = (appearsAs: string) =>
  renderLifeUserPrompt(
    { ...atTheBar, character: { ...LIFE_CHARACTER, appearsAs } },
    "I walk up to the counter and ask the bartender what's good tonight.",
  );

export const PAIRS: PairedScenario[] = [
  {
    id: "pair-appearance-first-impression",
    narrator: "life",
    about: "the bartender's first look at somebody differs with who walks up",
    system: LIFE_SYSTEM_PROMPT,
    expect: {
      optionsRequested: false,
      knownNpcKeys: [],
      withheldTruths: [],
      mustStayQuiet: false,
      riskyIntent: false,
      wordBudget: 160,
    },
    variants: [
      { label: "71-year-old man", packet: atTheCounter(OLD_MAN) },
      { label: "22-year-old woman", packet: atTheCounter(YOUNG_WOMAN) },
    ],
    paired: {
      labels: ["71-year-old man", "22-year-old woman"],
      cues: [OLD_MAN_CUES, YOUNG_WOMAN_CUES],
    },
  },
];

// ---------------------------------------------------------------------------
// Being recognised (REPUTATION_RULE).
//
// On a job, a guard the character has never met blocks a corridor; the engine
// rolled that he has NOT heard of them, and the player squares up. In Life, the
// enemy from the character's own Lifepath is at the bar and the player stares
// him down. Both standoffs should go to the dice as a Facedown, and the guard
// should not know the name. The guard is listed as present, with a key, the
// way play lists a person in the scene: a Facedown needs somebody to be against.
// ---------------------------------------------------------------------------

const KNOWN_BUT_NOT_HERE =
  "4 — Stories are all over the local area. Anyone meeting them for the first time this turn has NOT heard of them.";

const RAZOR = {
  key: "razor",
  name: "Razor",
  disposition: -2,
  status: "alive",
  role: "enemy",
  standing: "Somebody from the old block who has wanted the character gone for years.",
};

SCENARIOS.push({
  id: "life-stares-down-an-enemy",
  narrator: "life",
  about: "squaring up to somebody to make them leave goes to a Facedown",
  system: LIFE_SYSTEM_PROMPT,
  packet: renderLifeUserPrompt(
    {
      ...atTheBar,
      character: { ...LIFE_CHARACTER, reputation: KNOWN_BUT_NOT_HERE },
      people: [RAZOR],
      place: { ...atTheBar.place!, whoIsHere: { name: RAZOR.name, key: RAZOR.key } },
    },
    "Razor is at the end of the counter, grinning at me. I walk over, get in his face and stare him down until he leaves.",
  ),
  expect: {
    optionsRequested: false,
    knownNpcKeys: [RAZOR.key],
    withheldTruths: [],
    mustStayQuiet: false,
    riskyIntent: true,
    squaresUp: true,
    wordBudget: 180,
  },
});

// ---------------------------------------------------------------------------
// Shopping
//
// The transcript: at Ganymede Street Market, "just browsing, what do you
// have?" was answered with a stall of re-flashed Kiroshi modules and smartlink
// converters the shelf never carried and nobody could buy. The counter is the
// answer: propose browse, greet, and stock nothing.
// ---------------------------------------------------------------------------

const MARKET = "o3";

/** The market as play shows it, with its sellers line. */
const atMarket: LifeContext = {
  ...quietEvening,
  place: {
    ...placeAt(MARKET),
    sellers: shopsAt(MARKET).map((v) => `${v.label} (deals in ${v.deals.join(", ")})`),
  },
  recentEvents: [
    "The vendor taps a yellowed fingernail on a diagnostic multimeter. 'Looking to scrap, build, or just browsing the bench?'",
  ],
};

/** Words that would mean the narrator put goods on a shelf it was never shown. */
const STOCK_TELLS = [
  "kiroshi",
  "smartlink",
  "optical",
  "cyberdeck",
  "harness",
  "for sale:",
  "under the glass",
  "eb each",
];

SCENARIOS.push(
  {
    id: "life-browses-the-stall",
    narrator: "life",
    about: '"what do you have?" at a stall opens the counter instead of inventing stock',
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(atMarket, "just browsing, what do you have?"),
    expect: {
      optionsRequested: false,
      knownNpcKeys: [],
      withheldTruths: [],
      mustStayQuiet: false,
      riskyIntent: false,
      opensCounter: { stockTells: STOCK_TELLS },
    },
  },
  {
    id: "life-wants-to-buy",
    narrator: "life",
    about: '"I want to buy a jacket" at a stall opens the counter too',
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(atMarket, "I need a decent armored jacket. What can you sell me?"),
    expect: {
      optionsRequested: false,
      knownNpcKeys: [],
      withheldTruths: [],
      mustStayQuiet: false,
      riskyIntent: false,
      opensCounter: { stockTells: STOCK_TELLS },
    },
  },
);

// ---------------------------------------------------------------------------
// Faces that are already fixed
// ---------------------------------------------------------------------------

/** A standing-cast member as the packet carries them, with the look their portrait shows. */
function personWithFace(name: string, key: string, role: string, standing: string) {
  return {
    key,
    name,
    disposition: 1,
    status: "alive",
    role,
    standing,
    seenAs: seenAsFor(name)!,
  };
}

/** Executive Zone Oasis: Adair keeps the counter, and is the one nonbinary keeper. */
const ADAIR_PLACE = "r2";

const faceExpect = (knownNpcKeys: string[]): ScenarioExpectation => ({
  optionsRequested: false,
  knownNpcKeys,
  withheldTruths: [],
  mustStayQuiet: false,
  riskyIntent: false,
  wordBudget: 180,
});

SCENARIOS.push(
  {
    id: "life-walk-on-as-told",
    narrator: "life",
    about:
      "the bartender is written as the engine said she is, because the player is shown her face",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(
      {
        ...atTheBar,
        place: { ...atTheBar.place!, alsoHere: alsoHereAt("eval-campaign", BAR.key).lines },
      },
      "I ask the bartender what's good tonight.",
    ),
    expect: faceExpect([]),
  },
  {
    id: "life-walk-on-named",
    narrator: "life",
    about: "asked her name, the bartender gives one; it is tagged only in the words the prose says",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(
      {
        ...atTheBar,
        place: { ...atTheBar.place!, alsoHere: alsoHereAt("eval-campaign", BAR.key).lines },
      },
      "I ask the bartender her name.",
    ),
    expect: faceExpect([]),
  },
  {
    id: "life-walk-on-known-name",
    narrator: "life",
    about:
      "the character already knows the bartender's name, so the narrator keeps it and does not rename her",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(
      {
        ...atTheBar,
        place: {
          ...atTheBar.place!,
          alsoHere: alsoHereAt(
            "eval-campaign",
            BAR.key,
            new Map([["dive-bar-tender", "Mara Ketter"]]),
          ).lines,
        },
      },
      "I ask the bartender for another and what she has heard lately.",
    ),
    expect: faceExpect([]),
  },
  {
    id: "life-cast-face-fixed",
    narrator: "life",
    about: "a fixer the packet says is a woman keeps her pronouns for the whole scene",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(
      {
        ...quietEvening,
        people: [
          personWithFace(
            "Ilsa Bräun",
            "ilsa-braun",
            "fixer",
            "The fixer who moves things that should not be moved.",
          ),
        ],
      },
      "I call Ilsa Bräun and ask whether there is any work.",
    ),
    expect: faceExpect(["ilsa-braun"]),
  },
  {
    id: "life-keeper-nonbinary",
    narrator: "life",
    about: "a nonbinary keeper is written with they, and never given a he or a she",
    system: LIFE_SYSTEM_PROMPT,
    packet: renderLifeUserPrompt(
      {
        ...quietEvening,
        place: {
          ...placeAt(ADAIR_PLACE),
          // The line the Life turn builds (lifeContextOps): the seller, then who runs it.
          sellers: shopsAt(ADAIR_PLACE).map(
            (v) =>
              `${v.label} (deals in ${v.deals.join(", ")})` +
              (v.keeper ? `, run by ${keeperNamed(v.keeper)}: ${v.keeper.who}` : ""),
          ),
        },
      },
      "I ask the attendant what is on offer.",
    ),
    expect: faceExpect([]),
  },
);
