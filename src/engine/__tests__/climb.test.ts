/** What a job is worth, what that comes to, and which two cards it deals. Plain rows in. */
import { describe, expect, it } from "vitest";
import {
  CARD_IDS,
  COUNTED,
  TOP_RANK,
  attackEventData,
  cardOf,
  cardsTaken,
  climbOf,
  countLines,
  dealsTo,
  handOf,
  knownFor,
  isDue,
  ipAwardedEventData,
  markOf,
  pointsFor,
  seededRng,
  waysAsMade,
  waysOf,
  whatCounted,
  type ClimbRow,
  type Counted,
} from "@/engine";
import { cardTakenEventData, peopleRememberEventData, standoffEventData } from "../ledger";
import type { Memory } from "../memories";
import { presetsFor } from "../skillPresets";

let seq = 0;
const row = (type: string, data: unknown = {}, id = `r${seq + 1}`): ClimbRow => ({
  id,
  seq: (seq += 1),
  type,
  data,
});
const actor = (over: Record<string, unknown>) => ({
  ...{ entityId: "x", name: "Somebody", isPlayer: false, hp: 20, woundState: "none" },
  ...{ disposition: "present", side: "hostile" },
  ...over,
});
/** A fight in Life, ended. */
const fight = (won: boolean, ...others: object[]) =>
  row("encounter_ended", {
    encounterId: `f${seq}`,
    status: won ? "friendlies_won" : "friendlies_lost",
    origin: { source: { manifest: { scene: { anchor: "life-fight:n1" } } } },
    sceneResult: {
      version: 1,
      battlefield: "A bar",
      objects: [],
      actors: [
        actor({ entityId: "you", isPlayer: true, side: "friendly", hp: won ? 20 : 0 }),
        ...others,
      ],
    },
  });
const pal = (over: object = {}) =>
  actor({ entityId: "pal", name: "Pal", side: "friendly", ...over });
const shot = (weapon: string, melee = false) =>
  row(
    "attack",
    attackEventData({
      ...{ attacker: "V", target: "them", hit: true, margin: 1, playerAttack: true, weapon },
      attackStyle: melee ? "melee" : "ranged",
    } as never),
  );
const check = (skill: string, success = true, more: object = {}) =>
  row("skill_check", { skill_id: skill, success, ...more });
const START = () => row("mission_started");
const DONE = () => row("job_settled", { noticed: {} });
const count = (...rows: ClimbRow[]) => whatCounted({ rows, memories: rows, playerName: "V" });
const kinds = (...rows: ClimbRow[]) =>
  count(START(), ...rows, DONE()).kinds.filter((k) => k !== "clean");

describe("what a job is worth", () => {
  it("is twenty, and ten for each kind of thing, to fifty", () => {
    expect(pointsFor({ finished: true, kinds: [] })).toBe(20);
    expect(pointsFor({ finished: true, kinds: ["won", "won", "home"] })).toBe(40);
    expect(pointsFor({ finished: true, kinds: COUNTED })).toBe(50);
    expect(pointsFor({ finished: false, kinds: COUNTED })).toBe(10);
  });

  it("is always what the list adds up to", () => {
    for (let n = 0; n < 2 ** COUNTED.length; n += 1) {
      const some = COUNTED.filter((_, i) => n & (1 << i)) as Counted[];
      for (const finished of [true, false]) {
        const it = { finished, kinds: some };
        expect(countLines(it).reduce((sum, l) => sum + l.ip, 0)).toBe(pointsFor(it));
      }
    }
  });
});

describe("what counts", () => {
  it("is a fight that was won, and not one that was lost or called off", () => {
    expect(kinds(fight(true, actor({ hp: 0, disposition: "dead" })))).toEqual(["won"]);
    expect(kinds(fight(false, actor({})))).toEqual([]);
    expect(kinds(row("encounter_ended", { calledOff: true }))).toEqual([]);
  });

  it("is everybody home, and not when one of them didn't get up", () => {
    expect(kinds(fight(true, pal()))).toEqual(["won", "home"]);
    expect(kinds(fight(true, pal({ hp: 0, disposition: "dead" })))).toEqual(["won"]);
    expect(kinds(fight(true, pal()), fight(true, pal({ hp: 0 })))).toEqual(["won"]);
  });

  it("is an idea of their own that worked, before a fight or in the middle of a job", () => {
    const idea = (won: boolean) =>
      check("athletics", won, standoffEventData({ fight: "n1", move: "idea", n: 0 }));
    expect(kinds(idea(true))).toEqual(["idea"]);
    expect(kinds(idea(false))).toEqual([]);
  });

  it("is something hidden found out", () => {
    expect(kinds(row("truth_found"))).toEqual(["found"]);
    // What they were told when they took it is not something they found.
    expect(kinds(row("job_moved", { job: { learned: ["way:0"] } }))).toEqual([]);
  });

  it("is a word they kept, however long ago they gave it, and not one kept to them", () => {
    const said = (kind: Memory["kind"]) =>
      row(
        "people_remember",
        peopleRememberEventData({
          memories: [
            { id: "m1", who: "p", name: "P", at: "o3", day: 1, kind, fact: "Back by Friday." },
          ],
          changes: [],
          warmer: [],
        }),
      );
    const kept = row(
      "people_remember",
      peopleRememberEventData({
        memories: [],
        changes: [{ id: "m1", how: "kept", day: 2 }],
        warmer: [],
      }),
    );
    const words = (kind: Memory["kind"]) =>
      whatCounted({
        rows: [START(), kept, DONE()],
        memories: [said(kind), kept],
        playerName: "V",
      }).kinds.includes("word");
    expect(words("promise")).toBe(true);
    expect(words("fact")).toBe(false);
  });
});

describe("whether there is one to pay for", () => {
  it("is when a job has been settled since the last time, or they died on one", () => {
    const [start, done] = [START(), DONE()];
    const paid = row(
      "ip_awarded",
      ipAwardedEventData({ ip: 20, finished: true, kinds: [], day: 1 }),
    );
    expect(isDue([start], false)).toBe(false);
    expect(isDue([start, done], false)).toBe(true);
    expect(isDue([start, done, paid], false)).toBe(false);
    expect(isDue([start, done, paid], true)).toBe(false);
    expect(isDue([start, done, paid, START()], true)).toBe(true);
    expect(isDue([], true)).toBe(false);
  });
});

const award = (ip: number) =>
  row("ip_awarded", ipAwardedEventData({ ip, finished: true, kinds: [], day: 1 }));
const raise = (to: number) =>
  row("role_rank_raised", { ability_id: "operator", from_rank: to - 1, to_rank: to, cost: 0 });

describe("the climb", () => {
  it("comes at the marks, and past the top one is a card every so often", () => {
    expect(climbOf(4, []).next).toEqual({ rank: 5, from: 0, at: 20 });
    expect(climbOf(4, [award(20)]).due).toBe(5);
    expect(climbOf(4, [award(50), award(20)]).due).toBe(5);
    expect(climbOf(4, [award(50), award(30)]).due).toBe(6);
    const long = Array.from({ length: 13 }, () => award(50));
    expect(climbOf(4, long)).toMatchObject({ due: TOP_RANK, past: 1, next: { rank: 12 } });
  });

  it("goes on from their own Rank's mark for somebody who is ahead", () => {
    expect(climbOf(6, [award(30)])).toMatchObject({ due: 6, points: markOf(6) + 30 });
    expect(climbOf(9, [award(50)])).toMatchObject({ due: 9, next: { rank: 10 } });
  });
  it("counts from the day they got to the top, however far ahead they came to it", () => {
    const paid = [award(50), raise(10)];
    expect(climbOf(10, paid)).toMatchObject({ due: 10, past: 0, points: markOf(10) });
    expect(climbOf(10, [...paid, award(100), award(60)])).toMatchObject({ past: 1 });
    expect(climbOf(10, [award(100), award(60)])).toMatchObject({ began: 10, past: 1 });
  });
});

describe("how somebody goes about things", () => {
  it("is read off what they did", () => {
    const fights = () => [fight(true), fight(true)];
    expect(waysOf([...fights(), shot("Shotgun"), shot("Katana", true), shot("Shotgun")])[0]).toBe(
      "close",
    );
    expect(waysOf([...fights(), shot("Assault rifle"), shot("Heavy pistol")])[0]).toBe("far");
    expect(
      waysOf([...fights(), shot("Frag grenade"), shot("Heavy pistol"), shot("Frag grenade")])[0],
    ).toBe("blast");
    expect(waysOf([fight(true, pal()), fight(true, pal())])).toContain("company");
    expect(waysOf([check("persuasion"), check("trading"), check("stealth")])[0]).toBe("talk");
    expect(waysOf([check("stealth"), check("stealth"), check("persuasion")])[0]).toBe("unseen");
  });

  it("is what people say they do from Rank 8, and nobody says anything before that", () => {
    const rows = [fight(true), fight(true), shot("Assault rifle"), shot("Heavy pistol")];
    expect(knownFor(7, rows)).toBeNull();
    expect(knownFor(8, rows)).toMatch(/long way off/);
    expect(knownFor(10, [])).toBeNull();
  });

  it("says nothing on one night's evidence, or on rolls that failed", () => {
    expect(waysOf([fight(true)])).toEqual([]);
    expect(waysOf([check("stealth", false), check("stealth", false)])).toEqual([]);
  });

  it("falls back on the way they work, for every way there is to work as a Fixer", () => {
    const first = presetsFor("fixer").map((p) => waysAsMade("fixer", p.id)[0]);
    expect(new Set(first).size).toBeGreaterThan(1);
    expect(waysAsMade("fixer", null)).toHaveLength(6);
  });
});

describe("the deal", () => {
  const hand = (rank: number, rows: ClimbRow[], way: string | null = null) =>
    handOf({ roleId: "fixer", way, climb: climbOf(rank, rows), rows });
  const took = (rank: number, one: string, two: string) =>
    row("card_taken", cardTakenEventData({ rank, took: one, left: two } as never));

  it("gives back what was turned down past the top Rank, one pick at a time", () => {
    const rows: ClimbRow[] = [];
    const left: string[] = [];
    for (let rank = 5; rank <= 10; rank++) {
      rows.push(award(markOf(rank) - markOf(rank - 1)), raise(rank));
      const [deal] = hand(rank, rows).owed;
      expect(deal!.rank).toBe(rank);
      left.push(deal!.cards[1].id);
      rows.push(took(rank, deal!.cards[0].id, deal!.cards[1].id));
    }
    expect(hand(10, rows).owed).toEqual([]);
    rows.push(...Array.from({ length: 6 }, () => award(50)));
    const { owed, next } = hand(10, rows);
    expect(owed).toHaveLength(1);
    expect(next).toBeNull();
    expect(owed[0]!.rank).toBe(11);
    expect(owed[0]!.cards.map((c) => c.id)).toEqual(left.slice(0, 2));
    expect(owed[0]!.cards.every((c) => c.because === "back")).toBe(true);
    rows.push(took(11, left[1]!, left[0]!));
    // Turned down again, it goes to the bottom of the pile.
    const again = hand(10, rows).owed[0]!;
    expect(again.rank).toBe(12);
    expect(again.cards.map((c) => c.id)).toEqual(left.slice(2, 4));
  });

  it("has a Fixer's own card at five and seven, and never the same card twice", () => {
    for (const preset of [null, ...presetsFor("fixer").map((p) => p.id)]) {
      const rows = [award(50), raise(5), award(50), raise(6), award(50), award(10), raise(7)];
      const { owed, next } = hand(7, rows, preset);
      expect(owed.map((d) => d.rank)).toEqual([5, 6, 7]);
      expect(next!.rank).toBe(8);
      expect(owed[0]!.cards[0].id).toBe("within_reach");
      expect(owed[2]!.cards[0].id).toBe("made_calls");
      expect(owed[1]!.cards.every((c) => c.because !== "role")).toBe(true);
      const dealt = owed.flatMap((d) => d.cards.map((c) => c.id));
      expect(new Set(dealt).size).toBe(6);
    }
  });

  it("follows what they did since the last one, and is settled when the Rank comes", () => {
    const sneak = () => check("stealth");
    const rows = [award(20), raise(5), sneak(), sneak(), sneak(), award(50), award(10)];
    const before = hand(5, rows).next;
    expect(before).toBeNull(); // The Rank is due: nothing is "next" until it has come.
    const come = [...rows, raise(6)];
    const at6 = hand(6, come).owed[1]!;
    expect(at6.cards[0].because).toBe("unseen");
    const after = [...come, ...Array.from({ length: 9 }, () => check("persuasion"))];
    expect(hand(6, after).owed[1]).toEqual(at6);
  });

  it("shows the next two, and they move with how somebody plays", () => {
    const rows = [award(20), raise(5), took(5, "within_reach", "still_looking")];
    const loud = [...rows, fight(true), fight(true), shot("Frag grenade"), shot("Frag grenade")];
    const talk = [...rows, check("persuasion"), check("persuasion"), check("persuasion")];
    expect(hand(5, loud).next!.cards[0].id).toBe("easy_throw");
    expect(hand(5, talk).next!.cards[0].id).toBe("one_more_word");
    expect(hand(5, talk).next!.rank).toBe(6);
  });

  it("keeps a turned-down card off the table", () => {
    const rows = [
      award(20),
      raise(5),
      took(5, "within_reach", "still_looking"),
      award(50),
      award(10),
      raise(6),
    ];
    const { taken, owed } = hand(6, rows);
    expect(taken).toEqual(["within_reach"]);
    expect(owed).toHaveLength(1);
    expect(owed[0]!.cards.map((c) => c.id)).not.toContain("still_looking");
  });
});

describe("everybody else's", () => {
  const ROLES = [
    ...["fixer", "solo", "netrunner", "tech", "medtech"],
    ...["rockerboy", "media", "lawman", "exec", "nomad"],
  ];
  const ALL = [award(50), raise(5), award(50), raise(6), award(50), award(10), raise(7)];
  /** Everything somebody holds by Rank 7, taking the first of each pair or the second. */
  const climbed = (
    roleId: string,
    did: (rank: number) => ClimbRow[],
    pick: (n: number) => 0 | 1,
    way: string | null = null,
  ) => {
    const rows: ClimbRow[] = [];
    const to: Record<number, number> = { 5: 20, 6: 60, 7: 80 };
    const dealt: string[][] = [];
    for (const rank of [4, 5, 6, 7]) {
      if (rank > 4) rows.push(...did(rank), award(to[rank]!), raise(rank));
      const { owed, waiting } = handOf({ roleId, way, climb: climbOf(rank, rows), rows });
      expect(waiting).toBe(0);
      for (const { rank: at, cards } of owed) {
        dealt.push(cards.map((c) => c.because));
        const took = pick(at);
        const [one, two] = [cards[took].id, cards[took ? 0 : 1].id];
        rows.push(row("card_taken", cardTakenEventData({ rank: at, took: one, left: two })));
      }
    }
    return {
      dealt,
      took: cardsTaken(rows),
    };
  };
  it("has three of their own for each Role that is dealt any, and two for every way to play", () => {
    for (const role of ROLES) {
      expect(dealsTo(role)).toBe(true);
      expect(CARD_IDS.filter((id) => cardOf(id).by === role)).toHaveLength(3);
    }
    for (const way of waysAsMade("fixer", null))
      expect(CARD_IDS.filter((id) => cardOf(id).by === way)).toHaveLength(2);
    expect(dealsTo("nobody")).toBe(false);
  });
  it("comes one after another for somebody who got there before there were any", () => {
    for (const roleId of ROLES) {
      const { owed } = handOf({ roleId, way: null, climb: climbOf(7, ALL), rows: ALL });
      expect(owed.map((d) => d.rank)).toEqual([5, 6, 7]);
      expect(owed.map((d) => d.cards.filter((c) => c.because === "role").length)).toEqual([
        1, 0, 1,
      ]);
    }
  });
  it("is never two cards for the same thing, while there is anything else", () => {
    const talk = () => Array.from({ length: 4 }, () => check("persuasion"));
    for (const roleId of ROLES)
      for (const one of [0, 1] as const)
        for (const { id } of presetsFor(roleId))
          for (const pair of climbed(roleId, talk, () => one, id).dealt)
            expect(new Set(pair).size).toBe(2);
  });
  it("hardly ever leaves two of the same Role who play differently with the same three", () => {
    // What each of them does with their evenings, and which card goes with it.
    const nights: Record<string, () => ClimbRow[]> = {
      far: () => [fight(true), fight(true), shot("Assault rifle"), shot("Heavy pistol")],
      close: () => [fight(true), fight(true), shot("Heavy melee weapon", true), shot("Shotgun")],
      blast: () => [fight(true), fight(true), shot("Frag grenade"), shot("Frag grenade")],
      company: () => [fight(true, pal()), fight(true, pal()), fight(true, pal())],
      talk: () => [check("persuasion"), check("conversation"), check("trading")],
      unseen: () => [check("stealth"), check("stealth"), check("stealth")],
    };
    const ways = Object.keys(nights);
    const rng = seededRng(12);
    const some = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)]!;
    let shared = 0;
    let all = 0;
    let pairs = 0;
    for (let i = 0; i < 3000; i++) {
      const roleId = some(ROLES);
      const [a, b] = [some(ways), some(ways)];
      if (a === b) continue;
      // Their Role's own or the one for how they play, as they please, and at 6 what they do most.
      const plays = (way: string) => {
        const { took, dealt } = climbed(
          roleId,
          () => nights[way]!(),
          (rank) => (rank === 6 || rng() < 0.5 ? 0 : 1),
          some(presetsFor(roleId)).id,
        );
        expect(dealt).toHaveLength(3);
        return took;
      };
      const [one, two] = [plays(a), plays(b)];
      expect(new Set(one).size).toBe(3);
      pairs++;
      const same = one.filter((c) => two.includes(c)).length;
      if (same > 2) all++;
      if (same > 1) shared++;
    }
    expect(pairs).toBeGreaterThan(2000);
    expect(all / pairs).toBeLessThan(0.01);
    // Two who both take their Role's own cards have those two in common, and nothing else.
    expect(shared / pairs).toBeLessThan(0.2);
  });
});

describe("the cards", () => {
  it("say one thing each, and say it once", () => {
    const cards = CARD_IDS.map(cardOf);
    for (const { does } of cards) expect(does.match(/[.!?]/g)).toHaveLength(1);
    expect(new Set(cards.map((c) => c.name)).size).toBe(cards.length);
  });
});
