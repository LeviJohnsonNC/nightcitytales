/** Three nights out, fixed before the one-GM prompt was written and never tuned
 * to it. The first is the owner's own words. The rest were written to follow one
 * intention over several messages, which is what single-turn checks never see. */
import { CAST_PLAN_KEY } from "@/engine";
import { CAMPAIGN_ID, freshDb, type Db } from "@/features/life/__tests__/lifeTurnHarness";
import type { CampaignInventoryItem } from "@/lib/backend";

export type Visit = {
  id: string;
  location: string;
  title: string;
  /** "" is sitting down to play without typing anything yet. */
  says: string[];
  /** There is a job looking for them tonight. */
  work?: true;
  /** Seed the actual quote for an opt-in rehearsal. No hints or solved steps. */
  pilot?: "opera" | "retrieval";
  /** A friend turns up with trouble of their own: 1 is the first sign of it, 2 the truth. */
  trouble?: 1 | 2;
};

export const VISITS: Visit[] = [
  {
    id: "money",
    location: "t10",
    title: "Xanadu, looking for money",
    says: [
      "Greet the bartender, order a drink",
      "Ask the bouncer if he knows of any good ways to make money tonight, doesn't have to be legal",
      "phone my contact and see if they know about any rumors about Xanadu",
      "try to sneak in the back door if it's unlocked",
    ],
  },
  {
    id: "company",
    location: "g6",
    title: "Club Atlantis, cheering somebody up",
    says: [
      "Find whoever looks like they're having the worst night in here and sit down next to them",
      "Buy them a drink and tell them about the worst job I ever took. Make it funny",
      "Drag them out onto the dance floor and dance badly on purpose until they laugh",
      "Ask if they want to ditch this place and go find noodles",
    ],
  },
  {
    id: "wallet",
    location: "t9",
    title: "Woodland Park, light fingers",
    says: [
      "Look around for somebody flashing money who isn't paying attention",
      "Bump into them, apologise all over them, and lift their wallet while I'm at it",
      "Duck out of sight and see what I came away with",
      "Go back and chat to them like nothing happened. If I've got their wallet, say I found it on the ground",
    ],
  },
];

/** For getting the new GM into shape. Never shown to the owner, never scored. */
export const PRACTICE: Visit[] = [
  {
    id: "jobs-opera",
    location: "u2",
    title: "A Night at the Opera, first meeting",
    pilot: "opera",
    says: [
      "Yes, and I head over.",
      "I look for my sunglasses. I must have dropped them.",
      "I walk away. I'll try a quieter spot in a minute.",
    ],
  },
  {
    id: "jobs-retrieval",
    location: "u2",
    title: "Quick retrieval, first visit",
    pilot: "retrieval",
    says: [
      "Yes, let’s go.",
      "I try to slip through the entrance without anyone noticing me.",
      "I back out. I'll try a different approach.",
    ],
  },
  {
    id: "practice",
    location: "g6",
    title: "Club Atlantis, practice",
    says: [
      "Hey Gio, hows it going, get me a beer and some dumplings",
      "Try to talk Gio into letting me pick the next track",
      "slip behind the velvet curtain and listen in on whoever's there",
      "Tell them I'll cover their tab if they tell me something nobody else in here knows",
    ],
  },
  {
    // What the first one never touches: things, named amounts, and leaving.
    id: "hands",
    location: "g6",
    title: "Club Atlantis, things and money",
    says: [
      "Swipe the sunglasses off somebody's table on my way past",
      "Give Gio 20 and ask him to keep the sunglasses behind the bar for me",
      "Unhook the keys from the sound tech's belt while they're busy, I want a look at the booth",
      "That's enough for one night. Head home and sleep",
    ],
  },
  {
    id: "xanadu",
    location: "t10",
    title: "Xanadu, practice",
    says: [
      "Order something strong and ask whoever's nearest what they're celebrating",
      "Bet them twenty I can balance my glass on my forehead for a full minute",
      "Call one of my contacts and tell them to come down here",
    ],
  },
  {
    id: "park",
    location: "t9",
    title: "Woodland Park, practice",
    says: [
      "See if anybody around here could use a hand with something",
      "Climb up onto the nearest roof to get a better look at the block",
      "Shout down something rude and duck",
    ],
  },
  // Everywhere else in Life: no written people, and the game's own machinery to call on.
  {
    id: "market",
    location: "o3",
    title: "Ganymede Street Market, an ordinary evening",
    says: [
      "",
      "Get a bowl of noodles and ask the cook what there is to do around here tonight",
      "See what the stall across the way has got for sale",
      "Go find a decent bar and order something strong",
    ],
  },
  {
    id: "job",
    location: "b1",
    title: "The Afterlife, looking for work",
    work: true,
    says: [
      "Ask around for anybody hiring tonight",
      "What aren't you telling me about this one?",
      "Alright. I'm in",
    ],
  },
  {
    id: "trouble",
    location: "p1",
    title: "Canalside Plaza, a friend turns up",
    trouble: 1,
    says: [
      "",
      "Sit them down somewhere quiet and ask what's really going on",
      "Tell them they can count on me, then head home and get some sleep",
    ],
  },
  {
    id: "truth",
    location: "p1",
    title: "Canalside Plaza, the friend again",
    trouble: 2,
    says: ["Find them and ask what's really going on. No jokes this time", "Tell them what I'd do"],
  },
  {
    id: "standoff",
    location: "p1",
    title: "Canalside Plaza, standing up for somebody",
    says: [
      "Some booster is leaning on the noodle cook for protection money. Stare him down until he leaves",
      "Ask the cook how long that's been going on, and who he runs with",
    ],
  },
];

const SKILLS: Record<string, number> = {
  athletics: 4,
  brawling: 5,
  concentration: 2,
  conversation: 4,
  dance: 2,
  education: 2,
  evasion: 5,
  first_aid: 2,
  handgun: 6,
  human_perception: 3,
  perception: 5,
  persuasion: 4,
  pick_pocket: 3,
  stealth: 4,
  streetwise: 4,
};

/** The same person, on the same night, with the same money, for every GM. */
export function nightOut(location: string): Db {
  const db = freshDb({ location });
  db.campaign.minute = 19 * 60;
  db.character.lifepath!.general = { [CAST_PLAN_KEY]: { seed: 4242, picks: {} } };
  db.character.finance = { home_district_key: "b", home_place_key: null } as never;
  db.character.skills = Object.entries(SKILLS).map(([skill_id, level]) => ({
    skill_id,
    level,
    specialization: null,
  })) as typeof db.character.skills;
  const carried = [
    ["agent", "gear", false],
    ["heavy_pistol", "weapon", true],
    ["leathers", "armor", true],
  ] as const;
  db.inventory = carried.map(
    ([item_id, kind, equipped]) =>
      ({
        id: "own-" + item_id,
        campaign_id: CAMPAIGN_ID,
        item_id,
        kind,
        equipped,
        quantity: 1,
        slot: kind,
        current_sp: null,
        ammo_loaded: kind === "weapon" ? 8 : null,
        notes: null,
        condition: "ok",
      }) as CampaignInventoryItem,
  );
  return db;
}
