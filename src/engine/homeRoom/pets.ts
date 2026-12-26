/** Who else lives there (`home-pets.json`, house rule): a cat that turned up, and a dog somebody
 * built. What is kept of either is a few facts and a count that only goes up. Nothing here can
 * hurt one, starve one or lose one: the worst that happens is being ignored for a while.
 *
 * Pure. What a campaign keeps is `features/campaign/homePet.ts`; what they get up to on the
 * page is `features/home/stage/pets/`. */
import data from "@/data/rules/home-pets.json";
import { FINDS, goodOf, planOf, type Good, type Sort } from "./goods";
import { delivered } from "./pieces";
import type { Humanity } from "./ready";
import { doormat, itemBox, overlap, turned, type HomeRoom, type Item, type Spot } from "./room";
import { groundOfHome, openAt, wayTo } from "./walk";

export type PetKind = "cat" | "dog";
export type Pet = {
  kind: PetKind;
  name: string;
  /** Which of the coats; a dog has the paint its dock has. */
  coat: number;
  /** Which light on its collar, if it has one. */
  collar: number | null;
  since: number;
  fond: number;
  /** The last day each of these counted for anything. */
  last: Partial<Record<Kindness, number>>;
  /** How much more fuss it wants before it will look at anybody. */
  sulk: number;
  /** Its own things it has had the use of, so that each is new only once. */
  had: string[];
  /** The last time it brought something home. */
  found?: number;
};
export type Kindness = "home" | "fuss" | "play" | "fed";
export type KeptPets = {
  v: 1;
  cat?: Pet;
  dog?: Pet;
  /** The first day the stray will try the door again. */
  stray?: number;
};
export const PETS_ARE_HOUSE_RULE = data.houseRule;
export const COATS: readonly { id: string; words: string }[] = data.coats;
export const PAINTS: readonly { id: string; words: string }[] = data.paints;
export const COLLARS = data.collars;
export const PET_NAMES: Readonly<Record<PetKind, readonly string[]>> = data.names;
export const PET_NAME_MOST = data.nameMost;
export const PET_STAGES = data.stages as unknown as readonly (readonly [number, string])[];
export const PET_AWAY = data.away;
export const NO_PETS: KeptPets = { v: 1 };

const mark = (text: string) => {
  let n = 2166136261;
  for (const c of text) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  n ^= n >>> 15;
  return (Math.imul(n, 2246822519) ^ (n >>> 13)) >>> 0;
};
/** The one cat that comes to this door, always the same one. */
export const strayOf = (seed: string) => mark(`${seed}/stray`) % COATS.length;
/** What it might be called, for somebody who cannot think. */
export const nameFor = (kind: PetKind, seed: string) =>
  PET_NAMES[kind][mark(`${seed}/${kind}`) % PET_NAMES[kind].length]!;
/** A name as it is kept: a name, and not a paragraph. */
export const nameKept = (kind: PetKind, text: string, seed = "") =>
  [
    ...text
      .replace(/[\p{C}<>{}[\]`"|\\]/gu, "")
      .replace(/\s+/g, " ")
      .trim(),
  ]
    .slice(0, PET_NAME_MOST)
    .join("")
    .trim() || nameFor(kind, seed);

/** Whether there is a cat on the mat. */
export const strayHere = (kept: KeptPets, day: number) =>
  !kept.cat && day >= Math.max(data.stray.from, kept.stray ?? 0);
export const sentAway = (kept: KeptPets, day: number): KeptPets => ({
  ...kept,
  stray: day + data.stray.again,
});
export const newPet = (kind: PetKind, name: string, coat: number, day: number): Pet => ({
  kind,
  name,
  coat,
  collar: null,
  since: day,
  fond: 0,
  last: { home: day },
  sulk: 0,
  had: [],
});

/** The dock the dog comes with, if it has been unpacked. */
export const dockIn = (home: Pick<HomeRoom, "items">): Item | undefined =>
  home.items.find((it) => goodOf(it.good)!.pet?.dog);
/** The two of them as they are in this room: a dog as soon as there is a dock, and in its paint. */
export function petsIn(kept: KeptPets, home: HomeRoom, day: number, seed: string): Pet[] {
  const dock = dockIn(home);
  return [
    ...(kept.cat ? [kept.cat] : []),
    ...(dock
      ? [
          {
            ...(kept.dog ?? newPet("dog", nameFor("dog", seed), 0, day)),
            coat: dock.color % PAINTS.length,
          },
        ]
      : []),
  ];
}
export const withPet = (kept: KeptPets, pet: Pet): KeptPets => ({ ...kept, [pet.kind]: pet });
export const petLooks = ({ kind, coat }: Pick<Pet, "kind" | "coat">) =>
  (kind === "cat" ? COATS : PAINTS)[coat]!.words;

export function petStage({ fond }: Pick<Pet, "fond">) {
  let at = 0;
  PET_STAGES.forEach(([from], i) => {
    if (fond >= from) at = i;
  });
  return at;
}
/** What it will do, by how it feels about them. Somebody sulking does none of it. */
export function petWill(pet: Pick<Pet, "fond" | "sulk" | "kind">) {
  const stage = petStage(pet);
  const on = pet.sulk === 0;
  // A dog was built to like people.
  return {
    follow: on && (stage >= data.follows || pet.kind === "dog"),
    bed: on && stage >= data.bed,
    lap: on && stage >= data.lap,
    greet: on && (stage >= data.lap || pet.kind === "dog"),
  };
}
/** Something done with it. Each counts once a day, and the count never goes down. */
export function kindTo(pet: Pet, what: Kindness, day: number): Pet {
  // First it has to be forgiven.
  if (pet.sulk > 0)
    return what === "home" ? pet : { ...pet, sulk: what === "fuss" ? pet.sulk - 1 : pet.sulk };
  if (pet.last[what] === day) return pet;
  return { ...pet, fond: pet.fond + data.fond[what], last: { ...pet.last, [what]: day } };
}
/** They have come home to it: it has been missing them, or it has been counting. */
export function homeAgain(pet: Pet, day: number): Pet {
  const gone = day - (pet.last.home ?? pet.since);
  if (gone <= 0) return pet;
  if (gone <= PET_AWAY) return kindTo(pet, "home", day);
  return { ...pet, sulk: data.sulk, last: { ...pet.last, home: day } };
}

/** The sort of place this one likes best. */
const SORTS = Object.keys(data.loves) as Sort[];
export const lovesOf = ({
  kind,
  since,
  coat,
}: Pick<Pet, "kind" | "since" | "coat">): Sort | null =>
  kind === "cat" ? SORTS[mark(`loves/${since}/${coat}`) % SORTS.length]! : null;
export const loveWords = (sort: Sort) => data.loves[sort];
/** What has turned up that is its own, each worth something once. */
export function ownThings(pet: Pet, home: Pick<HomeRoom, "items">): { pet: Pet; new: Good[] } {
  const fresh = [...new Set(home.items.map((it) => it.good))]
    .filter((id) => !pet.had.includes(id))
    .map((id) => goodOf(id)!)
    .filter((g) => g.pet?.own);
  if (!fresh.length) return { pet, new: [] };
  const love = lovesOf(pet);
  const worth = fresh.reduce(
    (n, g) => n + (love && g.pet!.sort === love ? data.fond.loved : data.fond.thing),
    0,
  );
  return {
    pet: { ...pet, fond: pet.fond + worth, had: [...pet.had, ...fresh.map((g) => g.id)] },
    new: fresh,
  };
}
/** What it has brought home today, if it has. Never the same thing twice, and no more once
 * there is one of everything. */
export function foundToday(
  pet: Pet,
  home: Pick<HomeRoom, "items" | "boxes">,
  day: number,
): Good | null {
  if (pet.sulk > 0 || petStage(pet) < data.finds) return null;
  if (day - (pet.found ?? pet.since) < data.findEvery) return null;
  const have = new Set([...home.items, ...home.boxes].map((it) => it.good));
  const left = FINDS.filter((g) => !have.has(g.id));
  return left[mark(`find/${pet.name}/${day}`) % left.length] ?? null;
}
export const broughtHome = (home: HomeRoom, good: Good) => delivered(home, good.id);

/** A night with one of them on the bed: a little more back, and never past what the home can. */
export function nightWith(humanity: Humanity, pets: readonly Pet[]): Humanity {
  if (humanity.night <= 0 || !pets.some((p) => petWill(p).lap)) return humanity;
  return {
    ...humanity,
    night: Math.min(humanity.upTo - humanity.now, humanity.night + data.night),
  };
}
/** Both of them, for a Game Master who cannot see them. */
export const petsInWords = (pets: readonly Pet[]) =>
  pets
    .map((p) => `${p.name}, their ${p.kind === "cat" ? "cat" : "robot dog"} (${petLooks(p)})`)
    .join(" and ");

// --- where one of them sleeps --------------------------------------------------------------
export type Perch = {
  item: number;
  at: Spot & { z: number };
  /** The way it lies: along the thing, or facing off it. */
  face: Spot;
  sort: Sort | null;
  own: boolean;
  kind: "own" | "bed" | "seat" | "top" | "rug";
};
/** About as much room as one of them takes up lying down. */
const LONG = 0.42;
const HIGH = 1.8;
export function perchesOn(home: Pick<HomeRoom, "items">, item: Item): Perch[] {
  const good = goodOf(item.good)!;
  const [w, d, h] = good.size;
  const on = (
    list: readonly (readonly [number, number, number])[],
    kind: Perch["kind"],
    sort: Sort | null,
  ): Perch[] =>
    list.map(([a, b, z]) => {
      const p = turned([a, b], item.turn);
      return {
        item: item.id,
        at: { x: item.x + p.x, y: item.y + p.y, z: item.z + z },
        face: turned([0, -1], item.turn),
        sort,
        own: kind === "own",
        kind,
      };
    });
  if (good.pet) return on(good.pet.naps ?? [], "own", good.pet.sort ?? null);
  if (good.lie) {
    // The foot of it, on the side nobody is on.
    const [x, , z] = good.lie;
    return on([[Math.abs(x) > 0.2 ? -x : 0, -d / 2 + 0.42, z]], "bed", "soft");
  }
  // Nothing anybody rides, and nothing with a back too narrow to turn round on.
  if (good.sit && good.uses?.includes("sit")) return on(good.sit, "seat", h < 0.7 ? null : "soft");
  if (good.on === "rug") return on([[0, 0, 0.02]], "rug", null);
  if (good.holds !== undefined && good.on === "floor" && good.holds <= HIGH && w >= 0.7) {
    const spots = [0, -w / 4, w / 4].map((x) => [x, 0, good.holds!] as const);
    return on(spots, "top", good.holds >= 0.85 ? "high" : null).filter(
      (p) =>
        !home.items.some(
          (it) =>
            it.under === item.id &&
            overlap(itemBox(it), {
              x: p.at.x - LONG / 2,
              y: p.at.y - LONG / 2,
              w: LONG,
              d: LONG,
            }),
        ),
    );
  }
  return [];
}
/** Everywhere it would sleep, the best of them first. A dog has its dock. */
export function perchesIn(home: HomeRoom, pet: Pick<Pet, "kind" | "since" | "coat">): Perch[] {
  const love = lovesOf(pet);
  const own = data.napWorth;
  return home.items
    .flatMap((it) => perchesOn(home, it))
    .filter((p) => {
      const { pet: its } = goodOf(home.items.find((it) => it.id === p.item)!.good)!;
      return pet.kind === "dog" ? !!its?.dog || p.kind === "rug" || p.kind === "bed" : !its?.dog;
    })
    .map((p) => {
      const base = pet.kind === "dog" && p.own ? 9 : own[p.kind];
      // Between two as good, the one it has decided on.
      const whim = (mark(`${pet.since}/${pet.coat}/${p.item}`) % 100) / 80;
      return { p, worth: base + (love && p.sort === love ? own.loved : 0) + whim };
    })
    .sort((a, b) => b.worth - a.worth)
    .map(({ p }) => p);
}
/** The way to the floor beside it, for something that jumps the rest. */
export function wayUpTo(
  home: HomeRoom,
  from: Spot,
  { item, at }: Pick<Perch, "item" | "at">,
): Spot[] | null {
  const it = home.items.find((i) => i.id === item);
  if (!it) return null;
  const good = goodOf(it.good)!;
  if (good.on === "rug") return wayTo(home, from, at);
  const g = groundOfHome(home);
  const box = itemBox(it);
  const gap = 0.24;
  const round: Spot[] = [];
  for (const k of [0.5, 0.25, 0.75, 0.05, 0.95])
    round.push(
      { x: box.x + box.w * k, y: box.y - gap },
      { x: box.x + box.w * k, y: box.y + box.d + gap },
      { x: box.x - gap, y: box.y + box.d * k },
      { x: box.x + box.w + gap, y: box.y + box.d * k },
    );
  const near = round
    .filter((p) => openAt(g, p))
    .sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y));
  for (const p of near.slice(0, 8)) {
    const way = wayTo(home, from, p, true);
    if (way) return way;
  }
  return null;
}
/** Just inside the door, where a stray waits to be asked. */
export function onTheMat(home: HomeRoom): Spot {
  const mat = doormat(planOf(home.plan));
  return { x: mat.x + mat.w / 2, y: mat.y + mat.d / 2 };
}

/** What was kept, if it can be read. A pet nobody can read is still a pet: whatever is wrong
 * with it is put right, and it is never taken for no pet at all. */
export function readPets(raw: unknown): KeptPets {
  const kept = raw as Partial<KeptPets> | null;
  if (!kept || typeof kept !== "object") return NO_PETS;
  const whole = (n: unknown, or: number) =>
    typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : or;
  const read = (kind: PetKind): Pet | undefined => {
    const p = kept[kind] as Partial<Pet> | undefined;
    if (!p || typeof p !== "object") return undefined;
    const since = whole(p.since, 1);
    const last: Pet["last"] = {};
    for (const k of ["home", "fuss", "play", "fed"] as const) {
      const day = whole(p.last?.[k], -1);
      if (day >= 0) last[k] = day;
    }
    const found = whole(p.found, -1);
    return {
      kind,
      name: nameKept(kind, typeof p.name === "string" ? p.name : ""),
      coat: whole(p.coat, 0) % (kind === "cat" ? COATS : PAINTS).length,
      collar: p.collar === null || !((p.collar ?? -1) in COLLARS) ? null : p.collar!,
      since,
      fond: whole(p.fond, 0),
      last: { home: since, ...last },
      sulk: Math.min(data.sulk, whole(p.sulk, 0)),
      had: Array.isArray(p.had) ? p.had.filter((g) => typeof g === "string" && !!goodOf(g)) : [],
      ...(found >= 0 ? { found } : {}),
    };
  };
  const [cat, dog] = [read("cat"), read("dog")];
  const stray = whole(kept.stray, 0);
  return { v: 1, ...(cat ? { cat } : {}), ...(dog ? { dog } : {}), ...(stray ? { stray } : {}) };
}
