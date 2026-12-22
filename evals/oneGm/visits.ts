/** Three nights out, fixed before the one-GM prompt was written and never tuned
 * to it. The first is the owner's own words. The rest were written to follow one
 * intention over several messages, which is what single-turn checks never see. */
import { CAST_PLAN_KEY } from "@/engine";
import { CAMPAIGN_ID, freshDb, type Db } from "@/features/life/__tests__/lifeTurnHarness";
import type { CampaignInventoryItem } from "@/lib/backend";

export type Visit = { id: string; location: string; title: string; says: string[] };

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
