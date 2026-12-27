import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { seededRng, tilesFor } from "@/engine";
import {
  act,
  blastArea,
  CHARACTERS,
  plans,
  refusal,
  SETUPS,
  setupOf,
  standing,
  startSkirmish,
  youIn,
  type Skirmish,
} from "@/engine/skirmish";
import { anything } from "@/engine/skirmish/__tests__/fixtures";
import { FIGURE_PARTS } from "@/features/play/people/figureParts";
import { CUTS } from "../figures/gore";
import { CAST, nameOf, wardrobeOf } from "../skirmishCast";
import { gearOf, kitOf, nextRank, roleWords } from "../skirmishGear";
import { gearAction, lookAt, luckOn, shotAt, wouldDo, type Pointing } from "../skirmishModel";
import { FLOORS, PLACES, fightsAt, fightWords } from "../skirmishPlaces";
import { ailing, intentOf, inWords, wordsFor } from "../skirmishWords";
import type { SkirmishSound } from "../sound/skirmishSound";
import { Director } from "../stage/director";
import { tornBy, type Cause } from "../stage/torn";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "music.mp3" } }));

const begin = (who: (typeof CHARACTERS)[number], seed = 7) =>
  startSkirmish("club", seededRng(seed), who);
const nowhere: Pointing = {
  mode: "move",
  tile: null,
  person: null,
  thing: null,
  way: "body",
  how: null,
  rig: null,
  what: null,
  item: null,
  round: null,
  luck: 0,
};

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
      for (const id of kitOf(begin(who))) {
        const s = begin(who);
        const gear = gearOf(s, id);
        expect(gear.does, who).toBeTruthy();
        expect(gear.cost).toMatch(/free|action|turn/i);
        expect(!!gear.why, who).toBe(gear.can.length === 0);
        const spent = gearOf({ ...s, chrome: {}, special: 0 }, id);
        expect(spent.why, who).toBeTruthy();
      }
  });
  it("only ever offers what the engine would let them do", () => {
    for (const who of CHARACTERS) {
      const rng = seededRng(4);
      let s = begin(who, 4);
      for (let i = 0; i < 25 && !s.outcome; i++) {
        for (const id of kitOf(s)) {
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

describe("what a grenade would catch", () => {
  it("says so when somebody in it has no part in the fight", () => {
    const s = begin("solo");
    const you = youIn(s).tile;
    const [first, second, third] = standing(s, "them");
    const near = (col: number) => ({ col: you.col + col, row: you.row });
    const spots = [2, 3, -2, -3].map(near).filter((tile) => {
      const caught = blastArea(s, tile).people;
      return !caught.length && !refusal(s, { kind: "throw", at: tile });
    });
    const at = spots[0]!;
    const over = (who: typeof first, side: "them" | "nobody") => {
      Object.assign(who!, { side, tile: at });
    };
    const says = () => wouldDo(s, { ...nowhere, mode: "throw", tile: at }, null);
    expect(says()).toEqual(["Catches nobody"]);
    over(first, "them");
    expect(says()).toEqual(["Catches 1"]);
    over(second, "nobody");
    expect(says()).toEqual(["Catches 1", "Catches 1 who isn’t fighting you"]);
    over(third, "nobody");
    expect(says()).toEqual(["Catches 1", "Catches 2 who aren’t fighting you"]);
  });
});

const BROKEN = /undefined|NaN|null|foe_|late_|officer_|turret_|\[object/;

describe("the director, with every piece of kit there is", () => {
  const quiet = { play: () => {}, rush: () => {} } as unknown as SkirmishSound;
  it.each(CHARACTERS)(
    "tells whatever %s does, and ends where the fight did",
    async (who) => {
      const nth = CHARACTERS.indexOf(who);
      for (const setup of [SETUPS[nth % SETUPS.length]!]) {
        const rng = seededRng(nth + 11);
        let s: Skirmish = startSkirmish(setup, rng, who);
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

describe("where a fight can be had", () => {
  it("has a painting, a first fight and a harder one for each place", () => {
    expect(new Set(FLOORS.map((f) => PLACES[f].name)).size).toBe(FLOORS.length);
    for (const floor of FLOORS) {
      expect(existsSync(`public${PLACES[floor].picture}`), floor).toBe(true);
      const names = fightsAt(floor).map((id) => fightWords(id).name);
      expect(names.slice(0, 2)).toEqual(["One team", "A bad night"]);
      expect(names.length).toBeGreaterThan(2);
      expect(new Set(names).size).toBe(names.length);
      for (const id of fightsAt(floor)) expect(fightWords(id).words).not.toMatch(BROKEN);
    }
  });
  it("sends people who look like nobody else there", () => {
    for (const setup of SETUPS) {
      const { foes, waves, mate, guard } = setupOf(setup);
      const sent = [
        ...new Set([...foes, ...waves.flatMap((w) => w.foes), ...[mate ?? [], guard ?? []].flat()]),
      ];
      const worn = sent.map((who) => JSON.stringify(CAST[who].look));
      expect(new Set(worn).size, setup).toBe(sent.length);
    }
  });
});

describe("the words", () => {
  it("say what each of the harder ones is about to do", () => {
    const said = new Set<string>();
    for (const setup of SETUPS)
      for (const seed of [1, 2, 3]) {
        const rng = seededRng(seed);
        let s = startSkirmish(setup, rng, "nomad");
        s.fighters["you"] = { ...youIn(s), hp: 400, hpMax: 400 };
        for (let i = 0; i < 14 && !s.outcome; i++) {
          for (const plan of plans(s)) {
            const words = intentOf(plan, s);
            expect(words).not.toMatch(BROKEN);
            said.add(words);
          }
          s = act(s, i % 3 ? anything(s, rng) : { kind: "end" }, rng).state;
        }
      }
    const all = [...said].join("\n");
    for (const words of [/lines you up/i, /empties your gun/i, /too hot/i])
      expect(all).toMatch(words);
  });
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

describe("Luck, hiding and talking on the screen", () => {
  const aimed = (s: Skirmish, more: Partial<Pointing> = {}): Pointing => ({
    ...nowhere,
    mode: "aim",
    person: standing(s, "them").find((f) => !refusal(s, { kind: "shoot", targetId: f.id }))!.id,
    ...more,
  });
  it("offers Luck only as far as there is some and it does any good", () => {
    const s = { ...begin("solo"), luck: 9 };
    const at = aimed(s);
    const foe = s.fighters[at.person!]!;
    const { most, left, adds } = luckOn(s, at, null)!;
    const plain = shotAt(s, foe, "body")!.odds!.tenths;
    expect(left).toBe(9);
    expect(most).toBe(Math.min(9, 10 - plain));
    expect(adds).toBe(0);
    if (most) expect(luckOn(s, { ...at, luck: 1 }, null)!.adds).toBe(1);
    expect(luckOn({ ...s, luck: 0 }, at, null)!.most).toBe(0);
    expect(luckOn(s, nowhere, null)).toBeNull();
  });
  it("says what a square would do for somebody who wants to be out of sight", () => {
    let hides = 0,
      given = 0;
    const s = { ...begin("solo"), quiet: 3 };
    for (const tile of tilesFor(s.arena)) {
      const look = lookAt(s, { ...nowhere, tile }).going;
      if (look?.hides) {
        hides++;
        const there = act(s, { kind: "move", to: tile }, seededRng(1)).state;
        expect(refusal(there, { kind: "hide" })).toBeNull();
      }
      const gone = { ...s, hidden: { at: youIn(s).tile } };
      const after = lookAt(gone, { ...nowhere, tile }).going;
      expect(after?.hides ?? false).toBe(false);
      if (after?.given) given++;
    }
    expect(hides).toBeGreaterThan(0);
    expect(given).toBeGreaterThan(0);
  });
  it("has the talking button only once somebody would listen", () => {
    const s = begin("solo");
    expect(kitOf(s)).not.toContain("talk");
    const [last, ...rest] = standing(s, "them");
    const fighters = { ...s.fighters };
    for (const f of rest) fighters[f.id] = { ...f, down: true, hp: 0 };
    const alone = { ...s, setup: null, fighters };
    expect(kitOf(alone)).toContain("talk");
    const at = { ...nowhere, mode: "talk" as const, person: last!.id, luck: 1 };
    expect(luckOn(alone, at, gearOf(alone, "talk"))).not.toBeNull();
  });
  it("says what a Role does at the Rank they have, and what the next one adds", () => {
    expect(roleWords("lawman", 10).does).not.toBe(roleWords("lawman", 4).does);
    for (const who of CHARACTERS) {
      expect(nextRank(who, 4), who).toMatch(/^At Rank \d+: ./);
      expect(nextRank(who, 10), who).toBeNull();
    }
  });
});
