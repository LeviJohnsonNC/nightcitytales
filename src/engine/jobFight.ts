/** A fight on an ordinary job, in the terms the moment before one is settled in.
 *
 * The Game Master of a job names who is there off the printed opponents and says what they
 * came for. This reads those people as the ones a standoff knows how to be had with
 * (`standoff.ts`), and turns whoever is left after it back into the opponents they were.
 * Where they stand is `jobFightScene.ts`. Pure. */
import data from "@/data/rules/standoff.json";
import type { CombatGoal } from "./combatGoal";
import {
  FIGHTER_KINDS,
  fighterProfile,
  listed,
  type FightAim,
  type FightCrowd,
  type FighterKind,
  type FightPerson,
  type LifeFight,
} from "./lifeFight";
import type { SceneFacts } from "./sceneFacts";
import type { Standoff } from "./standoff";
import { threatFor } from "./threats";

/** What the job would have started: the encounter exactly as it was asked for. */
export type JobOpening = {
  name: string;
  goal: CombatGoal;
  enemies: { key: string; name: string; profile: string }[];
  arena?: string;
  sceneFacts?: SceneFacts | undefined;
};
export type JobFight = { fight: LifeFight; opening: JobOpening };

const { like, wants, law, called } = data.jobs as {
  like: Partial<Record<string, FighterKind>>;
  wants: Record<CombatGoal, FightAim>;
  law: string[];
  called: Partial<Record<string, string>>;
};
const aimOf = ({ goal, enemies }: Pick<JobOpening, "goal" | "enemies">): FightAim =>
  wants[goal] === "arrest" && !enemies.some((e) => law.includes(e.profile)) ? "beat" : wants[goal];
const kindOf = (profile: string): FighterKind =>
  FIGHTER_KINDS.find((k) => fighterProfile(k) === profile) ?? like[profile] ?? "pistol";

const NTH = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth"];
/** "Boostergang Chromer 2" is a label off a table. To their face they are the second booster. */
export function calledTo(enemy: { name: string; profile: string }): string {
  const nth = / ([1-9])$/.exec(enemy.name);
  const stock = nth ? enemy.name.slice(0, -2) : enemy.name;
  const plain = called[enemy.profile];
  if (!plain || stock !== threatFor(enemy.profile).name) return enemy.name;
  return `The ${nth ? `${NTH[Number(nth[1]) - 1]} ` : ""}${plain}`;
}

const CROWD: Record<SceneFacts["crowd"], FightCrowd> = {
  none: "empty",
  sparse: "few",
  busy: "packed",
};

/** Hold a fight a job has come to, with everything still open. */
export function holdJobFight(
  opening: JobOpening,
  about: {
    /** Anybody the campaign knows who is there and has no part in it. */
    others: readonly FightPerson[];
    /** The player's own words started it. */
    typed: boolean;
    /** They have seen the player off here once already. */
    again: boolean;
  },
): JobFight {
  const enemies = opening.enemies.map((e) => ({ ...e, name: calledTo(e) }));
  const facts = opening.sceneFacts && {
    ...opening.sceneFacts,
    entities: opening.sceneFacts.entities.map((e) => ({
      ...e,
      name: enemies.find((n) => n.key === e.id)?.name ?? e.name,
    })),
  };
  const against = enemies.map((e) => ({ id: e.key, name: e.name, kind: kindOf(e.profile) }));
  const names = new Set(against.map((a) => a.name.toLowerCase()));
  return {
    opening: { ...opening, enemies, ...(facts && { sceneFacts: facts }) },
    fight: {
      against,
      others: [
        ...about.others,
        ...(facts?.entities ?? [])
          .filter((e) => !about.others.some((o) => o.id === e.id))
          .map(({ id, name }) => ({ id, name })),
      ].filter((p) => !against.some((a) => a.id === p.id) && !names.has(p.name.toLowerCase())),
      crowd: CROWD[facts?.crowd ?? "none"],
      wants: aimOf(opening),
      ...(about.typed && { typed: true as const }),
      ...(about.again && { again: true as const }),
    },
  };
}

/** The same encounter without some of them, wherever it says they were. */
export function withoutThem(opening: JobOpening, gone: ReadonlySet<string>): JobOpening {
  const { sceneFacts: facts } = opening;
  return {
    ...opening,
    enemies: opening.enemies.filter((e) => !gone.has(e.key)),
    ...(facts && {
      sceneFacts: {
        ...facts,
        entities: facts.entities.filter((e) => !gone.has(e.id)),
        relationships: facts.relationships.filter(
          (r) => !gone.has(r.entity) && !gone.has(r.target),
        ),
      },
    }),
  };
}

/** What is left of it by the time it starts: without whoever thought better of it, and with
 * anything that jammed. */
export function openingNow(
  { fight, opening }: JobFight,
  now: Pick<Standoff, "against">,
): JobOpening {
  const kinds = new Map(now.against.map((a) => [a.id, a.kind]));
  const were = new Map(fight.against.map((a) => [a.id, a.kind]));
  const left = withoutThem(
    opening,
    new Set(opening.enemies.map((e) => e.key).filter((key) => !kinds.has(key))),
  );
  return {
    ...left,
    enemies: left.enemies.map((e) => {
      const kind = kinds.get(e.key)!;
      return kind === were.get(e.key) ? e : { ...e, profile: fighterProfile(kind) };
    }),
  };
}

/** Words that go for somebody. They only ever buy the player the chance to say that is not
 * what they meant, so one too many costs nothing. */
const SWINGS =
  /\b(attack|engage|go (for|at|after)|lay into|beat|strangle|shoot|fire (at|on)|open fire|punch|hit|stab|slash|cut|kick|swing|headbutt|choke|grab|tackle|slam|smash|charge|rush|lunge|ambush|jump|blast|kill|fight|draw|pull (my|a|out)|throw|take (him|her|them|it|one|both) (out|down))\b/i;
export const goesForSomebody = (words: string): boolean => SWINGS.test(words);

/** The moment, in the engine's own words, for where the Game Master's cannot be used yet. */
export function inTheWayLine({ fight, opening }: JobFight): string {
  const who = listed(fight.against.map((a) => a.name));
  const many = fight.against.length > 1;
  const where = opening.sceneFacts?.label;
  return `${where ? `${where}. ` : ""}${who.charAt(0).toUpperCase()}${who.slice(1)} ${many ? "are" : "is"} between you and what you came for, and ${many ? "they have" : "has"} seen you.`;
}
