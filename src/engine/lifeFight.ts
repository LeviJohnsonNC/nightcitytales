/** A fight that breaks out in the middle of an ordinary day: who, and what it costs.
 *
 * The Game Master says who comes at the player and what with, off a closed list. This
 * holds them to it, reads how it ended and says what losing costs. The figures are
 * life-fight.json, a house rule from end to end. Pure. Where everybody stands is
 * `lifeFightScene.ts`, which nothing the ledger reads may import. */
import data from "@/data/rules/life-fight.json";
import type { CombatGoal } from "./combatGoal";
import type { PlaceTag } from "./places";

/** Every key of a table, as the closed list a schema wants. */
const keysOf = <K extends string>(table: Record<K, unknown>) => Object.keys(table) as [K, ...K[]];

export type FighterKind = keyof typeof data.kinds;
export const FIGHTER_KINDS = keysOf<FighterKind>(data.kinds);
export type FightAim = keyof typeof data.wants;
export const FIGHT_AIMS = keysOf<FightAim>(data.wants);
export type FightCrowd = keyof typeof data.crowd;
export const CROWDS = keysOf<FightCrowd>(data.crowd);

export const fighterKindMeanings: [FighterKind, string][] = FIGHTER_KINDS.map((k) => [
  k,
  data.kinds[k].means,
]);
export const fightAimMeanings: [FightAim, string][] = FIGHT_AIMS.map((k) => [
  k,
  data.wants[k].means,
]);
export const FIGHTERS_MOST: number = data.most;
export const FIGHT_MINUTES: number = data.minutes;
export const aimGoal = (aim: FightAim): CombatGoal => data.wants[aim].goal as CombatGoal;

/** The printed opponent behind a kind of fighter. */
export const fighterProfile = (kind: FighterKind): string => data.kinds[kind].profile;
export const crowdSize = (crowd: FightCrowd): number => data.crowd[crowd];

type Person = { id: string; name: string };
export type LifeFighter = Person & { kind: FighterKind };
/** What the narration that started it settled, kept beside that narration. */
export type LifeFight = {
  against: LifeFighter[];
  /** Everybody else there who has a name. */
  others: Person[];
  crowd: FightCrowd;
  wants: FightAim;
};

const isRare = (kind: FighterKind) => "rare" in data.kinds[kind];

/** The people the GM named, held to what a lone character can be asked to face: a few at
 * most, only one of them a professional, and nobody here twice. */
export function readFighters(against: readonly LifeFighter[]): LifeFighter[] {
  const seen = new Set<string>();
  let rare = false;
  return against
    .filter(({ id }) => id !== "player" && !seen.has(id) && !!seen.add(id))
    .slice(0, data.most)
    .map((f) => {
      if (!isRare(f.kind)) return f;
      const spare = rare;
      rare = true;
      return spare ? { ...f, kind: "pistol" as const } : f;
    });
}

/** People and things in a sentence, where a name like "The bouncer" loses its capital. */
export function listed(names: readonly string[]): string {
  const said = names.map((name) => name.replace(/^(The|A|An|Your) /, (word) => word.toLowerCase()));
  return said.length < 2
    ? (said[0] ?? "nobody")
    : `${said.slice(0, -1).join(", ")} and ${said.at(-1)}`;
}

/** As much of a battlefield's receipt as says how it came out (`readBattlefieldRecap`). */
type Recap = {
  actors: {
    entityId: string;
    name: string;
    side?: string;
    isPlayer: boolean;
    hp: number;
    disposition: string;
  }[];
  objects: { name: string; destroyed: boolean }[];
};
export type LossKind = keyof typeof data.lost;
export type LifeFightResult = {
  ending: "won" | "lost" | "left";
  /** People by what became of them, in the names the player saw. */
  dead: Person[];
  down: Person[];
  ran: Person[];
  standing: Person[];
  /** Furniture nobody will be using again. */
  broken: string[];
};

/** What a finished fight says happened, and nothing it does not say. */
export function lifeFightResult(status: string, recap: Recap): LifeFightResult {
  const others = recap.actors.filter((a) => !a.isPlayer);
  const who = (list: typeof others): Person[] =>
    list.map((a) => ({ id: a.entityId, name: a.name }));
  const player = recap.actors.find((a) => a.isPlayer);
  const down = (a: (typeof others)[number]) =>
    a.disposition === "out_of_fight" || (a.disposition === "present" && a.hp <= 0);
  return {
    ending: !player || player.hp <= 0 ? "lost" : status === "resolved" ? "left" : "won",
    dead: who(others.filter((a) => a.disposition === "dead")),
    down: who(others.filter(down)),
    ran: who(others.filter((a) => a.disposition === "withdrawn")),
    standing: who(
      others.filter((a) => a.side === "hostile" && a.disposition === "present" && a.hp > 0),
    ),
    broken: [...new Set(recap.objects.filter((o) => o.destroyed).map((o) => o.name))],
  };
}

export type LifeLoss = {
  kind: LossKind;
  hours: number;
  cash: number;
  /** The kind of place they come round in, when it is not outside the one they fell in. */
  to: PlaceTag | null;
  line: string;
};

/** What going down costs, by what the people who did it were after. Killing somebody is
 * settled in the fight itself: a character who dies there never gets this far. */
export function lifeLoss(fight: LifeFight, cash: number): LifeLoss {
  const armed = fight.against.some(({ kind }) => kind !== "fists" && kind !== "blade");
  const kind: LossKind =
    fight.wants === "rob"
      ? "robbed"
      : fight.wants === "arrest"
        ? "arrested"
        : armed || fight.wants === "kill"
          ? "clinic"
          : "thrown out";
  const cost = data.lost[kind] as {
    hours: number;
    line: string;
    cashShare?: number;
    cashMost?: number;
    to?: string;
  };
  return {
    kind,
    hours: cost.hours,
    cash: Math.min(
      Math.max(0, Math.floor(cash * (cost.cashShare ?? 0))),
      Math.max(0, cost.cashMost ?? 0),
    ),
    to: (cost.to as PlaceTag | undefined) ?? null,
    line: cost.line,
  };
}
