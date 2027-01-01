/** A fight that breaks out in the middle of an ordinary day: who, and what it costs.
 *
 * The Game Master says who comes at the player and what with, off a closed list. This
 * holds them to it, reads how it ended and says what losing costs. The figures are
 * life-fight.json, a house rule from end to end. Pure. Where everybody stands is
 * `lifeFightScene.ts`, which nothing the ledger reads may import. */
import climb from "@/data/rules/climb.json";
import data from "@/data/rules/life-fight.json";
import type { CombatGoal } from "./combatGoal";
import type { FightGround } from "./outdoors";
import type { PersonLook } from "./personLook";
import type { GoalEnd } from "./stories/fightPlan";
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
/** Somebody who was there: how they looked, and what they were at when it started. */
export type FightPerson = Person & { look?: PersonLook; by?: string };
export type LifeFighter = FightPerson & { kind: FighterKind };
/** What the narration that started it settled, kept beside that narration. */
export type LifeFight = {
  against: LifeFighter[];
  /** Everybody else there who has a name. */
  others: FightPerson[];
  crowd: FightCrowd;
  wants: FightAim;
  /** Where it broke out, and what it was like there. A row without one is from before
   * fights could happen outside, and those were all in the place itself. */
  ground?: FightGround;
  /** Whoever is on the player’s side already, in a story that says so. */
  beside?: LifeFighter[];
  /** Which of them does as the player says, on a job big enough to bring somebody to. */
  mate?: string;
  /** The fight of a story’s own that this is (`engine/stories`). */
  story?: string;
  /** It was the player’s own words that started it, so they can say they never meant it. */
  typed?: true;
  /** They will hear this player out for longer before it starts (`one_more_word`). */
  patient?: true;
  /** One of them leaves once a Solo has told them how it ends, even unconvinced (`count_them_off`). */
  counted?: true;
  /** Anybody there who knows the player and has nothing against them is with them
   * (`with_the_band`). */
  band?: true;
  /** The company pays, if anybody is paid off (`expenses`). */
  expenses?: true;
  /** A friend who was not there and came because the player called them (`friend_came`). They
   * are one of `others`, and nobody asks how they feel about it tonight. */
  called?: string;
  /** Which of the times that whoever wants them dead has come for them this is (`feud.ts`). */
  feud?: number;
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

const armed = (fight: LifeFight) =>
  fight.against.some(({ kind }) => kind !== "fists" && kind !== "blade");

/** Whoever there would take the player's side, if anybody would: the one who likes them
 * best. `feelings` is how each person feels about them, by id. */
export function stepsIn(
  fight: LifeFight,
  feelings: Readonly<Record<string, number>>,
): LifeFighter | null {
  const { disposition, unarmed, armed: gun } = data.friend;
  const warm =
    fight.others.find((p) => p.id === fight.called) ??
    fight.others
      .filter((p) =>
        fight.band
          ? feelings[p.id]! >= climb.cards.with_the_band.least
          : (feelings[p.id] ?? 0) >= disposition,
      )
      .sort((a, b) => feelings[b.id]! - feelings[a.id]!)[0];
  return warm ? { ...warm, kind: (armed(fight) ? gun : unarmed) as FighterKind } : null;
}

/** How many of these people had a gun on them that they have no more use for. */
export const gunsLeft = (
  fight: Pick<LifeFight, "against">,
  gone: readonly { id: string }[],
): number =>
  fight.against.filter(
    (f) => f.kind !== "fists" && f.kind !== "blade" && gone.some((g) => g.id === f.id),
  ).length;

/** Somebody the room has in it and nobody has met. */
export const isExtra = (key: string | undefined): boolean => !!key?.startsWith("crowd_");

/** People in a sentence: the ones with a name by it, and the strangers counted. */
export function counted(people: readonly { id: string; name: string }[]): string {
  const known = people.filter((p) => !isExtra(p.id)).map((p) => p.name);
  const extras = people.length - known.length;
  return listed([
    ...known,
    ...(extras ? [extras === 1 ? "a stranger" : `${extras} strangers`] : []),
  ]);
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
    gaveUp?: boolean;
  }[];
  objects: { id?: string; name: string; destroyed: boolean }[];
};
export type LossKind = Exclude<keyof typeof data.lost, "note">;
export type LifeFightResult = {
  ending: "won" | "lost" | "left";
  /** People by what became of them, in the names the player saw. */
  dead: Person[];
  down: Person[];
  /** Whoever is out of it and on their feet, and which of them had put their hands up. */
  ran: (Person & { gaveUp?: true })[];
  standing: Person[];
  /** Whoever took the player's side. They are in one of the lists above if they fell. */
  beside: Person[];
  /** Whoever had no part in it, is still there and saw it all. */
  watched: Person[];
  /** Furniture nobody will be using again, by name and by which piece it was. */
  broken: string[];
  wrecked: string[];
  /** How what it was about came out, when it was about something. */
  goal?: GoalEnd;
};

/** What a finished fight says happened, and nothing it does not say. */
export function lifeFightResult(status: string, recap: Recap): LifeFightResult {
  const others = recap.actors.filter((a) => !a.isPlayer);
  const who = (list: typeof others): LifeFightResult["ran"] =>
    list.map((a) => ({ id: a.entityId, name: a.name, ...(a.gaveUp && { gaveUp: true as const }) }));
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
    beside: who(others.filter((a) => a.side === "friendly")),
    watched: who(
      others.filter((a) => a.side === "neutral" && a.disposition === "present" && a.hp > 0),
    ),
    wrecked: recap.objects.flatMap((o) => (o.destroyed && o.id ? [o.id] : [])),
    // A car is a car to anybody telling it, and not the two halves it is hidden behind by.
    broken: [
      ...new Set(recap.objects.filter((o) => o.destroyed).map((o) => o.name.split(" · ")[0]!)),
    ],
  };
}

export type LifeLoss = {
  kind: LossKind;
  hours: number;
  cash: number;
  /** The kind of place they come round in, when it is not outside the one they fell in, or
   * their own bed. */
  to: PlaceTag | "home" | null;
  line: string;
};

/** What going down costs, by what the people who did it were after. Killing somebody is
 * settled in the fight itself: a character who dies there never gets this far. */
export function lifeLoss(
  fight: LifeFight,
  cash: number,
  outside = false,
  /** Who comes and gets them, if anybody would. */
  fetched?: string,
): LifeLoss {
  const kind: LossKind =
    fight.wants === "rob"
      ? "robbed"
      : fight.wants === "arrest"
        ? "arrested"
        : armed(fight) || fight.wants === "kill"
          ? "clinic"
          : "thrown out";
  if (fetched && kind !== "arrested") {
    const { hours, line } = data.lost.fetched;
    return { kind: "fetched", hours, cash: 0, to: "home", line: line.replace("{name}", fetched) };
  }
  const cost = data.lost[kind] as {
    hours: number;
    line: string;
    outside?: string;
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
    line: (outside && cost.outside) || cost.line,
  };
}

/** Apply the cost of losing OR every earned award to the same opening
 * balance. A second award must not overwrite the first. */
export function fightBalance(cash: number, spent: number, guns = 0, alive = 0) {
  const parts = guns * climb.cards.for_parts.each;
  const reward = alive * climb.cards.reward_money.each;
  const earned = parts + reward;
  const adjustment = earned - spent;
  return { parts, reward, earned, spent, adjustment, after: cash + adjustment };
}

/** A stitch only returns health this encounter took. */
export function recoverAfterFight(hp: number, lost: boolean, before?: number) {
  const took = lost || before === undefined ? 0 : Math.max(0, before - hp);
  const sewn = Math.ceil(took * climb.cards.stitches.share);
  return { hp: lost ? Math.max(1, hp) : hp + sewn, sewn };
}
