/** Where a story job stands: what has become so, and what can be done about it from here.
 *
 * Folded out of the ledger's rows every time it is asked, so there is nothing to keep in
 * step. The Game Master is only ever given what this says is possible where the player is
 * standing, which is why nobody can be told a thing before it can be known. Pure. */
import type {
  Case,
  Story,
  StoryEnding,
  StoryEvent,
  StoryFight,
  StoryPerson,
  StorySpot,
  StoryStep,
  When,
} from "./storyTypes";
import type { StoryMove } from "./storyMoves";

/** As much attention as anybody can draw. */
export const HEAT_MOST = 4;

export type StoryNow = {
  /** What is so, and the day it came to be, counted from when they took the job. */
  flags: ReadonlyMap<string, number>;
  /** Days since they took it, and the last day there is. */
  day: number;
  due: number;
  heat: number;
  /** Steps tried today that went wrong, which are shut until tomorrow. */
  shut: ReadonlySet<string>;
  hinted: ReadonlySet<string>;
  /** A personal invitation can reach them across town. Older jobs already
   * have the friend beside them and never carry a meeting. */
  waiting?: { id: string; spot: string; placeKey: string };
  /** What they know, in the order they found it out. */
  notes: { id: string; note: string }[];
  over: StoryEnding | null;
};

export function holds(when: When | undefined, now: Pick<StoryNow, "flags" | "day" | "heat">) {
  if (!when) return true;
  const { all, any, not, some, from, since, heat } = when;
  const is = (flag: string) => now.flags.has(flag);
  return (
    (all ?? []).every(is) &&
    (!any || any.some(is)) &&
    !(not ?? []).some(is) &&
    (!some || some[1].filter(is).length >= some[0]) &&
    now.day >= (from ?? 0) &&
    (!since || (is(since[0]) && now.day - now.flags.get(since[0])! >= since[1])) &&
    now.heat >= (heat ?? 0)
  );
}

/** The first of these that is so. */
export const firstOf = <T>(cases: readonly Case<T>[], now: StoryNow): Case<T> | undefined =>
  cases.find((c) => holds(c.when, now));
export const allOf = <T>(cases: readonly Case<T>[], now: StoryNow): Case<T>[] =>
  cases.filter((c) => holds(c.when, now));

const endingOf = (story: Story, id: string) => story.endings.find((e) => e.id === id) ?? null;

/** Where it stands today, from every row it has. */
export function storyNow(story: Story, moves: readonly StoryMove[], today: number): StoryNow {
  const startedOn = moves[0]?.day ?? today;
  const flags = new Map<string, number>();
  const shut = new Set<string>();
  const hinted = new Set<string>();
  const notes: StoryNow["notes"] = [];
  let on = 0;
  const add = (list: readonly string[] | undefined, as = "") => {
    for (const id of list ?? []) if (!flags.has(id + as)) flags.set(id + as, on);
  };
  /** Something in the story that has now come about, with all it makes so. */
  const came = (
    from: readonly { id: string; note?: string; sets?: string[] }[],
    ids?: string[],
  ) => {
    for (const id of ids ?? []) {
      const it = from.find((x) => x.id === id);
      add([id, ...(it?.sets ?? [])]);
      const note = it?.note;
      if (note && !notes.some((n) => n.note === note)) notes.push({ id, note });
    }
  };
  const now: StoryNow = {
    flags,
    day: today - startedOn,
    due: startedOn + story.days.most,
    ...(story.brings &&
      moves[0]?.meetAt &&
      !moves[0]?.crew && {
        waiting: { id: story.brings, spot: story.offer.spot, placeKey: moves[0].meetAt },
      }),
    heat: 0,
    shut,
    hinted,
    notes,
    over: null,
  };
  /** What has become so by itself, dated from when it first was, and no longer so once it is
   * not. */
  const turned = new Set<string>();
  const turn = (then: StoryNow) => {
    for (const { id, when, note } of story.turns ?? []) {
      if (turned.has(id)) {
        if (holds(when, then)) continue;
        turned.delete(id);
        flags.delete(id);
        const at = notes.findIndex((n) => n.id === id);
        if (at >= 0) notes.splice(at, 1);
      } else if (!flags.has(id) && holds(when, then)) {
        turned.add(id);
        flags.set(id, then.day);
        if (note) notes.push({ id, note });
      }
    }
  };
  let heat = 0;
  let ended: string | null = null;
  for (const move of moves) {
    on = move.day - startedOn;
    came(story.steps, move.did);
    came(story.events, move.seen);
    add(move.sets);
    add(move.met, ".met");
    add(move.dead, ".dead");
    add([...(move.dead ?? []), ...(move.out ?? [])], ".out");
    move.hinted?.forEach((id) => hinted.add(id));
    if (move.fight) {
      const { id, ending, goal } = move.fight;
      add([".over", `.${ending}`].map((s) => id + s));
      if (goal)
        add(
          [
            goal.now === "met" ? ".done" : ".missed",
            goal.broke && ".broke",
            goal.hurt && ".hurt",
          ].flatMap((s) => (s ? [id + s] : [])),
        );
    }
    for (const id of move.missed ?? []) {
      heat = Math.min(HEAT_MOST, heat + 1);
      if (move.day === today) shut.add(id);
    }
    ended ??= move.ended ?? null;
    turn({ ...now, day: on, heat });
  }
  now.heat = heat;
  turn(now);
  now.over =
    (ended ? endingOf(story, ended) : null) ??
    story.endings.find((e) => e.when && holds(e.when, now)) ??
    (today > now.due ? endingOf(story, story.days.ends) : null);
  return now;
}

/** Where the player is standing, as far as a story minds: the place, and the room by it
 * that no map has. */
export type Standing = { placeKey: string; room?: string | null | undefined };

export const spotOpen = (spot: StorySpot, now: StoryNow) => holds(spot.open, now);
/** Every spot at the place they are at. The rooms by it are across a yard, not a city. */
export const spotsHere = (story: Story, now: StoryNow, { placeKey }: Standing): StorySpot[] =>
  story.spots.filter((s) => s.placeKey === placeKey && spotOpen(s, now));

/** Which spot somebody is at, "with" for beside the player, or null. */
export function whereIs(person: StoryPerson, now: StoryNow): string | null {
  if (now.flags.has(`${person.id}.out`)) return null;
  if (now.waiting?.id === person.id) return now.waiting.spot;
  return firstOf(person.where, now)?.spot ?? null;
}
export const canRing = (person: StoryPerson, now: StoryNow): boolean =>
  !!person.phone && !now.flags.has(`${person.id}.dead`) && holds(person.phone, now);

/** Who can be spoken to from here: in the room or by it, beside them, or on the phone. */
export function peopleHere(story: Story, now: StoryNow, at: Standing) {
  const spots = spotsHere(story, now, at).map((s) => s.id);
  const here = story.people.filter((p) => {
    const spot = whereIs(p, now);
    return spot === "with" || (!!spot && spots.includes(spot));
  });
  const phone = story.people.filter((p) => !here.includes(p) && canRing(p, now));
  return { here, phone };
}

/** Whether doing this is an answer to what is going on in front of them. */
const answers = (step: StoryStep, event: StoryEvent) =>
  !!step.needs?.all?.includes(event.id) ||
  [step.id, ...(step.sets ?? [])].some((id) => event.until?.any?.includes(id));

/** What could be done about it from where they are standing. With something going on that
 * will not wait, that comes first. */
export function stepsHere(story: Story, now: StoryNow, at: Standing): StoryStep[] {
  const spots = spotsHere(story, now, at).map((s) => s.id);
  const { going } = eventsHere(story, now, at);
  const { here, phone } = peopleHere(story, now, at);
  const reach = new Set([...here, ...phone].map((p) => p.id));
  return story.steps.filter(
    (s) =>
      !now.flags.has(s.id) &&
      !now.shut.has(s.id) &&
      holds(s.needs, now) &&
      going.every((e) => answers(s, e)) &&
      (!s.with || reach.has(s.with)) &&
      // With somebody to ask, it is where they are, unless it says otherwise.
      (!s.at || spots.includes(s.at)),
  );
}

/** What is waiting to happen to them here, and what already has and is not over. */
export function eventsHere(story: Story, now: StoryNow, at: Standing) {
  const spots = spotsHere(story, now, at).map((s) => s.id);
  const near = (e: StoryEvent) => !e.at || spots.includes(e.at);
  return {
    // An older arrival could save the fight and its resolution without
    // recording the event. Respect that receipt. Do not invent its clues.
    next:
      story.events.find(
        (e) =>
          !now.flags.has(e.id) &&
          !(e.fight && now.flags.has(e.fight + ".over")) &&
          near(e) &&
          holds(e.when, now),
      ) ?? null,
    going: story.events.filter(
      (e) => now.flags.has(e.id) && e.until && near(e) && !holds(e.until, now),
    ),
  };
}

/** The fight something that happens would come to, when it would come to one. */
export const fightOf = (story: Story, event: StoryEvent): StoryFight | null =>
  story.fights.find((f) => f.id === (event.fight ?? event.id)) ?? null;
/** Everybody on one side of it who is still in this. */
export const sideOf = (side: Case<{ who: string }>[] | undefined, now: StoryNow): string[] =>
  allOf(side ?? [], now)
    .map((c) => c.who)
    .filter((id, i, all) => !now.flags.has(`${id}.out`) && all.indexOf(id) === i);

/** Whether there is still anything to be had at a spot, which is what puts it on the card. */
export function worthGoing(story: Story, now: StoryNow, spot: StorySpot): boolean {
  if (!spotOpen(spot, now)) return false;
  if (now.waiting?.spot === spot.id) return true;
  const at = { placeKey: spot.placeKey };
  const theirs = (id: string | undefined) => {
    const person = story.people.find((p) => p.id === id);
    return !!person && whereIs(person, now) === spot.id;
  };
  const { next } = eventsHere(story, now, at);
  return (
    next?.at === spot.id ||
    stepsHere(story, now, at).some((s) => (s.at ? s.at === spot.id : theirs(s.with)))
  );
}

/** Research points somewhere. Only attempting the specific step can grant
 * its result, even if the place happens to contain a single clue. A focused
 * inquiry never falls through to an unrelated address. */
export function nextLead(
  story: Story,
  now: StoryNow,
  at: Standing,
  focus?: string,
): { step: StoryStep } | null {
  const open = story.steps.filter(
    (s) =>
      s.note &&
      s.hint &&
      !s.final &&
      !s.ends &&
      !s.costs &&
      !now.flags.has(s.id) &&
      !now.shut.has(s.id) &&
      !now.hinted.has(s.id) &&
      holds(s.needs, now),
  );
  const step = focus
    ? open.find((s) => s.id === focus)
    : (stepsHere(story, now, at).find((s) => s.at && open.includes(s)) ?? open[0]);
  return step ? { step } : null;
}

/** What it pays: a share of what was agreed or a sum of its own, and why. */
export function payFor(ending: StoryEnding, now: StoryNow, agreed: number) {
  const pay = firstOf(ending.pay, now);
  return {
    amount: pay ? (pay.flat ?? Math.round((agreed * (pay.share ?? 0)) / 10) * 10) : 0,
    says: pay?.says ?? "Nobody paid for that.",
  };
}
