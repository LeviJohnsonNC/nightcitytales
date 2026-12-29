/**
 * Every card keeps its word. Each row of the interview's data starts a campaign in memory,
 * through the seeding the game runs, and is looked for in what that campaign holds: a gain
 * or a price that nothing acts on fails here.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  BAD_NIGHTS,
  DANGERS,
  daysUntilDue,
  enemiesOffered,
  enemyOf,
  getArc,
  getPlace,
  friendOf,
  friendsOffered,
  generateCast,
  itemName,
  looseChrome,
  nightFor,
  nightPeople,
  ORIGINS,
  payerKey,
  payersOffered,
  PLACE_SHOPS,
  readArcState,
  suppliersOffered,
  takenFrom,
  type ItemKind,
  type NightTurn,
} from "@/engine";
import people from "@/data/rules/your-people.json";
import { openMatters, factsAbout } from "@/engine/memories";
import type { FullCharacter } from "@/lib/backend";
import { freshDb, type Db } from "@/features/life/__tests__/lifeTurnHarness";
import { madeCharacter, seedWhere } from "./startingCharacter";

let db: Db = freshDb();
/** Which write drops the connection, counting from one. Zero is none of them. */
let dropsAt = 0;
let writes = 0;
vi.mock("@/lib/backend", async () => {
  const { fakeBackend: make } = await import("@/features/life/__tests__/lifeTurnHarness");
  const real = make(() => db) as Record<string, (...args: never[]) => Promise<unknown>>;
  return Object.fromEntries(
    Object.entries(real).map(([name, run]) => [
      name,
      /^(get|list|last|find)/.test(name)
        ? run
        : async (...args: never[]) => {
            writes += 1;
            if (writes === dropsAt) throw new Error("the line went dead");
            return run(...args);
          },
    ]),
  );
});
const { ensureCast, castMemberInRole, castPlanFrom, lifepathTiesFrom } =
  await import("../castSeeding");
const { acquaintanceOf, hauntsOfContact, introduced, peopleIn } = await import("../people");
const { faceOfContact } = await import("@/features/life/alsoHere");
const { lifePeople } = await import("@/features/life/lifeModel");
const { findNpc } = await import("@/features/cast/npcDirectory");
const { localExpertIn } = await import("@/features/play/playModel");

/** One load of the game, off whatever the campaign holds by then. */
const load = () =>
  ensureCast({
    campaignId: db.campaign.id,
    flags: structuredClone(db.flags),
    character: db.character,
    npcs: structuredClone(db.npcs),
    day: db.campaign.day,
  });
async function begin(character: FullCharacter) {
  db = freshDb({ day: 1, eurobucks: character.finance!.eurobucks });
  db.character = character;
  await load();
}
const npc = (key: string) => db.npcs.find((n) => n.npc_id === key)!;
const matters = () => openMatters(peopleIn(db.events), db.campaign.day);
const standing = (faction: string | null) =>
  db.factions.find((f) => f.faction_id === faction)?.standing ?? 0;
const owned = (kind: ItemKind, itemId: string) =>
  db.inventory.filter((i) => i.kind === kind && i.item_id === itemId);

beforeEach(() => {
  dropsAt = 0;
  writes = 0;
});

describe("where you're from", () => {
  it.each(ORIGINS)("$name: a district they know and somebody a step colder", async (origin) => {
    await begin(madeCharacter({ from: origin.id, payer: null }));
    expect(db.campaign.known_places).toContain(origin.district);
    expect(standing(origin.cold)).toBe(-1);
    expect(db.factions).toHaveLength(1);
  });
});

describe("whoever has your back", () => {
  it.each(Object.keys(people.friends))(
    "%s is the friend, and is owed nothing for it",
    async (name) => {
      const seed = seedWhere((s) => friendsOffered(s).includes(name));
      await begin(madeCharacter({ seed, friend: name }));
      const friend = castMemberInRole(db.npcs, "friend")!;
      expect(friend.name).toBe(name);
      expect(friend.disposition).toBe(2);
      expect(matters().filter((m) => m.who === friend.key)).toEqual([]);
    },
  );
});

describe("whoever wants you dead", () => {
  const all = Object.keys(people.enemies).flatMap((name) =>
    DANGERS.map((d) => [name, d.level] as const),
  );
  it.each(all)("%s at %i left something, and is coming that much sooner", async (name, danger) => {
    const seed = seedWhere((s) => enemiesOffered(s).some((e) => e.name === name));
    await begin(madeCharacter({ seed, enemy: name, danger }));
    const enemy = castMemberInRole(db.npcs, "enemy")!;
    expect(enemy.name).toBe(name);
    expect(enemy.disposition).toBe(-danger);
    const taken = takenFrom(name, danger);
    if ("itemId" in taken) {
      const row =
        taken.kind === "cyberware"
          ? looseChrome(db.inventory, taken.itemId)
          : owned(taken.kind, taken.itemId)[0];
      expect(row).toMatchObject({ quantity: 1 });
      expect(itemName(row!.kind as ItemKind, row!.item_id)).toContain(taken.name);
      expect(db.vitals.eurobucks).toBe(500);
    } else expect(db.vitals.eurobucks).toBe(500 + taken.cash);

    const data = npc(enemy.key).data as { arc: unknown; danger: number; movesOn?: number };
    const state = readArcState(data.arc)!;
    const wait = daysUntilDue(getArc(state.id)!, state, 1)!;
    // A grudge has the wait anybody has. Somebody looking for you is already on the way.
    if (danger === 1) expect(wait).toBe(getArc(state.id)!.stages[0]!.after - 1);
    else expect(wait).toBeLessThanOrEqual(1);
    const within = DANGERS.find((d) => d.level === danger)!.opensWithin;
    if (within === null) expect(data.movesOn).toBeUndefined();
    else {
      expect(data.movesOn).toBeGreaterThan(1);
      expect(data.movesOn).toBeLessThanOrEqual(within);
    }
  });
});

describe("whoever pays you", () => {
  const everybody = [
    ...people.payers.map((p) => p.id),
    ...Object.keys(people.fixers.at).map((name) => `fixer:${name}`),
  ];
  it.each(everybody)("%s is in the phone, warm, and somewhere to be found", async (id) => {
    const seed = seedWhere((s) => payersOffered(s, "").some((p) => p.id === id));
    const payer = payersOffered(seed, "").find((p) => p.id === id)!;
    const fixer = Object.keys(people.fixers.at).find(
      (f) => f !== payer.name && payersOffered(seed, f).some((p) => p.id === id),
    )!;
    const character = madeCharacter({ seed, fixer, payer: id, from: "towers" });
    await begin(character);
    const row = npc(payerKey(payer));
    expect(row).toMatchObject({ name: payer.name, disposition: 1 });
    const met = acquaintanceOf(row)!;
    expect(getPlace(met.was.at)).toBeDefined();
    expect(introduced(met)).toMatch(/Found at /);
    expect(introduced(met)).not.toMatch(/on day|[{}]/);
    expect(hauntsOfContact(row, "evening")).toBeDefined();
    // A picture on file, or one the directory has under their name.
    expect(faceOfContact("camp-1", row) ?? findNpc(payer.name)?.name, payer.name).toBeTruthy();
    expect(lifePeople(db.npcs, 1).find((p) => p.key === row.npc_id)!.seenAs).toBeTruthy();
    // Cold with whoever they are against, on top of anybody their street already had.
    const born = ORIGINS.find((o) => o.id === "towers")!.cold;
    if (payer.rival) expect(standing(payer.rival)).toBe(payer.rival === born ? -2 : -1);
    expect(castMemberInRole(db.npcs, "fixer")!.name).not.toBe(payer.name);
  });
});

describe("whoever supplies you", () => {
  const seeds = Array.from({ length: 60 }, (_, i) => i + 1);
  const all = [...new Map(seeds.flatMap(suppliersOffered).map((s) => [s.id, s])).values()];
  it("is every seller and every find in the data", () => {
    const shops = people.suppliers.length;
    expect(all.filter((s) => s.shop)).toHaveLength(shops);
    expect(all.filter((s) => !s.shop)).toHaveLength(people.scavenge.finds.length);
  });
  it.each(all.map((s) => [s.id, s] as const))("%s keeps to it", async (id, supplier) => {
    const seed = seedWhere((s) => suppliersOffered(s).some((o) => o.id === id));
    await begin(madeCharacter({ seed, supplier: id }));
    if (!supplier.shop) {
      expect(owned("gear", id)).toHaveLength(1);
      expect(db.places).toHaveLength(0);
      return;
    }
    const place = db.places.find((p) => p.place_key === supplier.shop!.place)!;
    expect(place.flags).toContain("welcome");
    expect(place.visits).toBeGreaterThan(1);
    expect(matters().filter((m) => m.who === id)).toMatchObject([{ kind: "you_owe" }]);
    expect(npc(id).name).toBe(supplier.name);
  });
});

describe("the bad night", () => {
  const turns = (scar: boolean, debt: boolean, last: number): NightTurn[] => [
    { pick: 0, won: !scar },
    { pick: 0, won: !debt },
    { pick: last, won: null },
  ];
  const enemy = Object.keys(people.enemies)[0]!;
  it.each(BAD_NIGHTS.map((n) => [n.id, n] as const))(
    "%s is all real afterwards",
    async (id, night) => {
      const from = ORIGINS.find((o) => nightFor(enemy, o.id).id === id)!.id;
      const seed = seedWhere((s) => enemiesOffered(s).some((e) => e.name === enemy));
      const { owed, stranger } = nightPeople(id);
      for (const [pick, { saw }] of night.beats[2]!.choices.entries()) {
        await begin(
          madeCharacter({ seed, enemy, from, night: { id, turns: turns(true, true, pick) } }),
        );
        const debt = matters().find((m) => m.name === owed.name)!;
        expect(debt).toMatchObject({ kind: "you_owe", owed: 200 });
        expect(debt.fact).toMatch(/^200eb/);
        const kept = peopleIn(db.events);
        if (saw === "stranger") {
          const row = db.npcs.find((n) => n.name === stranger.name)!;
          expect(row.disposition).toBe(stranger.feels);
          expect(faceOfContact("camp-1", row)).toMatch(/flavor/);
          expect(kept.memories.filter((m) => m.name === stranger.name)).toMatchObject([
            { kind: stranger.kind },
          ]);
        } else {
          expect(db.npcs.some((n) => n.name === stranger.name)).toBe(false);
          const them = castMemberInRole(db.npcs, saw === "friend" ? "friend" : "enemy")!;
          expect(factsAbout(kept, { key: them.key }, 5).join()).not.toMatch(/[{}]|^$/);
        }
      }
      // Won everything: nobody to pay, and nobody in the phone for it.
      await begin(
        madeCharacter({ seed, enemy, from, night: { id, turns: turns(false, false, 0) } }),
      );
      expect(db.npcs.some((n) => n.name === owed.name)).toBe(false);
    },
  );
  it("counts for nothing until it has been played to the end", async () => {
    await begin(
      madeCharacter({ night: { id: "clinic", turns: turns(true, true, 0).slice(0, 2) } }),
    );
    expect(matters().some((m) => m.owed)).toBe(false);
  });
});

describe("everybody new", () => {
  it("has a name nobody else in the city has, a place on the map and a picture", () => {
    const night = BAD_NIGHTS.flatMap(({ id }) => Object.values(nightPeople(id)));
    const payers = people.payers;
    const all = [...night, ...payers];
    const taken = PLACE_SHOPS.map((s) => s.keeper?.name);
    expect(new Set(all.map((p) => p.name)).size).toBe(all.length);
    for (const p of all) {
      expect(taken).not.toContain(p.name);
      expect(getPlace(p.at), p.name).toBeDefined();
      expect(p.age).toBeGreaterThanOrEqual(18);
    }
    for (const at of Object.values(people.fixers.at)) expect(getPlace(at), at).toBeDefined();
  });
});

describe("once", () => {
  const night = {
    id: "clinic",
    turns: [
      { pick: 0, won: false },
      { pick: 0, won: false },
      { pick: 1, won: null },
    ],
  };
  const seed = seedWhere((s) => enemiesOffered(s).length === 3);
  const enemy = enemiesOffered(seed).find((e) => enemyOf(e.name))!;
  const somebody = () => madeCharacter({ seed, enemy: enemy.name, danger: 1, night });
  /** What the campaign holds, without the ids and times no player sees. */
  const holds = () => ({
    npcs: db.npcs.map(({ npc_id, name, disposition, data }) => ({
      npc_id,
      name,
      disposition,
      data,
    })),
    cash: db.vitals.eurobucks,
    items: db.inventory.map(({ kind, item_id, quantity }) => ({ kind, item_id, quantity })),
    factions: db.factions,
    places: db.places.map(({ place_key, flags, visits }) => ({ place_key, flags, visits })),
    events: db.events.map(({ type, data }) => ({ type, data })),
    knows: db.campaign.known_places,
    flags: db.flags,
  });

  it("whichever write the line drops on, the next load finishes it and pays nobody twice", async () => {
    await begin(somebody());
    const whole = holds();
    const total = writes;
    // The six cast rows share a single request. Still drop the line on
    // every write, including the contacts, inventory and final seed flag.
    expect(total).toBe(9);
    expect(whole.npcs.length).toBeGreaterThanOrEqual(6);
    for (let at = 1; at <= total; at += 1) {
      writes = 0;
      dropsAt = at;
      await expect(begin(somebody()), `write ${at}`).rejects.toThrow("went dead");
      dropsAt = 0;
      await load();
      expect(holds(), `write ${at}`).toEqual(whole);
    }
  });
  it("two tabs opening it together come to the same campaign", async () => {
    await begin(somebody());
    const whole = holds();
    db = freshDb({ day: 1 });
    db.character = somebody();
    await Promise.all([load(), load(), load()]);
    expect(holds()).toEqual(whole);
  });
  it("a load after it changes nothing", async () => {
    await begin(somebody());
    const whole = holds();
    expect((await load()).seeded).toBe(false);
    expect(holds()).toEqual(whole);
  });
});

describe("somebody made before any of it", () => {
  it("gets their six and nothing else, picks and all", async () => {
    const made = madeCharacter();
    const { you: _never, ...general } = made.lifepath!.general as Record<string, unknown>;
    const old = { ...made, lifepath: { ...made.lifepath, general } } as FullCharacter;
    await begin(old);
    const plan = castPlanFrom(old)!;
    const cast = generateCast({ ...plan, ties: lifepathTiesFrom(old) });
    expect(db.npcs.map((n) => [n.npc_id, n.disposition])).toEqual(
      cast.map((m) => [m.key, m.disposition]),
    );
    expect(db.npcs.every((n) => !("arc" in (n.data as object)))).toBe(true);
    expect([db.events, db.factions, db.places, db.inventory]).toEqual([[], [], [], []]);
    expect(db.vitals.eurobucks).toBe(500);
    expect(db.campaign.known_places).toEqual([]);
  });
});
