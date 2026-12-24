import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { seededRng } from "@/engine";
import {
  act,
  CHARACTERS,
  clubFloor,
  plans,
  refusal,
  SETUPS,
  standing,
  startSkirmish,
  youIn,
  type Skirmish,
} from "@/engine/skirmish";
import { anything } from "@/engine/skirmish/__tests__/fixtures";
import { FIGURE_PARTS } from "@/features/play/people/figureParts";
import { CUTS } from "../figures/gore";
import { CAST, nameOf, wardrobeOf } from "../skirmishCast";
import { gearOf } from "../skirmishGear";
import { gearAction, wouldDo, type Pointing } from "../skirmishModel";
import { ailing, intentOf, inWords, wordsFor } from "../skirmishWords";
import type { SkirmishSound } from "../sound/skirmishSound";
import { Director } from "../stage/director";
import { tornBy, type Cause } from "../stage/torn";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "music.mp3" } }));

const begin = (who: (typeof CHARACTERS)[number], seed = 7) =>
  startSkirmish(clubFloor(), "standard", seededRng(seed), who);
const nowhere: Pointing = { mode: "move", tile: null, person: null, way: "body", how: null };

describe("who the player can be", () => {
  it("has a face, a name and something to wear for each", () => {
    const names = CHARACTERS.map((who) => {
      for (const part of wardrobeOf(begin(who))) expect(FIGURE_PARTS, who).toContain(part);
      expect(existsSync(`public/images/people/skirmish/${who}.webp`), who).toBe(true);
      return CAST[who].name;
    });
    expect(new Set(names).size).toBe(CHARACTERS.length);
  });
  it("says what each button does, what it costs, and why it can't be pressed", () => {
    for (const who of CHARACTERS)
      for (const id of ["chrome", "role"] as const) {
        const s = begin(who);
        const gear = gearOf(s, id);
        expect(gear.does, who).toBeTruthy();
        expect(gear.cost).toMatch(/free|action|turn/i);
        expect(!!gear.why, who).toBe(gear.can.length === 0);
        const spent = gearOf({ ...s, chrome: 0, special: 0 }, id);
        expect(spent.why, who).toBeTruthy();
      }
  });
  it("only ever offers what the engine would let them do", () => {
    for (const who of CHARACTERS) {
      const rng = seededRng(4);
      let s = begin(who, 4);
      for (let i = 0; i < 25 && !s.outcome; i++) {
        for (const id of ["chrome", "role"] as const) {
          const gear = gearOf(s, id);
          for (const person of [null, ...standing(s, "them").map((f) => f.id)])
            for (const how of [null, ...gear.ways]) {
              const at = { ...nowhere, mode: id, person, how };
              const action = gearAction(gear, at);
              if (!action) continue;
              expect(refusal(s, action), `${who} ${id}`).toBeNull();
              for (const line of wouldDo(s, at, gear) ?? []) expect(line).not.toMatch(BROKEN);
            }
        }
        s = act(s, anything(s, rng), rng).state;
      }
    }
  });
});

const BROKEN = /undefined|NaN|null|foe_|late_|officer_|turret_|\[object/;

describe("the director, with every piece of kit there is", () => {
  const quiet = { play: () => {} } as unknown as SkirmishSound;
  it.each(CHARACTERS)(
    "tells whatever %s does, and ends where the fight did",
    async (who) => {
      const nth = CHARACTERS.indexOf(who);
      for (const setup of [SETUPS[nth % SETUPS.length]!]) {
        const rng = seededRng(nth + 11);
        let s: Skirmish = startSkirmish(clubFloor(), setup, rng, who);
        const director = new Director(
          s,
          () => null,
          quiet,
          () => false,
        );
        const size = { width: 1200, height: 800 };
        let now = performance.now();
        for (let i = 0; i < 30 && !s.outcome; i++) {
          const action = anything(s, rng);
          const { state, events } = act(s, action, rng);
          for (const line of wordsFor(events, state)) expect(line).not.toMatch(BROKEN);
          let done = false;
          void director.play(events, state).then(() => (done = true));
          const started = now;
          while (!done) {
            const { people } = director.frame((now += 100), size);
            for (const p of Object.values(people))
              if (!Number.isFinite(p.at.x + p.at.y))
                throw new Error(`${action.kind}: lost somebody`);
            await Promise.resolve();
            if (now - started > 60_000) throw new Error(`${action.kind} never ends`);
          }
          const facts = (x: Skirmish) =>
            Object.values(x.fighters).map((f) => [f.id, f.hp, f.down, f.tile, f.loaded]);
          expect(facts(director.told), action.kind).toEqual(facts(state));
          expect(director.told.cover, action.kind).toEqual(state.cover);
          s = state;
        }
      }
    },
    20_000,
  );
});

describe("what comes off somebody", () => {
  const of = (cause: Cause) => {
    const rng = seededRng(5);
    return Array.from({ length: 200 }, () => tornBy(cause, rng));
  };
  it("is only ever something there is a cut for", () => {
    for (const by of [
      ...([
        "heavyPistol",
        "smg",
        "shotgun",
        "rifle",
        "sniper",
        "sword",
        "claws",
        "launcher",
      ] as const),
      ...(["blast", "car", "hands", "turret"] as const),
    ])
      for (const how of ["body", "head", "arm", "leg", "burst"] as const)
        for (const t of of({ by, how, metres: 3 })) {
          for (const limb of t.limbs) expect(CUTS).toHaveProperty(limb);
          expect(new Set(t.limbs).size).toBe(t.limbs.length);
        }
  });
  it("is what was aimed at, always with a blade, and seldom with a stray round", () => {
    for (const t of of({ by: "sniper", how: "head" })) expect(t.burst).toBe(true);
    for (const t of of({ by: "shotgun", how: "leg" })) expect(t.limbs[0]).toMatch(/^leg[LR]$/);
    for (const t of of({ by: "claws" })) expect(t.limbs.length).toBeGreaterThan(0);
    const stray = of({ by: "smg" }).filter((t) => t.burst || t.limbs.length);
    expect(stray.length).toBeLessThan(40);
    for (const t of of({ by: "hands" })) expect(t).toEqual({ limbs: [], burst: false });
  });
});

describe("the words", () => {
  it("say who a plan is for, once it is not for the player", () => {
    const s = begin("netrunner");
    const plan = plans(s).find((p) => p.id === "foe_2")!;
    expect(intentOf({ ...plan, kind: "shoot", targetId: "you" }, s)).not.toContain("Saint");
    expect(intentOf({ ...plan, kind: "shoot", targetId: "foe_1" }, s)).toBe(
      `Shoots ${nameOf(s.fighters["foe_1"]!)}`,
    );
  });
  it("say everything the matter with somebody", () => {
    const f = begin("solo").fighters["foe_2"]!;
    expect(ailing(f)).toEqual([]);
    expect(
      ailing({ ...f, turned: true, trouble: "jammed", dazed: "blind", maimed: true, lame: true }),
    ).toEqual(["Yours", "Jammed", "Blind", "One arm", "Lame"]);
  });
  it("leave a name made of capitals alone", () => {
    expect([inWords("SMG"), inWords("Assault rifle")]).toEqual(["SMG", "assault rifle"]);
  });
});
