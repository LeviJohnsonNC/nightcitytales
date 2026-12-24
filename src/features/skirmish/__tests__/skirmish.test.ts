import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { seededRng } from "@/engine";
import {
  act,
  clubFloor,
  lateFoe,
  refusal,
  setupOf,
  SKIRMISH,
  shotOdds,
  standing,
  startSkirmish,
  youIn,
  type SetupId,
  type Skirmish,
  type SkirmishAction,
} from "@/engine/skirmish";
import { CASTER_HEIGHT } from "@/features/play/courtyard/lampShadow";
import { FIGHT_PARTS, FULL_SHEETS } from "@/features/play/people/peopleSheet";
import { partsOf } from "@/features/play/people/appearance";
import { heldBy, kindOf, lookOf, nameOf } from "../skirmishCast";
import { wordsFor } from "../skirmishWords";
import { SOUNDS, type SkirmishSound } from "../sound/skirmishSound";
import { Director } from "../stage/director";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "music.mp3" } }));

const quiet = { play: () => {} } as unknown as SkirmishSound;

describe("the files a fight needs", () => {
  it("has every take of every sound, and none that nothing plays", () => {
    const wanted = Object.entries(SOUNDS).flatMap(([name, n]) =>
      n > 1 ? Array.from({ length: n }, (_, i) => `${name}-${i + 1}.mp3`) : [`${name}.mp3`],
    );
    expect(readdirSync("public/audio/skirmish").sort()).toEqual(wanted.sort());
  });
  it("has the fight drawings for everything people are made of", () => {
    for (const part of FIGHT_PARTS)
      for (const file of [`${part}.fight.webp`, `${part}.fight.made.webp`])
        expect(existsSync(`${FULL_SHEETS}/${file}`), file).toBe(true);
  });
  it("draws nobody out of parts that have no fight drawings", () => {
    const has = new Set<string>(FIGHT_PARTS);
    const s = startSkirmish(clubFloor(), "bad_night", seededRng(1));
    const late = setupOf("bad_night").second!.foes.map((role, i) => lateFoe(role, i));
    for (const f of [...Object.values(s.fighters), ...late])
      for (const kind of f.guns.length ? f.guns.map(kindOf) : [heldBy(f)])
        for (const part of partsOf(lookOf(f.role), kind))
          expect(has.has(part), `${f.role} ${part}`).toBe(true);
  });
  it("counts as tall only what the board draws tall", () => {
    for (const kind of SKIRMISH.tall)
      if (CASTER_HEIGHT[kind])
        expect(CASTER_HEIGHT[kind]!.height, kind).toBeGreaterThanOrEqual(1.5);
  });
});

describe("the director", () => {
  /** Runs a stage as a browser would, without waiting for one. */
  function run(setup: SetupId, seed: number) {
    const rng = seededRng(seed);
    let s: Skirmish = startSkirmish(clubFloor(), setup, rng);
    const director = new Director(
      s,
      () => null,
      quiet,
      () => false,
    );
    let now = performance.now();
    const size = { width: 1200, height: 800 };
    const spots: number[] = [];
    const choose = (): SkirmishAction => {
      const you = youIn(s);
      const target = standing(s, "them")
        .map((f) => ({ f, odds: shotOdds(s, you, f) }))
        .filter((t) => t.odds)
        .sort((a, b) => b.odds!.tenths - a.odds!.tenths)[0];
      const tries: SkirmishAction[] = [
        ...standing(s, "them").map((f) => ({ kind: "takedown", targetId: f.id }) as const),
        ...(seed % 2 ? [{ kind: "boost" } as const] : []),
        ...(target ? [{ kind: "throw", at: target.f.tile } as const] : []),
        ...(target ? [{ kind: "shoot", targetId: target.f.id } as const] : []),
        { kind: "reload" },
        { kind: "watch" },
        { kind: "end" },
      ];
      return tries.find((a) => !refusal(s, a))!;
    };
    return {
      get state() {
        return s;
      },
      director,
      spots,
      async next() {
        const { state, events } = act(s, choose(), rng);
        const played = director.play(events, state);
        let done = false;
        void played.then(() => (done = true));
        const started = now;
        while (!done) {
          for (const person of Object.values(director.frame((now += 40), size).people))
            spots.push(person.at.x, person.at.y);
          await Promise.resolve();
          if (now - started > 60_000) throw new Error("a beat that never ends");
        }
        s = state;
        return { ms: now - started, events };
      },
    };
  }
  it("finishes every beat, and leaves the picture agreeing with the fight", async () => {
    for (const setup of ["standard", "bad_night"] as const)
      for (const seed of [2, 3, 5]) {
        const fight = run(setup, seed);
        for (let i = 0; i < 60 && !fight.state.outcome; i++) {
          await fight.next();
          const { told } = fight.director;
          const facts = (x: Skirmish) =>
            Object.values(x.fighters).map((f) => [f.id, f.hp, f.down, f.tile, f.loaded]);
          expect(facts(told)).toEqual(facts(fight.state));
          expect(told.cover).toEqual(fight.state.cover);
          expect(told.actions).toBe(fight.state.actions);
        }
        expect(fight.state.outcome).not.toBeNull();
        expect(fight.spots.every(Number.isFinite)).toBe(true);
      }
  }, 20_000);
  it("takes about as long over a shot as a held breath, and over their turn as a few", async () => {
    const fight = run("standard", 4);
    for (let i = 0; i < 30 && !fight.state.outcome; i++) {
      const { ms, events } = await fight.next();
      const theirs = events.some((e) => e.type === "turn");
      if (!theirs && events[0]?.type === "shot") expect(ms).toBeLessThan(3500);
      expect(ms).toBeLessThan(18_000);
    }
  });
});

describe("the words", () => {
  it("say what happened to everybody, by name", () => {
    const rng = seededRng(9);
    let s = startSkirmish(clubFloor(), "standard", rng);
    const said: string[] = [];
    for (let i = 0; i < 40 && !s.outcome; i++) {
      const foe = standing(s, "them")[0]!;
      const shoot: SkirmishAction = { kind: "shoot", targetId: foe.id };
      const next = act(s, refusal(s, shoot) ? { kind: "end" } : shoot, rng);
      said.push(...wordsFor(next.events, next.state));
      s = next.state;
    }
    const all = said.join("\n");
    expect(all).not.toMatch(/undefined|NaN|foe_|late_/);
    expect(all).toContain(nameOf({ id: "foe_1", role: "rusher" }));
  });
});
