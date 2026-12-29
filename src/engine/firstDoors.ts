/**
 * Where a new character sleeps, and the first thing they put down there.
 *
 * Three doors, dealt from the character's own seed: one of each kind of home they could
 * start in, near whatever they grew up around when that is somewhere they can live. Every
 * other building that rents to them is behind "somewhere else". The rents and which buildings
 * rent what are the engine's already; the words are ours (`first-doors.json`, house rule). Pure.
 */
import data from "@/data/rules/first-doors.json";
import { seededRng } from "./dice";
import { districtOfPlace, getPlace } from "./geography";
import { buildingsFor } from "./home";
import { keepsakesOf } from "./homeRoom/goods";
import { chooseLifepathEntry, type LifepathEntryRecord } from "./lifepath";
import {
  FIRST_HOMES,
  startingLifestylePlan,
  validateLifestyle,
  type LifestyleChoice,
} from "./lifestyle";
import {
  everyStartingHome,
  execHomes,
  HOME_CATEGORIES,
  homeIsInCategory,
  suggestedHome,
  validateStartingHome,
} from "./startingHome";

export type Door = {
  placeKey: string;
  /** The kind of home, by its id in the printed table. */
  kind: string;
  name: string;
  says: string;
  /** What it costs a month. Nothing, for whoever's work puts them up. */
  rent: number;
  place: string;
  district: string;
  /** As the character keeps it. */
  choice: LifestyleChoice;
};
/** The first thing on the shelf: the book's own answer, and what it is here. */
export type ShelfThing = { value: string; name: string; says: string; stands: string };

const KINDS = data.kinds as Record<string, { name: string; says: string }>;
/** An Exec is put up by the company; everybody else rents one of the three. */
const kindsFor = (roleId: string | null): (string | undefined)[] =>
  startingLifestylePlan(roleId).grantedByRoleAbility ? [undefined] : [...FIRST_HOMES];

/** The door somebody picked, or null when nobody would hand them the key. */
export function doorOf(roleId: string | null, choice: LifestyleChoice): Door | null {
  const wrong = [...validateLifestyle(choice, roleId), ...validateStartingHome(choice, roleId)];
  const plan = startingLifestylePlan(roleId, choice.housingId);
  const place = choice.placeKey && getPlace(choice.placeKey);
  if (wrong.length || !place || !plan.housingOption) return null;
  const kind = plan.housingOption.id;
  return {
    placeKey: place.key,
    kind,
    ...KINDS[kind]!,
    rent: plan.rent,
    place: place.name,
    district: districtOfPlace(place.key)!.name,
    choice,
  };
}
function doorAt(roleId: string | null, housingId: string | undefined, placeKey: string): Door {
  const { requiresLocation } = startingLifestylePlan(roleId, housingId);
  return doorOf(roleId, {
    location: requiresLocation
      ? HOME_CATEGORIES.find((category) => homeIsInCategory(placeKey, category))!
      : null,
    districtKey: districtOfPlace(placeKey)!.key,
    placeKey,
    ...(housingId && { housingId }),
  })!;
}
const placesFor = (roleId: string | null, housingId: string | undefined): string[] =>
  (!housingId
    ? execHomes()
    : startingLifestylePlan(roleId, housingId).requiresLocation
      ? everyStartingHome()
      : buildingsFor(housingId)
  ).map((p) => p.key);

/** Every door there is, kind by kind. */
export const everyDoor = (roleId: string | null): Door[] =>
  kindsFor(roleId).flatMap((id) => placesFor(roleId, id).map((key) => doorAt(roleId, id, key)));

const DEALT = 3;
/** Three to choose from. `grewUp` is the book's Childhood Environment, if they have said. */
export function doorsOffered(who: {
  roleId: string | null;
  seed: number;
  grewUp?: string | null;
}): Door[] {
  const rng = seededRng(who.seed);
  const near = suggestedHome(who.grewUp)?.districts ?? [];
  const kinds = kindsFor(who.roleId);
  const dealt: Door[] = [];
  for (let i = 0; i < DEALT; i += 1) {
    const kind = kinds[i % kinds.length];
    const all = placesFor(who.roleId, kind).filter((key) => !dealt.some((d) => d.placeKey === key));
    const close = all.filter((key) => near.includes(districtOfPlace(key)!.key));
    const from = close.length ? close : all;
    dealt.push(doorAt(who.roleId, kind, from[Math.floor(rng() * from.length)]!));
  }
  return dealt;
}
/** The one with the light on: the book's own kind of home, or the first the company has. */
export const firstDoor = (doors: readonly Door[]): Door =>
  doors.find((d) => d.kind === data.first) ?? doors[0]!;

// ── The shelf ────────────────────────────────────────────────────────────

const POSSESSION = "most_valued_possession";
export const SHELF: ShelfThing[] = data.shelf.map((thing) => ({
  ...thing,
  stands: keepsakesOf(null, thing.value)[0]!,
}));
export const shelfThing = (value: string | null | undefined): ShelfThing | null =>
  SHELF.find((thing) => thing.value === value) ?? null;
/** What putting it there says in the book's own Lifepath, which is what the room reads. */
export const shelved = (value: string): Record<string, LifepathEntryRecord> => ({
  [POSSESSION]: chooseLifepathEntry(POSSESSION, value),
});
/** What a saved Lifepath says is on the shelf. */
export const onTheShelf = (entries: Record<string, LifepathEntryRecord>): ShelfThing | null =>
  shelfThing(entries[POSSESSION]?.value);
