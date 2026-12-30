/**
 * Typed access to the v1 Night Market catalog in src/data/rules/catalog.json.
 * No value here is inferred: every number is read from the file.
 */
import finds from "@/data/rules/counter-finds.json";
import catalogData from "@/data/rules/catalog.json";
import { describeGadget, readGadget } from "./gadgets";
import { goodOf } from "./homeRoom/goods";
import { priceCategoryForCost } from "./priceCategory";

export type CatalogWeapon = {
  id: string;
  name: string;
  category: string;
  skill: string;
  damage: string;
  magazine: number | null;
  rof: number;
  handsRequired: string;
  concealable: boolean;
  cost: number;
  notes?: string | null;
  /** What a generic weapon can turn out to be: which knife, which bat. */
  variants?: string[];
};

export type ArmorLocation = "head" | "body" | "shield";

export type CatalogArmor = {
  id: string;
  name: string;
  sp: number | null;
  hp?: number | null;
  penalty: { stats: string[]; value: number } | null;
  cost: number;
  locations: ArmorLocation[];
  notes?: string | null;
};

export type CatalogAmmunition = {
  id: string;
  name: string;
  cost: number;
  unit: string;
  types: string[];
  notes?: string | null;
};

export type CatalogCyberware = {
  id: string;
  name: string;
  category: string;
  install: string;
  cost: number;
  /** Preset flat Humanity Loss used at Character Generation. */
  humanityLoss: number;
  humanityLossDice: string | null;
  slotsUsed: number;
  requires: string | null;
  foundational: boolean;
  providesSlots: number | null;
  notes?: string | null;
};

export type CatalogGear = {
  id: string;
  name: string;
  cost: number;
  priceCategory: string;
  description?: string | null;
  notes?: string | null;
};

export const WEAPONS = catalogData.weapons as CatalogWeapon[];
export const GEAR = (catalogData as unknown as { gear: CatalogGear[] }).gear;
export const ARMOR = catalogData.armor as unknown as CatalogArmor[];
export const AMMUNITION = catalogData.ammunition as CatalogAmmunition[];
export const CYBERWARE = catalogData.cyberware as CatalogCyberware[];

/* ------------------------------------------------------------------ fashion */

export type FashionStyle = { id: string; name: string; prices: Record<string, number> };

/** Garment slots, in the printed order from catalog.json → fashion._slots. */
export const FASHION_SLOTS = (
  catalogData as unknown as {
    fashion: { _slots: string[] };
  }
).fashion._slots;

export const FASHION_STYLES = (
  catalogData as unknown as {
    fashion: { styles: FashionStyle[] };
  }
).fashion.styles;

export const FASHION_RULES = (
  catalogData as unknown as {
    fashion: { _note: string; _budgetRule: string; _source: string };
  }
).fashion;

const FASHION_STYLES_BY_ID = new Map(FASHION_STYLES.map((s) => [s.id, s]));

/** A fashion purchase is one style/slot pair, addressed as "fashion:<styleId>:<slot>". */
export function fashionItemId(styleId: string, slot: string): string {
  return `fashion:${styleId}:${slot}`;
}

export type CatalogFashion = {
  id: string;
  name: string;
  styleId: string;
  slot: string;
  cost: number;
};

export function getFashion(id: string): CatalogFashion {
  const [prefix, styleId, slot] = id.split(":");
  const style = prefix === "fashion" && styleId ? FASHION_STYLES_BY_ID.get(styleId) : undefined;
  const cost = style && slot ? style.prices[slot] : undefined;
  if (!style || !slot || cost === undefined) {
    throw new Error(`Unknown fashion piece "${id}" (src/data/rules/catalog.json → fashion)`);
  }
  return { id, name: `${style.name} ${slot}`, styleId: style.id, slot, cost };
}

export const CATALOG_RULES = catalogData._rules;

export type InstallLevel = "Mall" | "Clinic" | "Hospital";

export type RipperdocRules = {
  procedureMinutesPerInstall: number;
  procedureSource: string;
  recoveryDays: Record<InstallLevel, number>;
  recoverySource: string;
  appointmentDelayDaysByDisposition: {
    hostile: null;
    cold: number;
    neutral: number;
    warm: number;
  };
  appointmentSource: string;
  paired: string[];
  exclusiveGroups: Record<string, string[]>;
  requiresAnyFoundation: Record<string, string[]>;
};

export const RIPPERDOC_RULES = CATALOG_RULES.ripperdoc as RipperdocRules;

/** Row counts the file itself flags as not yet extracted. */
export const CATALOG_PENDING = catalogData._pending as string[];

export type ItemKind =
  | "weapon"
  | "armor"
  | "ammunition"
  | "cyberware"
  | "fashion"
  | "gear"
  /** Something for where they live (`homeRoom/goods.ts`). It goes in the room, never in the kit. */
  | "home";

const WEAPONS_BY_ID = new Map(WEAPONS.map((w) => [w.id, w]));
const ARMOR_BY_ID = new Map(ARMOR.map((a) => [a.id, a]));
const AMMO_BY_ID = new Map(AMMUNITION.map((a) => [a.id, a]));
const CYBER_BY_ID = new Map(CYBERWARE.map((c) => [c.id, c]));
// Carried local finds have descriptions and resale values, but do not enter
// the generic GEAR list used at creation, by the Fixer or in Aftermath.
const GEAR_BY_ID = new Map(GEAR.map((g) => [g.id, g]));
for (const { id, name, cost, description } of finds.gear) {
  GEAR_BY_ID.set(id, {
    id,
    name,
    cost,
    description,
    priceCategory: priceCategoryForCost(cost) ?? "",
  });
}

export function getWeapon(id: string): CatalogWeapon {
  const w = WEAPONS_BY_ID.get(id);
  if (!w) throw new Error(`Unknown weapon "${id}" (src/data/rules/catalog.json → weapons)`);
  return w;
}
export function getArmor(id: string): CatalogArmor {
  const a = ARMOR_BY_ID.get(id);
  if (!a) throw new Error(`Unknown armor "${id}" (src/data/rules/catalog.json → armor)`);
  return a;
}
export function getAmmunition(id: string): CatalogAmmunition {
  const a = AMMO_BY_ID.get(id);
  if (!a) throw new Error(`Unknown ammunition "${id}" (src/data/rules/catalog.json → ammunition)`);
  return a;
}
export function getCyberware(id: string): CatalogCyberware {
  const c = CYBER_BY_ID.get(id);
  if (!c) throw new Error(`Unknown cyberware "${id}" (src/data/rules/catalog.json → cyberware)`);
  return c;
}

export type CatalogHome = { id: string; name: string; cost: number };
export function getHomeGood(id: string): CatalogHome {
  const g = goodOf(id);
  if (!g) throw new Error(`Unknown thing for a home "${id}" (src/data/rules/home-goods.json)`);
  return { id: g.id, name: g.name, cost: g.price };
}

/** True when an id names a catalog cyberware row (legacy rows may hold labels). */
export function hasCyberware(id: string): boolean {
  return CYBER_BY_ID.has(id);
}

export function getGear(id: string): CatalogGear {
  const g = GEAR_BY_ID.get(id) ?? gadgetAsGear(id) ?? looseAsGear(id);
  if (!g) throw new Error(`Unknown gear "${id}" (src/data/rules/catalog.json → gear)`);
  return g;
}

/**
 * A find (engine/gadgets.ts), read as a gear line, so everything that names,
 * prices or describes carried gear handles one without knowing finds exist.
 */
function gadgetAsGear(id: string): CatalogGear | undefined {
  const gadget = readGadget(id);
  if (!gadget) return undefined;
  return {
    id,
    name: gadget.name,
    cost: gadget.cost,
    priceCategory: priceCategoryForCost(gadget.cost) ?? "",
    description: describeGadget(gadget),
    notes: null,
  };
}

/**
 * Chrome that is in a bag and not in a body is gear until somebody puts it in: it can be
 * carried, shown and handed over like anything else. Its id says which chrome it is.
 */
const LOOSE = "loose.";
export const looseId = (cyberwareId: string): string => `${LOOSE}${cyberwareId}`;
export const isLoose = (gearId: string): boolean => gearId.startsWith(LOOSE);
function looseAsGear(id: string): CatalogGear | undefined {
  const chrome = isLoose(id) ? CYBER_BY_ID.get(id.slice(LOOSE.length)) : undefined;
  if (!chrome) return undefined;
  const { name, cost, notes } = chrome;
  return {
    id,
    name: `Loose ${name}`,
    cost,
    priceCategory: priceCategoryForCost(cost) ?? "",
    description: "Does nothing in a bag. Your ripperdoc puts it in without charging for the part.",
    notes: notes ?? null,
  };
}

export function itemName(kind: ItemKind, id: string): string {
  return catalogItem(kind, id).name;
}

export function itemCost(kind: ItemKind, id: string): number {
  return catalogItem(kind, id).cost;
}

export function catalogItem(
  kind: ItemKind,
  id: string,
):
  | CatalogWeapon
  | CatalogArmor
  | CatalogAmmunition
  | CatalogCyberware
  | CatalogFashion
  | CatalogGear
  | CatalogHome {
  switch (kind) {
    case "weapon":
      return getWeapon(id);
    case "armor":
      return getArmor(id);
    case "ammunition":
      return getAmmunition(id);
    case "cyberware":
      return getCyberware(id);
    case "fashion":
      return getFashion(id);
    case "gear":
      return getGear(id);
    case "home":
      return getHomeGood(id);
  }
}

/** Complete Package budgets, straight from catalog.json _rules. */
export const COMPLETE_PACKAGE_BUDGETS = CATALOG_RULES.completePackageBudgets;

/** Foundation slot counts and the non-foundational per-category cap. */
const OPTION_SLOT_RULES = CATALOG_RULES.optionSlots as unknown as {
  foundational: Record<
    string,
    { slots: number; perUnit?: boolean; maxInstalls?: number; notes?: string }
  >;
  nonFoundational: string;
  default: string;
};

export function foundationRule(id: string): {
  slots: number;
  perUnit?: boolean;
  maxInstalls?: number;
} {
  const rule = OPTION_SLOT_RULES.foundational[id];
  if (!rule) {
    throw new Error(
      `No option-slot rule for foundation "${id}" (src/data/rules/catalog.json → _rules.optionSlots.foundational)`,
    );
  }
  return rule;
}

/**
 * "a Character may still only implant 7 Option Slots worth of each category"
 * — parsed from _rules.optionSlots.nonFoundational so the number is not typed here.
 */
export const NON_FOUNDATIONAL_CATEGORY_SLOT_CAP: number | null = (() => {
  const match = /(\d+)\s+Option Slots/.exec(OPTION_SLOT_RULES.nonFoundational);
  return match ? Number(match[1]) : null;
})();

export const HUMANITY_LOSS_AT_CREATION_RULE = CATALOG_RULES.humanityLossAtCreation;
