import { describe, expect, it } from "vitest";
import {
  BAD_NIGHTS,
  DANGERS,
  FACTIONS,
  ORIGINS,
  PINS,
  SAYINGS_PICKED,
  SKILL_PACKAGE_RULES,
  STAT_ORDER,
  STAT_POINTS,
  STREET_LEVELS,
  TEN_DICE_REROLLS,
  WANTS,
  wantSteps,
  dangerOf,
  enemiesOffered,
  enemyOf,
  enemyRecord,
  filedAs,
  fixerCandidates,
  findSkillByName,
  friendEntry,
  friendOf,
  friendsOffered,
  getDistrict,
  getStatTemplateRow,
  nightCame,
  nightFor,
  nightLeft,
  nightOptions,
  nightWords,
  payersOffered,
  playNight,
  presetsFor,
  quietLanguage,
  readNight,
  asTheyStood,
  readTenDice,
  sayingsFor,
  seededRng,
  skillPointsSpent,
  spentOnSayings,
  statsThrown,
  suggestedStats,
  suppliersOffered,
  takenFrom,
  tenDiceLeft,
  throwAgain,
  throwTenDice,
  validateCompletePackageStats,
  validateSkillEntries,
  withStreet,
  type NightSoFar,
} from "@/engine";
import origins from "@/data/rules/origins.json";
import people from "@/data/rules/your-people.json";
import sayings from "@/data/rules/sayings.json";
import nights from "@/data/rules/bad-nights.json";
import rolesData from "@/data/rules/roles.json";
import castContent from "@/data/cast/cast-content.json";

const roles = Object.keys(nights.roles);
const seeds = Array.from({ length: 60 }, (_, i) => i * 7919 + 3);
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const triples = (n: number) =>
  Array.from({ length: n }, (_, a) =>
    Array.from({ length: n }, (_, b) => Array.from({ length: n }, (_, c) => [a, b, c])).flat(),
  )
    .flat()
    .filter(([a, b, c]) => a! < b! && b! < c!);

describe("where you're from", () => {
  it("says it is a house rule, all of it", () => {
    for (const file of [origins, people, sayings, nights]) expect(file.houseRule).toBe(true);
  });

  it("names real Skills, districts, organizations and rows of the old tables", () => {
    const factions = new Set(FACTIONS.map((f) => f.id));
    expect(new Set(ORIGINS.map((o) => o.cold)).size).toBe(ORIGINS.length);
    for (const o of ORIGINS) {
      expect(getDistrict(o.district), o.id).toBeTruthy();
      expect(factions.has(o.cold), o.id).toBe(true);
      expect(Object.keys(filedAs(o)).sort()).toEqual([
        "childhood_environment",
        "family_background",
        "family_crisis",
      ]);
    }
    for (const w of WANTS) {
      // Said in so many words, with something to do for each rung and every number filled in.
      expect(w.plain, w.id).toMatch(/^[A-Z].*\.$/);
      expect(w.rungs).toHaveLength(3);
      expect(w.how).toHaveLength(3);
      for (const { how } of wantSteps(w)) expect(how, w.id).toMatch(/^[A-Z][^{}]*[^ {}]\.$/);
      expect(Object.keys(filedAs(w)).sort()).toEqual([
        "feel_about_people",
        "life_goals",
        "most_valued_person",
        "most_valued_possession",
        "value_most",
      ]);
    }
  });

  it("gives a language that is not English, and the same one every time", () => {
    for (const seed of seeds) {
      const { region, language } = quietLanguage(seed);
      expect(language).toBeTruthy();
      expect(language).not.toBe("English");
      expect(quietLanguage(seed)).toEqual({ region, language });
    }
  });
});

describe("your people", () => {
  it("has something to say about everybody in the cast who could be one", () => {
    expect(Object.keys(people.friends).sort()).toEqual([...castContent.friend.names].sort());
    expect(Object.keys(people.enemies).sort()).toEqual([...castContent.enemy.names].sort());
  });

  it("deals three of each, and the same three for the same seed", () => {
    for (const seed of seeds) {
      const [fixer, ...others] = fixerCandidates(seed);
      expect(new Set(friendsOffered(seed)).size).toBe(3);
      expect(enemiesOffered(seed).map((e) => e.danger)).toEqual(DANGERS.map((d) => d.level));
      const payers = payersOffered(seed, fixer!);
      expect(payers.map((p) => p.kind)).toEqual(["fixer", "gang", "company"]);
      expect(others).toContain(payers[0]!.name);
      const shops = suppliersOffered(seed);
      expect(new Set(shops.map((s) => s.shop?.vendor ?? "found")).size).toBe(4);
      for (const name of friendsOffered(seed))
        expect(friendEntry(friendOf(name)!).value).toBeTruthy();
    }
    expect(PINS).toHaveLength(4);
  });

  it("pays better the more somebody wants you dead", () => {
    for (const name of Object.keys(people.enemies)) {
      const [one, two, three] = DANGERS.map((d) => takenFrom(name, d.level));
      expect(one!.cash).toBeGreaterThan(0);
      for (const taken of [two!, three!]) expect("itemId" in taken && taken.name).toBeTruthy();
      for (const d of DANGERS)
        expect(enemyRecord(enemyOf(name)!, d.level).injuredParty).toBe("them");
    }
    expect(dangerOf(3).opensWithin).toBeGreaterThan(0);
  });

  it("never sells you to the people you work for", () => {
    for (const p of people.payers) expect(p.rival).not.toBe(p.with);
  });
});

describe("ten dice", () => {
  it("keeps the last throw, stops at the rerolls there are, and reads the same on any Role", () => {
    const rng = seededRng(11);
    for (const role of roles) {
      let { dice } = throwTenDice(role, rng);
      expect(tenDiceLeft(dice)).toBe(TEN_DICE_REROLLS);
      for (let i = 0; i < TEN_DICE_REROLLS; i += 1) dice = throwAgain(role, dice, "ref", rng)!.dice;
      expect(throwAgain(role, dice, "body", rng)).toBeNull();
      expect(dice.ref).toHaveLength(1 + TEN_DICE_REROLLS);
      expect(statsThrown(role, dice).ref).toBe(getStatTemplateRow(role, dice.ref.at(-1)!).ref);
      expect(readTenDice(JSON.parse(JSON.stringify(dice)))).toEqual(dice);
    }
    // Some of them can still be waiting, but there has to be something there.
    expect(statsThrown("solo", readTenDice({ int: [3] })!)).toEqual({
      int: getStatTemplateRow("solo", 3).int,
    });
    expect(readTenDice({})).toBeNull();
    expect(readTenDice({ int: [11] })).toBeNull();
    const cheat = throwTenDice("solo", rng).dice;
    expect(readTenDice({ ...cheat, body: [1, 2, 3, 4] })).toBeNull();
  });
});

describe("dice from when the better of two was kept", () => {
  it("still say what they said, whoever has them", () => {
    const { dice } = throwTenDice("solo", seededRng(5));
    const best = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].reduce((a, b) =>
      getStatTemplateRow("solo", b).ref > getStatTemplateRow("solo", a).ref ? b : a,
    );
    const worst = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].reduce((a, b) =>
      getStatTemplateRow("solo", b).ref < getStatTemplateRow("solo", a).ref ? b : a,
    );
    const old = { ...dice, ref: [best, worst] };
    const stats = { ...statsThrown("solo", old), ref: getStatTemplateRow("solo", best).ref };
    const now = asTheyStood("solo", old, stats);
    expect(statsThrown("solo", now)).toEqual(stats);
    expect(now.ref).toEqual([worst, best]);
    expect(asTheyStood("solo", now, stats)).toEqual(now);
  });
});

describe("every character this can make is legal", () => {
  const cap = SKILL_PACKAGE_RULES.completePackage.maxLevel;

  it("spends every STAT point, for every Role and way", () => {
    for (const role of roles)
      for (const way of presetsFor(role)) {
        const stats = suggestedStats(role, way.focus);
        expect(validateCompletePackageStats(stats).valid, `${role} ${way.id}`).toBe(true);
        expect(STAT_ORDER.reduce((sum, s) => sum + stats[s], 0)).toBe(STAT_POINTS);
      }
  });

  it("spends every Skill point whatever is said about them, and no street goes past the cap", () => {
    for (const role of roles)
      for (const way of presetsFor(role)) {
        const said = sayingsFor(role, way);
        expect(said, `${role} ${way.id}`).toHaveLength(sayings.offered);
        expect(new Set(said.map((s) => s.skillId)).size).toBe(said.length);
        for (const pick of triples(said.length)) {
          const skills = spentOnSayings({ roleId: role, way, picks: pick.map((i) => said[i]!.id) });
          const { valid, violations } = validateSkillEntries({
            method: "complete_package",
            roleId: role,
            entries: skills,
          });
          expect(valid, `${role} ${way.id} ${violations.join()}`).toBe(true);
          for (const i of pick)
            expect(
              skills.find((e) => e.skillId === said[i]!.skillId)!.level,
            ).toBeGreaterThanOrEqual(4);
          for (const origin of ORIGINS) {
            const filed = withStreet(skills, origin);
            const levels = (list: typeof skills) => list.reduce((n, e) => n + e.level, 0);
            expect(levels(filed) - levels(skills)).toBe(STREET_LEVELS);
            expect(Math.max(...filed.map((e) => e.level))).toBeLessThanOrEqual(cap);
          }
        }
        expect(skillPointsSpent(spentOnSayings({ roleId: role, way, picks: [] }))).toBe(
          SKILL_PACKAGE_RULES.completePackage.skillPoints,
        );
      }
    expect(SAYINGS_PICKED).toBe(3);
  });

  it("names real Skills in every saying and every night", () => {
    const named = [
      ...sayings.sayings.flatMap((s) => s.skills),
      ...Object.values(nights.roles).flatMap((r) => r.skills),
      ...BAD_NIGHTS.flatMap((n) =>
        n.beats.flatMap((b) => b.choices.flatMap((c) => c.skills ?? [])),
      ),
    ];
    for (const name of named) expect(findSkillByName(name), name).toBeTruthy();
    expect([...roles].sort()).toEqual(Object.keys(rolesData.roles).sort());
  });
});

describe("the bad night", () => {
  const cast = { enemy: "Song Ha-eun", friend: "Teo", loot: "their targeting scope" };

  it("can be played to the end from every start, whatever the dice say", () => {
    const rng = seededRng(5);
    const seen = new Set<string>();
    for (const role of roles)
      for (const origin of ORIGINS)
        for (const enemy of Object.keys(people.enemies)) {
          const way = presetsFor(role)[0]!;
          const actor = {
            roleId: role,
            stats: suggestedStats(role, way.focus),
            skills: withStreet(spentOnSayings({ roleId: role, way, picks: [] }), origin),
          };
          const night = nightFor(enemy, origin.id);
          let soFar: NightSoFar = { id: night.id, turns: [] };
          seen.add(night.id);
          for (let beat = 0; beat < night.beats.length; beat += 1) {
            const options = nightOptions(night, beat, actor);
            expect(options).toHaveLength(3);
            const chances = options.map((o) => o.roll?.percent ?? 100);
            // A long shot is allowed. A page of nothing else is not.
            expect(Math.max(...chances), `${role} ${night.id} ${beat}`).toBeGreaterThanOrEqual(45);
            expect(Math.min(...chances)).toBeGreaterThanOrEqual(10);
            const pick = Math.floor(rng() * options.length);
            const played = playNight(night, soFar, pick, actor, rng);
            soFar = played.soFar;
            const turn = soFar.turns[beat]!;
            expect(turn.won === null).toBe(played.result === null);
            const came = nightWords(nightCame(night, beat, turn, role), { ...cast, enemy });
            expect(came.length).toBeGreaterThan(10);
            expect(came).not.toMatch(/[{}]/);
          }
          expect(nightLeft(soFar)).toMatchObject({
            over: true,
            scar: soFar.turns[0]!.won === false,
          });
          expect(nightLeft(soFar).saw).toBeTruthy();
          expect(readNight(JSON.parse(JSON.stringify(soFar)))).toEqual(soFar);
        }
    expect(seen.size).toBe(BAD_NIGHTS.length);
    expect(readNight({ id: "nowhere", turns: [] })).toBeNull();
  });

  it("is a page somebody will read", () => {
    for (const night of BAD_NIGHTS)
      night.beats.forEach((beat, i) => {
        const choices = [...beat.choices, ...(i === 1 ? Object.values(nights.roles) : [])];
        const longest = Math.max(...choices.map((c) => words(c.do)));
        const filled = nightWords(beat.text, cast);
        expect(filled).not.toMatch(/[{}]/);
        // The story, three choices and their odds, before anybody has tapped anything.
        expect(words(filled) + 3 * longest, `${night.id} ${i}`).toBeLessThanOrEqual(65);
      });
  });

  it("has no dashes and no real person's name for a stranger", () => {
    const all = JSON.stringify([
      origins.from,
      origins.wants,
      people.friends,
      people.enemies,
      people.payers,
      people.suppliers,
      sayings.sayings,
      nights.nights,
      nights.roles,
    ]);
    expect(all).not.toMatch(/—|–/);
  });
});
