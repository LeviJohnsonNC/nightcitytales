/** What one more Level of a Skill does in a fight, for this character, said before it is paid
 * for. Read off the same arithmetic the fight uses, so it cannot promise anything else. */
import { practised, skilled } from "./enlist";
import { SKIRMISH } from "./rules";

const K = SKIRMISH.knows;
const GUNS: Record<string, string> = {
  handgun: "with a pistol",
  shoulder_arms: "with a rifle or a shotgun",
  archery: "with a bow",
  heavy_weapons: "with the heavy ones",
  autofire: "holding the trigger down",
  melee_weapon: "with a blade",
};
/** The Skills that count as one, where the better of them is the one that is used. */
const EITHER: readonly (readonly string[])[] = [
  ["brawling", "martial_arts"],
  ["persuasion", "interrogation"],
  ["first_aid", "paramedic"],
];
const STEPS: Record<string, { by: { from: number; per: number; most: number }; what: string }> = {
  evasion: { by: K.evade, what: "Everybody hits you 10% less" },
  stealth: { by: K.quiet, what: "They notice you from less far off" },
  first_aid: { by: K.care, what: "A Medtech Bag does more" },
  paramedic: { by: K.care, what: "A Medtech Bag does more" },
};
const step = (n: number, { from, per, most }: { from: number; per: number; most: number }) =>
  Math.max(0, Math.min(most, Math.floor((n - from) / per)));

/** What going from this Level to the next does, or the Level it next does something at. Null for
 * a Skill no fight asks about. */
export function nextInFight(input: {
  skillId: string;
  level: number;
  stat: number;
  /** The Levels of everything else they know. */
  levels: Readonly<Record<string, number>>;
  most: number;
}): string | null {
  const { skillId, level, stat, levels, most } = input;
  const other = Math.max(
    0,
    ...(EITHER.find((pair) => pair.includes(skillId)) ?? [])
      .filter((id) => id !== skillId)
      .map((id) => levels[id] ?? 0),
  );
  /** What a Level is worth here, as something two of them can be compared by. */
  const at = (n: number): number | null => {
    const total = stat + Math.max(n, other);
    if (skillId in GUNS || skillId === "brawling" || skillId === "martial_arts") {
      const { aim, keen } = practised(total);
      return aim * 100 + keen;
    }
    if (skillId === "persuasion" || skillId === "interrogation") return skilled(total);
    const steps = STEPS[skillId];
    return steps ? step(total, steps.by) : null;
  };
  const now = at(level);
  if (now === null) return null;
  const next = Array.from({ length: Math.max(0, most - level) }, (_, i) => level + 1 + i).find(
    (n) => at(n)! > now,
  );
  if (next === undefined) return "No more to be had from it in a fight.";
  if (next > level + 1) return `In a fight it counts next at Level ${next}.`;
  if (skillId === "persuasion" || skillId === "interrogation")
    return "Talking somebody down works 10% more often.";
  const steps = STEPS[skillId];
  if (steps) return `${steps.what}.`;
  const how = GUNS[skillId] ?? "with your hands";
  const [was, will] = [practised(stat + Math.max(level, other)), practised(stat + next)];
  if (will.aim === was.aim) return `A hit ${how} is a critical 10% more often.`;
  return was.keen
    ? `You hit 10% more often ${how}, in place of the extra criticals.`
    : `You hit 10% more often ${how}.`;
}
