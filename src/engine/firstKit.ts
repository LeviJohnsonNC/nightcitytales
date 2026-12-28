/**
 * What a new character walks out of the door with.
 *
 * Six slots, already packed: what is in their hands is whatever the way they work uses, and
 * the rest is their Role's. There is one purse. What the chair and an expensive outfit took
 * out of it is gone, the kit is packed with what is left, and what nobody spends is theirs.
 *
 * Only what the player decided is ever kept (the pieces in the chair, anything bought off
 * the shelves, and the kit once they have touched it). The rest is worked out here each time
 * it is read, so an answer changed three scenes back can never leave somebody holding
 * something they no longer paid for. The lists are ours (`first-kit.json`, house rule). Pure.
 */
import data from "@/data/rules/first-kit.json";
import { ammoVariantLabel, type AmmoType } from "./ammoTypes";
import {
  COMPLETE_PACKAGE_BUDGETS,
  getArmor,
  getWeapon,
  type ArmorLocation,
  type ItemKind,
} from "./catalog";
import { chromeCost } from "./firstChrome";
import { lineCost, type CartLine, type Loadout } from "./loadout";
import { firstOutfit, outfitPieces, outfitTerms } from "./outfits";
import { presetsFor } from "./skillPresets";

export type KitSlot = "hands" | "belt" | "back" | "trade" | "pocket" | "other";
/** One thing that could be in a slot. A gun comes with something to put in it. */
export type KitOption = { id: string; name: string; lines: CartLine[]; cost: number };
export type PackedSlot = {
  id: KitSlot;
  name: string;
  options: KitOption[];
  /** Null for a slot somebody emptied, or could not fill. */
  in: KitOption | null;
};
/** What the player put where, once they have touched it. An empty string is an empty slot. */
export type KitPicks = Partial<Record<KitSlot, string>>;

type Item = {
  kind: string;
  item: string;
  times?: number;
  variant?: string;
  type?: string;
  on?: string;
};
type RoleKit = {
  hands: string;
  melee?: string[];
  belt: string[];
  trade: string[];
  other: string[];
  must?: Partial<Record<KitSlot, string>>;
  fitted?: { item: string; trade: string[] };
};
const OPTIONS = data.options as Record<string, { name: string; items: Item[] }>;
const ROLES = data.roles as Record<string, RoleKit>;
const HANDS = data.hands as Record<string, string[]>;
export const KIT_SLOTS = data.slots as { id: KitSlot; name: string }[];
const FIRST = data.first as KitSlot[];
const BY_HAND = "Melee Weapon";
/** Everything there is to spend on what is in somebody and what is on them. */
export const PURSE = COMPLETE_PACKAGE_BUDGETS.gearEurobucks;

const line =
  (slot: string, i: number) =>
  (item: Item): CartLine => ({
    lineId: `kit-${slot}-${i}-${item.item}`,
    kind: item.kind as ItemKind,
    itemId: item.item,
    qty: item.times ?? 1,
    budget: "gear",
    ...(item.variant && { variant: item.variant }),
    ...(item.type && { variant: ammoVariantLabel(item.item, item.type as AmmoType) }),
    ...(item.on && {
      location: item.on as ArmorLocation,
      currentSp: getArmor(item.item).sp,
    }),
  });
const option = (slot: KitSlot, id: string): KitOption => {
  const { name, items } = OPTIONS[id]!;
  const lines = items.map((item, i) => line(slot, i)(item));
  return { id, name, lines, cost: lines.reduce((sum, l) => sum + lineCost(l), 0) };
};

/** The first Skill in the way they work that anybody could hold a weapon with. */
export function weaponSkillOf(roleId: string, way: string | null): string {
  const preset = presetsFor(roleId).find((p) => p.id === way);
  const skills = [...(preset?.focus ?? []), ...(preset?.support ?? [])];
  return skills.find((name) => HANDS[name]) ?? ROLES[roleId]!.hands;
}
export type Packing = {
  roleId: string;
  way: string | null;
  /** Every piece they are leaving the chair with. */
  chrome: readonly string[];
  picks?: KitPicks | null;
};
const gunOf = (o: KitOption | undefined) => o?.lines.find((l) => l.kind === "weapon")?.itemId;

/** What could go in each slot, the one they would rather have first. */
function choices(who: Packing): Record<KitSlot, KitOption[]> {
  const role = ROLES[who.roleId]!;
  const skill = weaponSkillOf(who.roleId, who.way);
  const fitted = (item?: string) => !!item && who.chrome.includes(item);
  const of = (slot: KitSlot, ids: string[]) => ids.map((id) => option(slot, id));
  const hands = of("hands", (skill === BY_HAND && role.melee) || HANDS[skill]!);
  const held = gunOf(hands.find((o) => o.id === who.picks?.hands) ?? hands[0]);
  return {
    hands,
    belt: of("belt", skill === BY_HAND ? data.sidearms : role.belt).filter(
      (o) => gunOf(o) !== held || !held,
    ),
    back: of("back", data.back),
    trade: of("trade", fitted(role.fitted?.item) ? role.fitted!.trade : role.trade),
    pocket: of("pocket", fitted(data.phoneFitted.item) ? data.phoneFitted.pocket : data.pocket),
    other: of("other", role.other),
  };
}
const cheapest = (options: readonly KitOption[]) =>
  options.reduce((least, o) => (o.cost < least.cost ? o : least));
/** The least that will do in a slot: a weapon they can use, what they cannot work without, or
 * just the cheapest there is. */
function leastIn(who: Packing, slot: KitSlot, options: readonly KitOption[]): KitOption {
  const must = ROLES[who.roleId]!.must?.[slot];
  const skill = weaponSkillOf(who.roleId, who.way);
  const will = options.filter((o) =>
    slot === "hands" ? getWeapon(gunOf(o)!).skill === skill : !must || o.id === must,
  );
  return cheapest(will.length ? will : options);
}

/** What has to be left in the purse for a weapon they can use, something to stop a bullet and
 * whatever their work cannot be done without. */
export function kitFloor(who: Packing): number {
  const from = choices({ ...who, picks: null });
  const slots = ["hands", "back", "trade"] as const;
  return slots.reduce((sum, slot) => sum + leastIn(who, slot, from[slot]).cost, 0);
}

/** Pack it, with this much to spend. */
export function packKit(who: Packing, money: number): PackedSlot[] {
  const from = choices(who);
  const picks = who.picks ?? {};
  const packed = new Map<KitSlot, KitOption | null>();
  const spent = () => [...packed.values()].reduce((sum, o) => sum + (o?.cost ?? 0), 0);
  const fits = (slot: KitSlot, o: KitOption) =>
    spent() - (packed.get(slot)?.cost ?? 0) + o.cost <= money;
  const full = FIRST.filter((slot) => picks[slot] !== "");
  // The least of everything that has to be there. Then whatever they picked themselves, and
  // after that the best of the rest, for as long as the money lasts.
  for (const slot of full) {
    const least = leastIn(who, slot, from[slot]);
    if (fits(slot, least)) packed.set(slot, least);
  }
  for (const slot of [...full.filter((s) => picks[s]), ...full.filter((s) => !picks[s])]) {
    const picked = from[slot].filter((o) => o.id === picks[slot]);
    const better = [...picked, ...from[slot]].find((o) => fits(slot, o));
    if (better) packed.set(slot, better);
  }
  return KIT_SLOTS.map(({ id, name }) => ({
    id,
    name,
    options: from[id],
    in: packed.get(id) ?? null,
  }));
}
/** Whether one more pick could be paid for without leaving another slot with nothing in it. */
export function canPack(who: Packing, money: number, slot: KitSlot, id: string): boolean {
  const now = packKit(who, money);
  const then = packKit({ ...who, picks: { ...who.picks, [slot]: id } }, money);
  return then.every((s, i) => (s.id === slot ? s.in?.id === id : !!s.in || !now[i]!.in));
}

/** Where every eurobuck went. */
export type Purse = { all: number; chrome: number; clothes: number; shelf: number; kit: number };
export const leftIn = (p: Purse): number => p.all - p.chrome - p.clothes - p.shelf - p.kit;

export type FirstLoadout = Packing & {
  /** What the chair put in, and what came off the shelves. */
  lines: readonly CartLine[];
  outfit: string | null;
};
const isChrome = (l: CartLine) => l.kind === "cyberware";
/** The clothes, and whose money bought them. */
function clothes(roleId: string, outfit: string): CartLine[] {
  const { kind } = outfitTerms(outfit, roleId);
  return outfitPieces(outfit).map((itemId, i) => ({
    lineId: `outfit-${i}`,
    kind: "fashion",
    itemId,
    qty: 1,
    budget: kind === "yours" ? "fashion" : kind === "paid" ? "free" : "gear",
  }));
}
/** Everything somebody leaves creation with, worked out from what they decided. */
export function firstLoadout(who: Omit<FirstLoadout, "chrome">): {
  loadout: Loadout;
  slots: PackedSlot[];
  purse: Purse;
} {
  const chrome = who.lines.filter(isChrome);
  const shelf = who.lines.filter((l) => !isChrome(l));
  const worn = clothes(who.roleId, who.outfit ?? firstOutfit(who.roleId));
  const paid = (lines: readonly CartLine[]) =>
    lines.reduce((sum, l) => sum + (l.budget === "gear" ? lineCost(l) : 0), 0);
  const gone = {
    all: PURSE,
    chrome: chromeCost(chrome),
    clothes: paid(worn),
    shelf: paid(shelf),
  };
  const slots = packKit(
    { ...who, chrome: chrome.map((l) => l.itemId) },
    leftIn({ ...gone, kit: 0 }),
  );
  const kit = slots.flatMap((s) => s.in?.lines ?? []);
  return {
    loadout: { packageChoices: {}, lines: [...chrome, ...kit, ...shelf, ...worn] },
    slots,
    purse: { ...gone, kit: paid(kit) },
  };
}
