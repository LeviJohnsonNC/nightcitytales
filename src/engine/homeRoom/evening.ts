/** A Life turn can show several things. The entry on the narration tells
 * the walkers how they happened. Only the visit flag remembers what is
 * still happening. Neither grants an invitation or a change of heart. */
import data from "@/data/rules/home-guests.json";
import type { Caller, KeptGuests, When } from "./guests";
import type { Seating } from "./together";
import { SHARED } from "./activities";

export const SEATED = ["sit", "talk", "watch", "coffee", "dinner", "cards", "toast"] as const;
export type Seated = (typeof SEATED)[number];
export const TOUCH = ["hug", "bump", "handshake", "comfort", "close"] as const;
export type Greeting = (typeof TOUCH)[number];
export const OCCASIONS = ["housewarming", "job", "survived", "friends"] as const;
export type Occasion = (typeof OCCASIONS)[number];
const ACTIONS = [
  ...SHARED,
  ...TOUCH,
  "welcome",
  "cards",
  "toast",
  "pause",
  "resume",
  "stand",
  "cook",
  "wash",
  "tidy",
  "water",
  "pet",
  "light",
  "photo",
  "introduce",
] as const;
export type AtHomeAction = (typeof ACTIONS)[number];
export type Companion = Pick<Caller, "key" | "name"> & {
  /** The player did not invite a scene-only person for a full visit. */
  visitor?: true;
  door?: true;
};
export type Cue = {
  kind: AtHomeAction;
  /** In addition to the player. A named host or helper comes first. */
  keys: string[];
  host?: true;
  seat?: Seating;
  lamp?: { id: number; on: boolean; was: boolean };
  pet?: "cat" | "dog";
  occasion?: Occasion;
};
export type HomeSequence = {
  visit: number;
  cast: Companion[];
  steps: Cue[];
};
export type Table = {
  visit: number;
  day: number;
  minute: number;
  kind: Seated;
  people: Companion[];
  seat?: Seating;
  paused?: true;
  occasion?: Occasion;
};
export type Remains = { cups?: number; bowls?: number; cards?: true };
export type Evening = {
  address: string;
  table?: Table;
  left?: Remains;
  last?: { kind: AtHomeAction; names: string[]; day: number; occasion?: Occasion };
};
export const isSeated = (kind: AtHomeAction): kind is Seated => SEATED.some((k) => k === kind);
export const isGreeting = (kind: AtHomeAction): kind is Greeting => TOUCH.some((k) => k === kind);

/** A willing response can allow a greeting between new acquaintances.
 * Declines, distance and privacy are checked before this is called. */
export function welcomes(
  kind: Greeting,
  person: Pick<Caller, "trusted" | "disposition">,
  returned = false,
) {
  if (person.disposition < 0) return false;
  return returned || !!person.trusted || person.disposition >= data.togetherAtHome.touch[kind];
}
export const MAX_STEPS = 6;
const whole = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
const text = (s: unknown): s is string => typeof s === "string" && s.length <= 160 && !!s.trim();
const seatOf = (s: unknown) => (s === "floor" || s === "chair" || s === "sofa" ? s : undefined);
const occasionOf = (s: unknown) => OCCASIONS.find((x) => x === s);
function peopleOf(raw: unknown) {
  if (!Array.isArray(raw) || raw.length > data.most) return;
  const people: Companion[] = [];
  for (const p of raw as Companion[]) {
    if (!text(p?.key) || !text(p.name) || people.some((q) => q.key === p.key)) return;
    people.push({
      key: p.key,
      name: p.name,
      ...(p.visitor === true && { visitor: true }),
      ...(p.door === true && { door: true }),
    });
  }
  return people;
}
export function readSequence(value: unknown): HomeSequence | null {
  const raw = value as Partial<HomeSequence> | undefined;
  const cast = peopleOf(raw?.cast);
  if (
    !cast ||
    !whole(raw?.visit) ||
    !Array.isArray(raw.steps) ||
    !raw.steps.length ||
    raw.steps.length > MAX_STEPS
  )
    return null;
  const steps: Cue[] = [];
  const inside = new Set(cast.filter((p) => !p.door).map((p) => p.key));
  for (const cue of raw.steps) {
    const kind = ACTIONS.find((k) => k === cue?.kind);
    if (
      !kind ||
      !Array.isArray(cue.keys) ||
      cue.keys.length > data.most ||
      new Set(cue.keys).size !== cue.keys.length
    )
      return null;
    const { keys, lamp, pet } = cue;
    if (kind === "welcome") {
      if (
        !keys.length ||
        keys.some((k) => inside.has(k) || !cast.some((p) => p.key === k && p.door))
      )
        return null;
      keys.forEach((k) => inside.add(k));
    } else if (keys.some((k) => !inside.has(k))) return null;
    if (
      (isGreeting(kind) && keys.length !== 1) ||
      (kind === "introduce" && keys.length < 2) ||
      (cue.host && !keys.length)
    )
      return null;
    if (
      kind === "light" &&
      (!whole(lamp?.id) || typeof lamp.on !== "boolean" || typeof lamp.was !== "boolean")
    )
      return null;
    if (kind === "pet" && pet !== "cat" && pet !== "dog") return null;
    const seat = seatOf(cue.seat),
      occasion = occasionOf(cue.occasion);
    if (kind === "toast" && !occasion) return null;
    steps.push({
      kind,
      keys: [...keys],
      ...(cue.host === true && { host: true }),
      ...(seat && { seat }),
      ...(kind === "light" && lamp && { lamp: { id: lamp.id, on: lamp.on, was: lamp.was } }),
      ...(kind === "pet" && pet && { pet }),
      ...(occasion && { occasion }),
    });
  }
  return { visit: raw.visit, cast, steps };
}

export function readEvening(value: unknown): Evening | undefined {
  const raw = value as Evening | undefined;
  if (!text(raw?.address)) return;
  const out: Evening = { address: raw.address };
  const { table, left, last } = raw;
  const people = peopleOf(table?.people);
  if (
    table &&
    people?.length &&
    !people.some((p) => p.door) &&
    isSeated(table.kind) &&
    whole(table.visit) &&
    whole(table.day) &&
    whole(table.minute) &&
    table.minute < 1440
  ) {
    const seat = seatOf(table.seat),
      occasion = occasionOf(table.occasion);
    out.table = {
      kind: table.kind,
      people,
      visit: table.visit,
      day: table.day,
      minute: table.minute,
      ...(seat && { seat }),
      ...(occasion && { occasion }),
      ...(table.paused === true && { paused: true }),
    };
  }
  if (left) {
    const stays: Remains = {};
    for (const what of ["cups", "bowls"] as const) {
      const n = left[what];
      if (whole(n) && n > 0 && n <= data.most + 1) stays[what] = n;
    }
    if (left.cards === true) stays.cards = true;
    if (Object.keys(stays).length) out.left = stays;
  }
  if (
    last &&
    ACTIONS.includes(last.kind) &&
    whole(last.day) &&
    Array.isArray(last.names) &&
    last.names.length <= data.most &&
    last.names.every(text)
  ) {
    const occasion = occasionOf(last.occasion);
    out.last = {
      kind: last.kind,
      names: [...last.names],
      day: last.day,
      ...(occasion && { occasion }),
    };
  }
  return out;
}
export function seatedNow(
  kept: KeptGuests,
  now: Pick<When, "day" | "minute" | "visit">,
  address: string,
) {
  const table = kept.evening?.table;
  if (
    !table ||
    kept.evening?.address !== address ||
    table.visit !== now.visit ||
    table.day !== now.day ||
    now.minute < table.minute ||
    now.minute - table.minute >= data.stay
  )
    return;
  const people = table.people.filter(
    (p) => !p.visitor || kept.here.some((g) => g.key === p.key && g.visit === now.visit),
  );
  return people.length ? { ...table, people } : undefined;
}
/** Leave the physical traces where they were. Getting up is never another meal. */
export function leaveTable(kept: KeptGuests, key?: string): KeptGuests {
  if (!kept.evening?.table) return kept;
  const { table, ...rest } = kept.evening;
  const people = key ? table.people.filter((p) => p.key !== key) : [];
  if (people.length === table.people.length) return kept;
  return { ...kept, evening: people.length ? { ...rest, table: { ...table, people } } : rest };
}
