/** A housemate is doing something even when the player only opens Life.
 * Read the same choice from the clock and furniture on either side of the
 * switch. Only doing something together or finishing closes this period. */
import data from "@/data/rules/home-guests.json";
import { goodOf, type Use } from "./goods";
import {
  guestChance,
  periodAt,
  SHARED,
  type KeptGuests,
  type Known,
  type Shared,
  type When,
} from "./guests";
import type { HomeRoom } from "./room";

export const ROUTINES = [...SHARED, "read", "water", "shower", "doze"] as const;
export type RoutineKind = (typeof ROUTINES)[number];
export type Routine = {
  key: string;
  name: string;
  kind: RoutineKind;
  /** The appliance, book or plant. A seat can be chosen on arrival. */
  item?: number;
  lunch?: true;
  /** A shower is private. Some other moments are just quiet. */
  invite?: Shared;
  regular: boolean;
  variant: number;
  day: number;
  from: number;
};
export const traditions = (known?: Known) =>
  SHARED.filter((activity) => {
    const memory = known?.memories?.[activity];
    return memory && memory.first < memory.last;
  }).sort((a, b) => known!.memories![b]!.last - known!.memories![a]!.last);

export const coffeePlaces = ["coffee_maker", "sink", "bar", "fridge"] as const;
const uses: Partial<Record<RoutineKind, Use>> = {
  read: "read",
  watch: "watch",
  shower: "shower",
  water: "water",
  dance: "dance",
  dinner: "cook",
};
function furniture(home: HomeRoom, kind: RoutineKind) {
  if (kind === "coffee") {
    for (const good of coffeePlaces) {
      const it = home.items.find((i) => i.good === good);
      if (it) return it;
    }
    return;
  }
  const use = uses[kind];
  return use ? home.items.find((it) => goodOf(it.good)?.uses?.includes(use)) : undefined;
}

export function routineAt(home: HomeRoom, kept: KeptGuests, when: When): Routine | undefined {
  const { spare } = kept;
  if (!spare?.lives) return;
  const { key, name, finished } = spare;
  const { day, minute, visit, seed } = when;
  if (!kept.here.some((g) => g.key === key && g.visit === visit)) return;
  const { from, usual, other } = periodAt(minute);
  if (finished?.day === day && finished.from === from) return;
  const habits = traditions(kept.people[key]);
  const pick = (kind: RoutineKind) =>
    guestChance(`${seed}/${key}/${day}/${from}/${kind}`) + (habits.some((h) => h === kind) ? 1 : 0);
  const choices = ROUTINES.filter((kind) => usual.includes(kind)).sort((a, b) => pick(b) - pick(a));
  for (const kind of [...choices, ...other]) {
    const activity = ROUTINES.find((r) => kind === r);
    if (!activity) continue;
    const item = furniture(home, activity);
    // Even an empty room has space to split takeout or sit on the floor.
    // A paperback brought from home is enough to curl up with, even
    // in a container with no room for a bookcase.
    const personalBook = activity === "read" && !item && belongings(kept, day).includes("books");
    if (
      !item &&
      !personalBook &&
      (activity === "coffee" || (uses[activity] && activity !== "dinner"))
    )
      continue;
    const invite = SHARED.find((h) => h === activity);
    return {
      key,
      name,
      kind: activity,
      day,
      from,
      ...(item && { item: item.id }),
      ...(activity === "dinner" && from < data.household.supper && { lunch: true }),
      ...(invite && { invite }),
      regular: habits.some((h) => h === activity),
      variant: guestChance(`line/${seed}/${key}/${day}/${from}`),
    };
  }
  return;
}

/** Things unpack gradually, even when the player was out all day. Their
 * owner keeps them on moving out. Nothing here can be sold or used as gear. */
export type Belonging = "clothes" | "books" | "photo" | "headphones" | "camera" | "sprout" | "dice";
const favourites = ["headphones", "camera", "sprout", "dice"] as const;
export function belongings(kept: KeptGuests, day: number): Belonging[] {
  const { spare } = kept;
  if (!spare?.lives) return [];
  const { key } = spare;
  const age = day - spare.day;
  const unpack = data.household.unpack;
  const things: Belonging[] = [];
  if (age >= unpack.clothes) things.push("clothes");
  if (age >= unpack.books) things.push("books");
  if (age >= unpack.photo || traditions(kept.people[key]).length) things.push("photo");
  if (age >= unpack.favourite)
    things.push(favourites[Math.floor(guestChance("favourite/" + key) * favourites.length)]!);
  return things;
}
