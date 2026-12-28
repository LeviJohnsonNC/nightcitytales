/**
 * The full shelves: every single thing somebody could walk out with, one tap away from a kit
 * that is already packed. The prices and the lists are the catalog's; what the packed kit
 * leaves in the purse is what there is to spend here.
 */
import {
  AMMUNITION,
  ammoFormFor,
  ammoForms,
  ammoTypeIsSoldEach,
  ammoTypeOptions,
  ammoVariantLabel,
  ARMOR,
  FASHION_SLOTS,
  FASHION_STYLES,
  fashionItemId,
  GEAR,
  getArmor,
  getFashion,
  getWeapon,
  leftIn,
  lineCost,
  PURSE,
  WEAPONS,
  type AmmoType,
  type CartLine,
} from "@/engine";
import type { ChargenState } from "@/features/chargen/store";
import { saying, youOf } from "./answers";
import { belongings, shelfNow } from "./street";

export type ShelfId = "guns" | "blades" | "armor" | "rounds" | "grenades" | "gear" | "clothes";
export const SHELVES: { id: ShelfId; name: string }[] = [
  { id: "guns", name: "Guns" },
  { id: "blades", name: "Blades" },
  { id: "armor", name: "Armor" },
  { id: "rounds", name: "Rounds" },
  { id: "grenades", name: "Grenades" },
  { id: "gear", name: "Gear" },
  { id: "clothes", name: "Clothes" },
];

type Goods = Omit<CartLine, "lineId" | "budget" | "qty">;
export type Stock = {
  key: string;
  name: string;
  /** Under which heading on its shelf, when it has any. */
  under?: string;
  /** One press buys all of these. A set of armor is two. */
  goods: Goods[];
  cost: number;
};

const costOf = (goods: Goods[]) =>
  goods.reduce((sum, g) => sum + lineCost({ ...g, lineId: "", qty: 1, budget: "gear" }), 0);
const stock = (name: string, goods: Goods[], under?: string): Stock => ({
  key: goods.map((g) => [g.itemId, g.variant].filter(Boolean).join(":")).join("+"),
  name,
  goods,
  cost: costOf(goods),
  ...(under && { under }),
});

const MELEE = "Melee Weapon";
const variantsOf = (weapon: object) => (weapon as { variants?: string[] }).variants;
const weapons = (melee: boolean): Stock[] =>
  WEAPONS.filter((w) => (w.skill === MELEE) === melee).flatMap((w) =>
    (variantsOf(w) ?? [undefined]).map((variant) =>
      stock(variant ?? w.name, [{ kind: "weapon", itemId: w.id, ...(variant && { variant }) }]),
    ),
  );
const isShield = (itemId: string) => getArmor(itemId).locations.includes("shield");
const armor = (): Stock[] =>
  ARMOR.map((a) =>
    stock(
      a.name,
      a.locations.map((location) => ({
        kind: "armor",
        itemId: a.id,
        location,
        currentSp: a.sp,
      })),
    ),
  );

const GRENADE: AmmoType = "Grenade";
const ARROW: AmmoType = "Arrow";
const SHELL: AmmoType = "Shotgun Shell";
/** What the gun in their hands takes, so a box of anything fits it. */
function chambered(state: ChargenState): AmmoType[] {
  const held = belongings(state).slots.find((s) => s.id === "hands")?.in;
  const gun = held?.lines.find((l) => l.kind === "weapon");
  if (!gun) return [];
  if (gun.itemId === "shotgun") return [SHELL];
  return getWeapon(gun.itemId).skill === "Archery" ? [ARROW] : [];
}
const ammo = (itemId: string, name: string, type: AmmoType) =>
  stock(name, [{ kind: "ammunition", itemId, variant: ammoVariantLabel(itemId, type) }]);
function rounds(state: ChargenState): Stock[] {
  const wants = chambered(state);
  const launches = everything(state).some(
    (l) => l.kind === "weapon" && ammoFormFor(l.itemId) === "rocket",
  );
  return AMMUNITION.flatMap((a) => {
    const all = ammoTypeOptions(a);
    const loose = all.filter((t) => !ammoTypeIsSoldEach(t));
    const type = wants.find((t) => loose.includes(t)) ?? loose[0];
    const rocket = launches && all.find((t) => ammoTypeIsSoldEach(t) && t !== GRENADE);
    return [
      ...(type ? [ammo(a.id, a.name, type)] : []),
      ...(rocket ? [ammo(a.id, `${a.name}, as a rocket`, rocket)] : []),
    ];
  });
}
const grenades = (): Stock[] =>
  AMMUNITION.filter((a) => ammoTypeOptions(a).includes(GRENADE)).map((a) =>
    ammo(a.id, a.name.replace("Ammunition", "grenade"), GRENADE),
  );
const clothes = (): Stock[] =>
  FASHION_STYLES.flatMap((style) =>
    FASHION_SLOTS.map((slot) => {
      const itemId = fashionItemId(style.id, slot);
      return stock(getFashion(itemId).name, [{ kind: "fashion", itemId }], style.name);
    }),
  );

const everything = (state: ChargenState) => belongings(state).loadout.lines;

/** What is on a shelf. What nobody could ever afford tonight is not. */
export function stockOn(shelf: ShelfId, state: ChargenState): Stock[] {
  const all = {
    guns: () => weapons(false),
    blades: () => weapons(true),
    armor,
    rounds: () => rounds(state),
    grenades,
    gear: () => GEAR.map((g) => stock(g.name, [{ kind: "gear", itemId: g.id }])),
    clothes,
  }[shelf]();
  return all.filter((s) => s.cost <= PURSE);
}

const same = (line: CartLine, goods: Goods) =>
  line.kind === goods.kind &&
  line.itemId === goods.itemId &&
  (line.variant ?? null) === (goods.variant ?? null) &&
  (line.location ?? null) === (goods.location ?? null);
/** How many of it they took off the shelf, and whether some was in the kit already. */
export function haveOf(state: ChargenState, item: Stock): { taken: number; packed: boolean } {
  const [goods] = item.goods;
  const kit = belongings(state).slots.flatMap((s) => s.in?.lines ?? []);
  return {
    taken: shelfNow(state).find((l) => same(l, goods!))?.qty ?? 0,
    packed: kit.some((l) => l.itemId === goods!.itemId && l.kind === goods!.kind),
  };
}

const isSuit = (l: { kind: string; itemId: string }) => l.kind === "armor" && !isShield(l.itemId);
/** Take one, or why not. A suit of armor goes on instead of the one they have on. */
export function take(
  state: ChargenState,
  item: Stock,
): { patch: Partial<ChargenState> } | { why: string } {
  const { slots, purse, loadout } = belongings(state);
  const suit = isSuit(item.goods[0]!);
  const shield = item.goods[0]!.kind === "armor" && !suit;
  if (shield && loadout.lines.some((l) => l.kind === "armor" && isShield(l.itemId)))
    return { why: "You only have the one arm for it." };
  const back = slots.find((s) => s.id === "back")!;
  const old = suit ? shelfNow(state).filter(isSuit) : [];
  if (old.some((l) => l.itemId === item.goods[0]!.itemId)) return { why: "You have it on." };
  const freed = suit ? (back.in?.cost ?? 0) + old.reduce((sum, l) => sum + lineCost(l), 0) : 0;
  const short = item.cost - leftIn(purse) - freed;
  if (short > 0) return { why: `Needs ${short}eb more` };
  let lines = state.loadout.lines.filter((l) => !old.includes(l));
  for (const goods of item.goods) {
    const at = lines.find((l) => l.kind !== "cyberware" && same(l, goods));
    lines = at
      ? lines.map((l) => (l === at ? { ...l, qty: l.qty + 1 } : l))
      : [...lines, { ...goods, qty: 1, budget: "gear", lineId: nextId(lines) }];
  }
  return {
    patch: {
      ...(suit && back.in && saying(state, { kit: { ...asPicked(slots), back: "" } })),
      loadout: { ...state.loadout, lines },
    },
  };
}
const asPicked = (slots: ReturnType<typeof belongings>["slots"]) =>
  Object.fromEntries(slots.map((s) => [s.id, s.in?.id ?? ""]));
const nextId = (lines: readonly CartLine[]) => {
  const used = lines.map((l) => Number(/^shelf-(\d+)$/.exec(l.lineId)?.[1] ?? -1));
  return `shelf-${Math.max(-1, ...used) + 1}`;
};

/** Put one back. */
export function putBack(state: ChargenState, item: Stock): Partial<ChargenState> {
  const lines = state.loadout.lines.flatMap((l) => {
    if (l.kind === "cyberware" || !item.goods.some((g) => same(l, g))) return [l];
    return l.qty > 1 ? [{ ...l, qty: l.qty - 1 }] : [];
  });
  // Their own armor is still in the bag it came out of.
  const bare = isSuit(item.goods[0]!) && youOf(state).kit?.back === "";
  const { back: _, ...rest } = youOf(state).kit ?? {};
  return {
    ...(bare && saying(state, { kit: Object.keys(rest).length ? rest : null })),
    loadout: { ...state.loadout, lines },
  };
}
