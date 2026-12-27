/** Every story, held to being one that can be played: nothing in it names something that
 * is not there, nothing can get stuck, and however badly it goes there is always somewhere
 * to go next. Reads no plot out loud, so a failure here spoils as little as it can. */
import { describe, expect, it } from "vitest";
import {
  DIFFICULTY_VALUES,
  eventsHere,
  getMission,
  getPlace,
  holds,
  nextLead,
  nextStory,
  payFor,
  peopleHere,
  planOf,
  seededRng,
  spotOpen,
  stepsHere,
  STORIES,
  storyNow,
  whereIs,
  worthGoing,
  type Story,
  type StoryMove,
  type When,
} from "@/engine";

const GOALS = ["done", "missed", "broke", "hurt"];
/** Every condition in it, with where it was written. */
function conditions(story: Story): [string, When][] {
  const out: [string, When][] = [];
  const walk = (value: unknown, at: string) => {
    if (Array.isArray(value)) return value.forEach((v, i) => walk(v, `${at}.${i}`));
    if (!value || typeof value !== "object") return;
    for (const [key, inner] of Object.entries(value)) {
      if (["when", "needs", "open", "until", "phone"].includes(key) && inner)
        out.push([`${at}.${key}`, inner as When]);
      walk(inner, `${at}.${key}`);
    }
  };
  walk(story, story.id);
  return out;
}
const flagsOf = ({ all = [], any = [], not = [], some, since }: When) => [
  ...all,
  ...any,
  ...not,
  ...(some?.[1] ?? []),
  ...(since ? [since[0]] : []),
];
function everyFlag(story: Story): Set<string> {
  const made = new Set<string>();
  for (const s of story.steps)
    [s.id, ...(s.sets ?? []), ...(s.miss?.sets ?? [])].forEach((f) => made.add(f));
  for (const e of story.events) [e.id, ...(e.sets ?? [])].forEach((f) => made.add(f));
  for (const t of story.turns ?? []) made.add(t.id);
  for (const f of story.fights)
    for (const x of ["over", "won", "left", "lost", "calm", ...GOALS]) made.add(`${f.id}.${x}`);
  for (const p of story.people) for (const x of ["met", "dead", "out"]) made.add(`${p.id}.${x}`);
  return made;
}

describe.each(STORIES.map((s) => [s.id, s] as const))("%s", (_, story) => {
  const spots = story.spots.map((s) => s.id);
  const people = story.people.map((p) => p.id);

  it("names nothing that is not there", () => {
    const flags = everyFlag(story);
    const lost = conditions(story).flatMap(([at, when]) =>
      flagsOf(when)
        .filter((f) => !flags.has(f))
        .map((f) => `${at}: ${f}`),
    );
    expect(lost).toEqual([]);
    for (const p of story.people)
      for (const w of p.where) expect([...spots, "with"], p.id).toContain(w.spot);
    for (const s of story.steps) {
      if (s.at) expect(spots, s.id).toContain(s.at);
      if (s.with) expect(people, s.id).toContain(s.with);
      if (s.ends) expect(story.endings.map((e) => e.id)).toContain(s.ends);
      if (s.roll && "dv" in s.roll)
        expect(
          DIFFICULTY_VALUES.map((d) => d.dv),
          s.id,
        ).toContain(s.roll.dv);
      if (s.roll && "resists" in s.roll) expect(s.with, s.id).toBeTruthy();
    }
    for (const e of story.events) {
      if (e.at) expect(spots).toContain(e.at);
      if (e.threat) expect(people).toContain(e.threat.who);
      if (e.fight) expect(story.fights.map((f) => f.id)).toContain(e.fight);
    }
    for (const f of story.fights) {
      for (const { who } of [...f.who, ...(f.beside ?? [])]) expect(people).toContain(who);
      for (const g of f.plan?.goal ?? [])
        for (const id of [g.who, g.guard]) if (id) expect(people).toContain(id);
      for (const id of Object.keys(f.plan?.as ?? {})) expect(people).toContain(id);
    }
    for (const e of story.endings)
      for (const { who } of [...(e.keeps ?? []), ...(e.leaves ?? [])])
        if (who) expect(people).toContain(who);
    for (const id of [story.days.ends, story.quit])
      expect(story.endings.map((e) => e.id)).toContain(id);
    for (const s of story.spots) expect(getPlace(s.placeKey), s.id).toBeTruthy();
  });

  it("uses every id once, and has an ordinary last case for everybody", () => {
    const ids = [...story.steps, ...story.events, ...(story.turns ?? [])].map((x) => x.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    for (const p of story.people) expect(p.front.at(-1)!.when, p.id).toBeUndefined();
    for (const e of story.endings) expect(e.pay.at(-1)!.when, e.id).toBeUndefined();
    expect(story.goal.at(-1)!.when).toBeUndefined();
  });

  it("gets through six hundred campaigns of doing whatever comes to hand", () => {
    const ended = new Map<string, number>();
    const seenSteps = new Set<string>();
    const seenEvents = new Set<string>();
    for (let seed = 1; seed <= 600; seed++) {
      const rng = seededRng(seed);
      const pick = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)]!;
      const luck = 0.25 + rng() * 0.6;
      const moves: StoryMove[] = [{ missionId: story.id, day: 1 }];
      let today = 1;
      const now = () => storyNow(story, moves, today);
      const add = (m: Omit<StoryMove, "missionId" | "day">) =>
        moves.push({ missionId: story.id, day: today, ...m });
      let at = now();
      // Worked out once a turn: six hundred campaigns are a lot of turns.
      for (let turn = 0; !at.over; turn++, at = now()) {
        if (turn >= 400) throw new Error(`seed ${seed} never ended`);
        // Somewhere open to them that has something in it, on every day there is.
        const worth = story.spots.filter((s) => worthGoing(story, at, s));
        const lead = nextLead(story, at, { placeKey: "nowhere" });
        if (!at.shut.size && !worth.length && !lead)
          throw new Error(`seed ${seed}: nothing left to do, ${[...at.flags.keys()].join(" ")}`);
        const spot = pick(worth.length ? worth : story.spots.filter((s) => spotOpen(s, at)));
        const here = { placeKey: spot.placeKey };
        const { next } = eventsHere(story, at, here);
        if (next) {
          seenEvents.add(next.id);
          add({ seen: [next.id] });
          const fight = next.fight ?? (rng() < 0.3 ? next.threat && next.id : undefined);
          if (fight && story.fights.some((f) => f.id === fight)) {
            const won = rng() < luck;
            const who = story.fights.find((f) => f.id === fight)!.who.map((w) => w.who);
            const calm = !won && rng() < 0.3;
            const left = !won && !calm && rng() < 0.3;
            const about = planOf(story, fight, now())?.goal;
            const met = won && rng() < 0.7;
            add({
              fight: {
                id: fight,
                ending: won ? "won" : calm ? "calm" : left ? "left" : "lost",
                ...(about &&
                  !calm && {
                    goal: {
                      now: met || (won && about.kind === "boss") ? "met" : "missed",
                      ...(won && about.broke && rng() < 0.3 && { broke: true as const }),
                      ...(about.guard && rng() < 0.3 && { hurt: true as const }),
                    },
                  }),
              },
              ...(won && { out: who }),
            });
          }
          continue;
        }
        const steps = stepsHere(story, at, here).filter((s) => !s.final || rng() < 0.04);
        if (!steps.length || rng() < 0.2) {
          if (rng() < 0.12) today++;
          continue;
        }
        const step = pick(steps);
        const worked = !step.roll || rng() < luck;
        if (worked || step.miss?.gets) seenSteps.add(step.id);
        if (worked || step.miss?.gets)
          add({
            did: [step.id],
            ...(!worked && { missed: [step.id], ...(step.miss?.sets && { sets: step.miss.sets }) }),
            ...(step.ends && { ended: step.ends }),
          });
        else add({ missed: [step.id], ...(step.miss?.sets && { sets: step.miss.sets }) });
      }
      ended.set(at.over!.id, (ended.get(at.over!.id) ?? 0) + 1);
      expect(
        at.over!.after.some((a) => holds(a.when, at)),
        at.over!.id,
      ).toBe(true);
      expect(payFor(at.over!, at, story.pays).amount).toBeGreaterThanOrEqual(0);
    }
    // Everything written can be come across, and no one ending is where it all goes.
    const missed = (all: { id: string }[], seen: Set<string>) =>
      all.map((x) => x.id).filter((id) => !seen.has(id));
    expect(missed(story.steps, seenSteps)).toEqual([]);
    expect(missed(story.events, seenEvents)).toEqual([]);
    if (process.env["SEE_ENDS"]) console.log(story.id, Object.fromEntries(ended));
    for (const n of ended.values()) expect(n).toBeLessThan(300);
    expect(ended.size).toBeGreaterThan(3);
  }, 20_000);

  it("can be told nothing from somewhere that has nothing to do with it", () => {
    const now = storyNow(story, [{ missionId: story.id, day: 1 }], 1);
    expect(stepsHere(story, now, { placeKey: "nowhere" })).toEqual([]);
    expect(peopleHere(story, now, { placeKey: "nowhere" })).toEqual({ here: [], phone: [] });
    expect(story.people.filter((p) => whereIs(p, now) === "with")).toEqual([]);
  });

  it("is a job like any other to the rest of the game", () => {
    const mission = getMission(story.id);
    expect(mission.story).toBe(story.id);
    expect(mission.reward?.eurobucksPerHead).toBe(story.pays);
    expect(mission.offer?.placeKey).toBeTruthy();
  });
});

it("is offered once, and only to somebody with a job or two behind them", () => {
  const first = STORIES[0]!;
  const ready = { jobs: first.from.jobs, reputation: first.from.reputation };
  expect(nextStory(ready, [])?.id).toBe(first.id);
  expect(nextStory({ ...ready, jobs: 0 }, [])).toBeNull();
  expect(
    nextStory(
      ready,
      STORIES.map((s) => s.id),
    ),
  ).toBeNull();
});
