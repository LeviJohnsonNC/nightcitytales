/**
 * Why you would want to be each Role, in one line and three things nobody else can do.
 *
 * The names of the first two are the engine's: the Role's move in a fight
 * (`skirmish.json`) and what they can try before one starts (`standoff.json`), and the
 * third is their Role Ability's. A card therefore cannot promise a move the game does
 * not run, and a move renamed is renamed here. What each does is said in our own words,
 * with no number in it.
 */
import rolesData from "@/data/rules/roles.json";
import { CHARACTERS, roleMoveOf, type CharacterId } from "@/engine/skirmish";
import { roleMoveIn } from "@/engine/standoffOwn";

const ROLES = rolesData.roles as unknown as Record<
  string,
  { name: string; roleAbility: { name: string } }
>;
export const ROLE_IDS: readonly string[] = Object.keys(ROLES);
export const ROLE_NAME: Record<string, string> = Object.fromEntries(
  Object.entries(ROLES).map(([id, role]) => [id, role.name]),
);

type Words = { line: string; fight: string; before: string; city: string };
const WORDS: Record<CharacterId, Words> = {
  rockerboy: {
    line: "One voice at the back. Then the whole room picks a side: yours.",
    fight: "Throws them out from behind cover.",
    before: "A whole room takes your side.",
    city: "Doors open on your name.",
  },
  solo: {
    line: "You had already decided who goes down first.",
    fight: "One shot at every one of them you can see.",
    before: "Then watch them leave.",
    city: "The first shot is always yours.",
  },
  netrunner: {
    line: "They came with guns and chrome. Now the chrome is working for you.",
    fight: "Jam a gun, blind an eye, or turn one on their friends.",
    before: "Be gone when they come back on.",
    city: "Locks and cameras tell you things.",
  },
  tech: {
    line: "You built it, you broke it, and you know when theirs will jam.",
    fight: "Set it down. It shoots for you.",
    before: "Their gun jams, whether they believe you or not.",
    city: "Build what the city won't sell you.",
  },
  medtech: {
    line: "You know exactly what keeps somebody alive. And what doesn't.",
    fight: "Patch yourself up, or give them all of it.",
    before: "People listen to a doctor.",
    city: "Your own pharmacy, and you heal faster.",
  },
  media: {
    line: "Smile. You're live.",
    fight: "Nobody has cover from your camera.",
    before: "If it doesn't work, it cost you nothing.",
    city: "One story can hurt a corporation.",
  },
  lawman: {
    line: "You make one call, and the street door comes in.",
    fight: "Officers through the door, on your side.",
    before: "Win or lose, somebody is on the way.",
    city: "The system, from the inside.",
  },
  exec: {
    line: "Everybody in this room has a price. You brought a budget.",
    fight: "One of them takes the money and goes home.",
    before: "Better than the one they're on.",
    city: "The company houses you.",
  },
  fixer: {
    line: "You hid a gun in here three years ago. You hide one everywhere.",
    fight: "Get to it, and it's a launcher.",
    before: "It even works on killers sent for you.",
    city: "You can always get it, and cheaper.",
  },
  nomad: {
    line: "Family, and four tons of it, through the wall.",
    fight: "Over whoever is standing there.",
    before: "Then be in it, and away.",
    city: "A machine of your own, waiting outside.",
  },
};

export type RoleThing = {
  when: "In a fight" | "Before a fight" | "In the city";
  name: string;
  does: string;
};
export type RoleCard = { id: CharacterId; name: string; line: string; things: RoleThing[] };

const isCharacter = (id: string): id is CharacterId => CHARACTERS.some((c) => c === id);

export function roleCard(id: string): RoleCard | null {
  if (!isCharacter(id)) return null;
  const { line, fight, before, city } = WORDS[id];
  return {
    id,
    name: ROLE_NAME[id]!,
    line,
    things: [
      { when: "In a fight", name: roleMoveOf(id).name, does: fight },
      { when: "Before a fight", name: roleMoveIn(id, [])!.name, does: before },
      { when: "In the city", name: ROLES[id]!.roleAbility.name, does: city },
    ],
  };
}
