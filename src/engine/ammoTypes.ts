/**
 * Ammunition comes in several delivery types, and the price line in
 * src/data/rules/catalog.json is quantity-dependent: bullets, slugs, shells and
 * arrows are sold "per 10", while grenades and rockets are sold each.
 *
 * The catalog stores the legality of each ammo as printed prose
 * ("Arrows, Bullets, and Slugs"). Nothing here invents a value: every option is
 * expanded from those printed phrases, and an unrecognised phrase throws rather
 * than being guessed at.
 */
import { AMMUNITION, getAmmunition, getWeapon, type CatalogAmmunition } from "./catalog";

export type AmmoType =
  | "Bullet (Pistol)"
  | "Bullet (Rifle)"
  | "Bullet (Slug)"
  | "Shotgun Shell"
  | "Arrow"
  | "Grenade"
  | "Rocket";

/** Every delivery type the catalog's ammunition prose refers to. */
export const AMMO_TYPES: AmmoType[] = [
  "Bullet (Pistol)",
  "Bullet (Rifle)",
  "Bullet (Slug)",
  "Shotgun Shell",
  "Arrow",
  "Grenade",
  "Rocket",
];

/** Grenades and rockets are priced each; everything else is priced per 10. */
const SOLD_EACH: AmmoType[] = ["Grenade", "Rocket"];

export function ammoTypeIsSoldEach(type: AmmoType): boolean {
  return SOLD_EACH.includes(type);
}

/** Printed unit line for one delivery type, e.g. "per 10 units" or "each". */
export function ammoUnitFor(type: AmmoType): string {
  return ammoTypeIsSoldEach(type) ? "each" : "per 10 units";
}

/** Plural nouns as the catalog prose writes them. */
const PHRASE_WORDS: Record<string, AmmoType[]> = {
  arrow: ["Arrow"],
  arrows: ["Arrow"],
  bullet: ["Bullet (Pistol)", "Bullet (Rifle)"],
  bullets: ["Bullet (Pistol)", "Bullet (Rifle)"],
  slug: ["Bullet (Slug)"],
  slugs: ["Bullet (Slug)"],
  grenade: ["Grenade"],
  grenades: ["Grenade"],
  rocket: ["Rocket"],
  rockets: ["Rocket"],
  "shotgun shell": ["Shotgun Shell"],
  "shotgun shells": ["Shotgun Shell"],
  "bullet (pistol)": ["Bullet (Pistol)"],
  "bullet (rifle)": ["Bullet (Rifle)"],
  "bullet (slug)": ["Bullet (Slug)"],
};

function wordsOf(phrase: string): AmmoType[] {
  return phrase
    .replace(/\bonly\b/gi, "")
    .split(/,|\band\b/i)
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
    .flatMap((part) => {
      const hit = PHRASE_WORDS[part];
      if (!hit) {
        throw new Error(
          `Unrecognised ammunition type phrase "${part}" (src/data/rules/catalog.json → ammunition.types)`,
        );
      }
      return hit;
    });
}

function expandPhrase(phrase: string): AmmoType[] {
  const except = /^all except (.+)$/i.exec(phrase.trim());
  if (except) {
    const excluded = wordsOf(except[1]!);
    return AMMO_TYPES.filter((t) => !excluded.includes(t));
  }
  return wordsOf(phrase);
}

/** The delivery types a given ammunition row may be bought as, in catalog order. */
export function ammoTypeOptions(ammo: CatalogAmmunition | string): AmmoType[] {
  const row = typeof ammo === "string" ? getAmmunition(ammo) : ammo;
  const found = row.types.flatMap(expandPhrase);
  const unique = AMMO_TYPES.filter((t) => found.includes(t));
  if (unique.length === 0) {
    throw new Error(
      `No ammunition types resolved for "${row.id}" (src/data/rules/catalog.json → ammunition.types)`,
    );
  }
  return unique;
}

/** True when the row offers a real choice the player has to make. */
export function ammoNeedsTypeChoice(ammo: CatalogAmmunition | string): boolean {
  return ammoTypeOptions(ammo).length > 1;
}

/** Label used on a cart line, e.g. "Armor-Piercing Ammunition — Grenade (each)". */
export function ammoVariantLabel(ammo: CatalogAmmunition | string, type: AmmoType): string {
  const row = typeof ammo === "string" ? getAmmunition(ammo) : ammo;
  return `${row.name} — ${type} (${ammoUnitFor(type)})`;
}

/** Every ammunition row with its resolved type options. */
export const AMMO_TYPE_OPTIONS: Record<string, AmmoType[]> = Object.fromEntries(
  AMMUNITION.map((a) => [a.id, ammoTypeOptions(a)]),
);

/**
 * What a carried row of ammunition is in the hand: loose rounds, something to
 * throw, or something for a rocket launcher.
 *
 * Any loose round fits any gun, as it always has here, so the four kinds of
 * bullet, the shells and the arrows are one thing. A grenade is not, and used to
 * be counted as one more bullet.
 */
export type AmmoForm = "rounds" | "grenade" | "rocket";
const FORMS: AmmoForm[] = ["rounds", "grenade", "rocket"];
const formOfType = (type: AmmoType): AmmoForm =>
  type === "Grenade" ? "grenade" : type === "Rocket" ? "rocket" : "rounds";

const sold = new Map<string, AmmoForm[]>();
/** The forms a catalog row is sold in, loose rounds first. */
export function ammoForms(itemId: string): AmmoForm[] {
  let forms = sold.get(itemId);
  if (!forms) {
    const found = ammoTypeOptions(itemId).map(formOfType);
    sold.set(itemId, (forms = FORMS.filter((f) => found.includes(f))));
  }
  return forms;
}
/** How many of it one printed price buys: ten rounds, or one grenade. */
export const ammoPerPrice = (form: AmmoForm) => (form === "rounds" ? 10 : 1);

/** What paying the printed price so many times puts in the pocket. For ammunition that is what
 * was in the box and not the box, in the form asked for if it is sold that way. */
export function boughtAs(
  kind: string,
  itemId: string,
  times: number,
  asked?: AmmoForm,
): { quantity: number; notes?: string; form?: AmmoForm } {
  if (kind !== "ammunition") return { quantity: times };
  const forms = ammoForms(itemId);
  const form = forms.find((f) => f === asked) ?? forms[0]!;
  const notes = ammoNote(itemId, form);
  return { quantity: times * ammoPerPrice(form), form, ...(notes && { notes }) };
}

const BOXED = / \(per 10 units\)$/;
/** What a line of ammunition bought at creation is saved as: what was in the boxes, and which
 * kind it was, which is what `boxesOf` reads back. */
export function boxedAs(line: { itemId: string; qty: number; variant?: string | null }) {
  const form = ammoFormOf({ item_id: line.itemId, notes: line.variant });
  return {
    quantity: line.qty * ammoPerPrice(form),
    notes: line.variant?.replace(BOXED, "") ?? null,
  };
}
type Saved = { item_id: string; quantity: number; notes: string | null };
/** Whether a saved row counts boxes. Every one did, before `boxedAs` opened them. */
const unopenedBoxes = ({ notes }: Saved) => BOXED.test(notes ?? "");
/** What is in the boxes a saved row still counts, or null when it counts rounds. */
export const roundsInBoxes = (row: Saved): number | null =>
  unopenedBoxes(row) ? row.quantity * ammoPerPrice(ammoFormOf(row)) : null;
/** The line a saved row was bought as. */
export function boxesOf(row: Saved) {
  const { notes } = row;
  const form = ammoFormOf(row);
  const unopened = form !== "rounds" || unopenedBoxes(row);
  const type = AMMO_TYPES.find((t) => notes?.includes(` — ${t}`));
  return {
    qty: unopened ? row.quantity : Math.max(1, Math.ceil(row.quantity / ammoPerPrice(form))),
    ...(type && { variant: ammoVariantLabel(row.item_id, type) }),
  };
}

/** What a carried row is, from what was written on it when it was got, or from the catalog
 * where that only sells it one way: a flashbang is a grenade whatever its row says. */
export function ammoFormOf(row: { item_id: string; notes?: string | null | undefined }): AmmoForm {
  const said = /\b(grenade|rocket)\b/i.exec(row.notes ?? "")?.[1]?.toLowerCase();
  if (said) return said as AmmoForm;
  try {
    return ammoForms(row.item_id)[0]!;
  } catch {
    return "rounds"; // from before the catalog, and it was a box of bullets
  }
}
/** What to write on a row so that `ammoFormOf` reads it back. Rounds need nothing said. */
export const ammoNote = (itemId: string, form: AmmoForm): string | null =>
  form === "rounds" ? null : ammoVariantLabel(itemId, form === "grenade" ? "Grenade" : "Rocket");

/** What one of them is called: "Flashbang Grenade", "Armor-Piercing Ammunition". */
export const ammoName = (itemId: string, form: AmmoForm) => {
  const { name } = getAmmunition(itemId);
  return form === "rounds"
    ? name
    : name.replace(/Ammunition$/, form === "grenade" ? "Grenade" : "Rocket");
};
/** So many of them: "20 rounds of Basic Ammunition", "2 Smoke Grenades". */
export const ammoCount = (itemId: string, form: AmmoForm, n: number) =>
  form === "rounds"
    ? `${n} round${n === 1 ? "" : "s"} of ${ammoName(itemId, form)}`
    : `${n} ${ammoName(itemId, form)}${n === 1 ? "" : "s"}`;

/** What a weapon is loaded with. */
export function ammoFormFor(weaponId: string): AmmoForm {
  try {
    const { name } = getWeapon(weaponId);
    if (/\bgrenade\b/i.test(name)) return "grenade";
    return /\brocket\b/i.test(name) ? "rocket" : "rounds";
  } catch {
    return "rounds";
  }
}
