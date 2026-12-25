/** What something for sale does in a fight, for whoever is thinking of buying it. What it does
 * is the engine's (`kit` in skirmish.json says what each thing is there); this only says so,
 * and says nothing about whatever does nothing. */
import {
  bladeOf,
  GRENADES,
  roundOf,
  grenadeOf,
  SKIRMISH,
  type BladeId,
  type ChromeId,
  type GunId,
  type ItemId,
  type RoundId,
  type TraitId,
} from "@/engine/skirmish";
import { CHROME, GUN, itemWords } from "./skirmishGear";

const { kit, traits: T } = SKIRMISH;
const tenths = (n: number) => `${n * 10}%`;

export const TRAIT: Record<TraitId, string> = {
  scope: `Going for a head, an arm or a leg is ${tenths(T.scope)} surer.`,
  far: "A long shot costs you a good deal less.",
  sharp: `Whatever they are hiding behind is worth ${tenths(T.sharp)} less to them.`,
  hears: `Your Overwatch shots are ${tenths(T.hears)} surer.`,
  radar: `Your Overwatch shots are ${tenths(T.radar)} surer, and theirs at you ${tenths(T.evade)} worse.`,
  dark: "The dark and smoke do not trouble you.",
  flash: "A flashbang does not blind you.",
  ears: "A bang does not stop you.",
  lungs: "Gas does nothing to you.",
  shielded: "Nobody shuts your chrome off, and an EMP does half as much.",
  heals: "Everything that heals you does half as much again.",
  medic: "A medtech bag does more in your hands.",
  skates: `You run ${T.skates} squares further.`,
  arms: "A shield stays up whatever you are holding, and a ruined arm is one of four.",
  voice: `They are ${tenths(T.voice)} likelier to listen when you tell them it is over.`,
};
const WARD = `Whatever hits you hits that instead, until it has taken ${kit.ward.hp} HP.`;
const has = <T extends object>(table: T, id: string): T[keyof T] | undefined =>
  Object.hasOwn(table, id) ? table[id as keyof T] : undefined;

function blade(id: BladeId): string {
  const { damage, spares, reach, soaks, shoves, bothHands } = bladeOf(id);
  const said = [
    `By hand, ${damage[0]}–${damage[1]} damage.`,
    reach && `It reaches ${reach} squares.`,
    soaks && "Always poisoned.",
    shoves && "It kicks them back a square.",
    spares && "Whoever it finishes is still breathing.",
    bothHands && "It takes both hands.",
  ];
  return said.filter(Boolean).join(" ");
}

/** A line on what it would do for them, or null for what does nothing there. */
export function worthInAFight(itemId: string): string | null {
  const item = has(kit.items, itemId) as ItemId | undefined;
  if (item) return itemWords(item);
  const trait = has(kit.traits, itemId) as TraitId | undefined;
  if (trait) return TRAIT[trait];
  const chrome = has(kit.chrome, itemId) as ChromeId | undefined;
  if (chrome) return CHROME[chrome].does;
  const edge = has(kit.blades, itemId) as BladeId | undefined;
  if (edge) return blade(edge);
  if ([...kit.ward.carried, ...kit.ward.fitted].includes(itemId)) return WARD;
  const gun = has(kit.guns, itemId) as GunId | undefined;
  if (gun) return GUN[gun] ?? null;
  const round = has(kit.rounds, itemId) as RoundId | undefined;
  const thrown = GRENADES.find((g) => g === has(kit.grenades, itemId));
  const said = [
    round && round !== "basic" && `In a gun: ${roundOf(round).what}`,
    thrown && `As a grenade: ${grenadeOf(thrown).what}`,
  ].filter(Boolean);
  return said.join(" ") || null;
}
