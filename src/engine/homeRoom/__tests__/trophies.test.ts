import { describe, expect, it } from "vitest";
import {
  buy,
  givenIn,
  goodOf,
  GOODS,
  moveIn,
  pack,
  readHome,
  recolor,
  rehouse,
  ROLE_PIECE_RANKS,
  rolePiece,
  rolePieceAt,
  roomInWords,
  sell,
  squareUp,
  TROPHIES,
  TROPHIES_AFTER as AFTER,
  trophiesFor,
  unpack,
  withGiven,
  type HomeRoom,
  type Lived,
} from "..";
import { housingText } from "../../home";
import { deathSaveEventData, haggleEventData, placeChangedEventData } from "../../ledger";

const life = (by: Partial<Lived> = {}): Lived => ({
  name: "Mara Vance",
  handle: "Ghost",
  day: 3,
  events: [],
  sheet: [],
  reputation: 0,
  bodies: 0,
  lost: [],
  kept: [],
  through: [],
  nights: [],
  truths: 0,
  places: 1,
  ...by,
});
const rows = (...list: [type: string, data: unknown][]) =>
  list.map(([type, data], seq) => ({ seq, type, data }));
const got = (by: Partial<Lived>) => trophiesFor(life(by)).map((g) => g.good);
const one = (good: string, by: Partial<Lived>) =>
  trophiesFor(life(by)).find((g) => g.good === good)?.mark;

const save = (died = false, combatant = "Mara Vance") =>
  ["death_save", deathSaveEventData({ combatant, died })] as [string, unknown];
const settled = (day: number, killed = 0) =>
  ["life_fight_settled", { encounterId: "e", report: "r", day, marks: { at: "a13", killed } }] as [
    string,
    unknown,
  ];
const job = (agreed: number, over: object = {}) =>
  [
    "job_settled",
    { payment: { agreed }, findings: [], day: 5, missionId: "m", placeKey: "a13", ...over },
  ] as [string, unknown];
const haggle = (won: boolean, day: number) =>
  [
    "haggle",
    haggleEventData({
      vendorId: "nobody@nowhere",
      won,
      percent: 10,
      day,
      actorTotal: 1,
      opponentTotal: 0,
    }),
  ] as [string, unknown];
const moved = (over: object = {}) =>
  [
    "moved_house",
    {
      from_place: "a13",
      from_housing: "cargo_container",
      from_lifestyle: "kibble",
      to_place: "s1",
      to_housing: "cube_hotel",
      to_lifestyle: "kibble",
      deposit: 0,
      rent: 0,
      lifestyle_cost: 0,
      day: 8,
      ...over,
    },
  ] as [string, unknown];

describe("what a life leaves on the shelf", () => {
  it("is nothing, for somebody nothing has happened to", () => {
    expect(got({})).toEqual([]);
    // A record that cannot be read is no record.
    const broken = [
      "death_save",
      "job_settled",
      "life_fight_settled",
      "place_changed",
      "haggle",
      "moved_house",
      "skill_raised",
      "pressure_arrived",
    ].map((type): [string, unknown] => [type, "?"]);
    expect(got({ events: rows(...broken) })).toEqual([]);
  });
  it("is one for a Death Save of theirs they lived through, with where and when", () => {
    expect(got({ events: rows(save(true)) })).toEqual([]);
    expect(got({ events: rows(save(false, "Somebody Else")) })).toEqual([]);
    const events = rows(save(), save(), settled(4));
    expect(one("t_slug", { events })).toMatchObject({ kind: 0 });
    expect(one("t_slug", { events })!.says).toMatch(/^Day 4, \S/);
    // Three rolls on one night are one slug, and another night is another.
    const again = rows(save(), save(), settled(4), save(), settled(9));
    expect(one("t_slug", { events: again })).toMatchObject({ kind: 1 });
    expect(one("t_slug", { events: again })!.says).toContain("twice");
    // No day is made up where nobody wrote one.
    expect(one("t_slug", { events: rows(save()) })!.says).not.toMatch(/\d/);
  });
  it("has the city's own words on the page, and never a shop's news", () => {
    const item = (kind: string, headline: string) =>
      ({ kind, headline, day: 2, placeName: "Somewhere", key: headline }) as never;
    const sheet = [item("job", "SECOND"), item("fight", "FIRST"), item("place", "ZERO")];
    expect(one("t_page", { sheet })).toMatchObject({ words: "FIRST" });
    expect(got({ sheet: [item("place", "ZERO")] })).toEqual([]);
  });
  it("comes off the wall of somewhere that likes them", () => {
    const went = (flag: string, set: boolean) =>
      rows(["place_changed", placeChangedEventData({ placeKey: "a13", flag, set, day: 2 })]);
    expect(got({ events: went("welcome", true) })).toEqual(["t_sign"]);
    expect(got({ events: went("welcome", false) })).toEqual([]);
    expect(got({ events: went("watched", true) })).toEqual([]);
  });
  it("is for somebody, by name", () => {
    const lost = [
      { name: "Kiro", day: 4 },
      { name: "Bes", day: 6 },
    ];
    expect(one("t_shrine", { lost })).toEqual({ says: "For Kiro and Bes. Day 6.", kind: 1 });
  });
  it("is for work: the first paid, the first unseen, the first big one", () => {
    expect(got({ events: rows(job(500)) })).toEqual(["t_chit"]);
    expect(got({ events: rows(job(0)) })).toEqual([]);
    const clean = { findings: [{ observation: "clean", count: 1 }] };
    expect(got({ events: rows(job(500, clean)) })).toEqual(["t_chit", "t_frame"]);
    expect(got({ events: rows(job(500), job(AFTER.case)) })).toEqual(["t_chit", "t_case"]);
    expect(one("t_chit", { events: rows(job(500), job(900)) })!.words).toBe("500");
  });
  it("counts what is counted, and grows with it", () => {
    const [first, second] = AFTER.casings;
    expect(got({ bodies: first! - 1 })).toEqual([]);
    expect(one("t_casings", { bodies: first! - 1, events: rows(settled(2, 1)) })!.kind).toBe(0);
    expect(one("t_casings", { bodies: second! })!.kind).toBe(1);
    expect(one("t_board", { truths: AFTER.board[2]! })!.kind).toBe(2);
    expect(one("t_map", { places: AFTER.map[0]! })!.kind).toBe(0);
    expect(got({ places: AFTER.map[0]! - 1 })).toEqual([]);
    expect(got({ reputation: AFTER.bobble - 1 })).toEqual([]);
    expect(got({ reputation: AFTER.bobble })).toEqual(["t_bobble"]);
    expect(got({ day: AFTER.calendar })).toEqual(["t_calendar"]);
    const won = Array.from({ length: AFTER.bell }, (_, i) => haggle(true, i));
    expect(got({ events: rows(...won) })).toEqual(["t_bell"]);
    expect(got({ events: rows(...won.slice(1), haggle(false, 9)) })).toEqual([]);
  });
  it("is for a move, and for a home of their own", () => {
    expect(got({ events: rows(moved()) })).toEqual(["t_number"]);
    // Only what they eat has changed.
    const stays = { to_place: "a13", to_housing: "cargo_container" };
    expect(got({ events: rows(moved(stays)) })).toEqual([]);
    expect(
      got({
        events: rows(
          moved({ to_housing: housingText({ housingId: "studio_apartment", owned: true }) }),
        ),
      }),
    ).toEqual(["t_number", "t_deed"]);
  });
  it("is for what was done to them, and what they did about it", () => {
    const events = rows(
      ["cyberware_installed", { item_id: "cybereye", item_name: "Cybereye", day_after: 7 }],
      ["injury_mended", { part: "leg", day: 9 }],
      ["pressure_arrived", { factionId: "ncpd" }],
      ["pressure_arrived", { factionId: "somebody" }],
      ["skill_raised", { skill_id: "stealth", from_level: 6, to_level: 7, cost: 140 }],
    );
    expect(got({ events })).toEqual(["t_wanted", "t_jar", "t_cup", "t_xray"]);
    expect(one("t_jar", { events })).toMatchObject({ kind: 1 });
    expect(one("t_xray", { events })).toMatchObject({ kind: 1 });
    expect(one("t_cup", { events })).toMatchObject({ words: "Stealth", kind: 0 });
    const kept = [{ name: "Bes", day: 6 }];
    const through = [{ name: "Kiro", state: { lastDay: 12 } as never }];
    expect(got({ kept, through })).toEqual(["t_cat", "t_photo"]);
  });
  it("can all be earned, and none is given for two things", () => {
    const events = rows(
      save(),
      settled(4, AFTER.casings[0]),
      ["place_changed", placeChangedEventData({ placeKey: "a13", flag: "welcome", set: true })],
      job(AFTER.case, { findings: [{ observation: "clean", count: 1 }] }),
      ...Array.from({ length: AFTER.bell }, (_, i) => haggle(true, i)),
      moved({ to_housing: housingText({ housingId: "studio_apartment", owned: true }) }),
      ["cyberware_installed", { item_name: "Neural Link", day_after: 7 }],
      ["injury_mended", { part: "arm", day: 9 }],
      ["pressure_arrived", { factionId: "ncpd" }],
      ["skill_raised", { skill_id: "stealth", from_level: 6, to_level: 7, cost: 140 }],
    );
    const all = got({
      events,
      sheet: [{ kind: "job", headline: "X", day: 1, placeName: null } as never],
      lost: [{ name: "Bes", day: 6 }],
      kept: [{ name: "Bes", day: 6 }],
      through: [{ name: "Kiro", state: { lastDay: 12 } as never }],
      nights: (
        ["friend", "fixer", "ripperdoc", "friend", "landlord", "old_flame", "enemy"] as const
      ).map((role, n) => ({
        ...{ name: "Kiro", role, kind: n, says: "Here", day: 20 + n },
      })),
      reputation: AFTER.bobble,
      day: AFTER.calendar,
      truths: AFTER.board[0]!,
      places: AFTER.map[0]!,
    });
    expect(all).toHaveLength(new Set(all).size);
    expect([...all].sort()).toEqual(TROPHIES.map((g) => g.id).sort());
  });
});

describe("a Role's own piece", () => {
  const roles = GOODS.filter((g) => g.given === "role");
  it("is there for all ten, and says something new each time it grows", () => {
    expect(roles).toHaveLength(10);
    for (const g of roles) {
      expect(g.grows, g.id).toHaveLength(ROLE_PIECE_RANKS.length);
      const says = ROLE_PIECE_RANKS.map((r) => rolePiece(g.id.slice(2), r)!.mark.says);
      expect(new Set(says).size, g.id).toBe(says.length);
    }
    expect(rolePiece("plumber", 4)).toBeNull();
    expect(rolePiece(null, 4)).toBeNull();
  });
  it("grows at the Ranks the data says and stops at the last", () => {
    const [first, second] = ROLE_PIECE_RANKS;
    expect(rolePieceAt(0)).toEqual({ kind: 0, next: second });
    expect(rolePieceAt(first!)).toEqual({ kind: 0, next: second });
    expect(rolePieceAt(second! - 1).kind).toBe(0);
    expect(rolePieceAt(second!).kind).toBe(1);
    expect(rolePieceAt(10)).toEqual({ kind: 3, next: null });
  });
});

describe("having been given something", () => {
  const slug = { good: "t_slug", mark: { says: "Day 4.", kind: 0 } };
  const home = () => withGiven(moveIn(), [slug]);
  const out = () => {
    const h = home();
    const o = unpack(h, h.boxes.at(-1)!.id, squareUp(h, { good: "t_slug", x: 3.5, y: 4, turn: 0 }));
    if (!o.ok) throw new Error(o.reason);
    return { home: o.home, id: o.id! };
  };
  const inHome = (h: HomeRoom) => [...h.items, ...h.boxes].filter((it) => it.good === "t_slug");

  it("puts it in a box by the door once, wherever it goes after that", () => {
    const h = home();
    expect(h.boxes.at(-1)).toMatchObject({ good: "t_slug", mark: slug.mark });
    expect(withGiven(h, [slug])).toBe(h);
    const placed = out();
    expect(withGiven(placed.home, [slug])).toBe(placed.home);
    const packed = pack(placed.home, placed.id);
    if (!packed.ok) throw new Error(packed.reason);
    expect(withGiven(packed.home, [slug])).toBe(packed.home);
    const next = withGiven(rehouse(placed.home, "studio", ""), [slug]);
    expect(inHome(next)).toHaveLength(1);
    expect(inHome(next)[0]!.mark).toEqual(slug.mark);
  });
  it("is still there when the record it came from is not", () => {
    const { home: h } = out();
    expect(withGiven(h, [])).toBe(h);
  });
  it("is brought up to date where it stands", () => {
    const { home: h, id } = out();
    const mark = { says: "Twice.", kind: 1 };
    const next = withGiven(h, [{ good: "t_slug", mark }]);
    expect(next.items.find((it) => it.id === id)!.mark).toEqual(mark);
    expect(inHome(next)).toHaveLength(1);
  });
  it("is saved and read back with its plate, whatever has been done to it", () => {
    const { home: h, id } = out();
    const o = recolor(h, id, { color: 1 });
    const tinted = o.ok ? o.home : h;
    const back = readHome(JSON.parse(JSON.stringify(tinted)))!;
    expect(back.items.find((it) => it.id === id)!.mark).toEqual(slug.mark);
    expect(readHome(JSON.parse(JSON.stringify(home())))!.boxes.at(-1)!.mark).toEqual(slug.mark);
  });
  it("can never be bought or sold, and costs nothing to have", () => {
    const { home: h, id } = out();
    expect(h.eurobucks).toBe(moveIn().eurobucks);
    expect(sell(h, id)).toMatchObject({ ok: false });
    for (const g of GOODS.filter((g) => g.given)) {
      const rich = { ...moveIn(), eurobucks: 9999 };
      const wish = squareUp(rich, { good: g.id, x: 3.5, y: 4, turn: 0 });
      expect(buy(rich, wish), g.id).toMatchObject({ ok: false });
      if (g.given === "trophy")
        expect(buy(rich, wish, {}, { anywhere: true }), g.id).toMatchObject({ ok: false });
    }
  });
  it("is what the Game Master hears first, and never all it hears", () => {
    const { home: h } = out();
    expect(roomInWords(h, 2)).toContain(goodOf("t_slug")!.name.toLowerCase());
    const every = {
      ...h,
      items: [...h.items, ...TROPHIES.map((g, i) => ({ ...h.items[0]!, id: 900 + i, good: g.id }))],
    };
    const words = roomInWords(every, 4);
    expect(TROPHIES.filter((g) => words.includes(g.name.toLowerCase())).length).toBe(2);
    expect(givenIn(h)).toEqual({ t_slug: goodOf("t_slug")!.name });
  });
});
