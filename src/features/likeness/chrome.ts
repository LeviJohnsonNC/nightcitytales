/** Only installed rows can contribute hardware. The figure never decides whether a
 * weapon can be used, which bonuses apply, or what the player has paid for. */
import { CYBERWARE } from "@/engine/catalog";
import type { Side, Site, Placement } from "@/engine/likeness";
import type { Appearance } from "../play/people/appearance";
import { legacyFace } from "./equipment";

export type Implant = {
  id: string;
  item_id: string;
  foundational_for?: string | null;
  source_character_cyberware_id?: string | null;
  installed_day?: number;
  created_at?: string;
};
export const FIRST: Record<Site, Side> = { arm: "left", leg: "right", eye: "right", ear: "left" };
const foundations = new Map<string, Site>([
  ["cyberarm", "arm"],
  ["cyberleg", "leg"],
  ["cybereye", "eye"],
  ["cyberaudio_suite", "ear"],
]);
const names = new Map(CYBERWARE.map((c) => [c.id, c.name]));
const covers = ["realskinn_covering", "plastic_covering", "superchrome_covering"] as const;
type Finish = (typeof covers)[number] | "alloy";
export type Limb = { site: Site; side: Side; finish: Finish; options: string[] };
export type Mechanism =
  | "wolvers"
  | "rippers"
  | "scratchers"
  | "slice_n_dice"
  | "popup_melee"
  | "popup_ranged"
  | "popup_grenade_launcher"
  | "talon_foot";
export const mechanisms: readonly Mechanism[] = [
  "wolvers",
  "rippers",
  "scratchers",
  "slice_n_dice",
  "popup_melee",
  "popup_ranged",
  "popup_grenade_launcher",
  "talon_foot",
];
export type Device = { kind: Mechanism; side: Side; name: string };
export type Chrome = {
  sites: Limb[];
  devices: Device[];
  installed: { name: string; side?: Side }[];
  techhair: boolean;
  chemskin: boolean;
  tattoo: boolean;
  threading: boolean;
  watch: boolean;
  links: boolean;
  woman: boolean;
  color: string;
  metalgear: boolean;
  sleeves: boolean;
};
export const otherSide = (s: Side) => (s === "left" ? "right" : "left");
export const sign = (s: Side) => (s === "right" ? 1 : -1);
export function inInstallationOrder<T extends Implant>(input: readonly T[]) {
  // Match a saved character and its campaign copy even if fetch order changes.
  // New purchases come after the original character's foundations.
  return input
    .filter((r) => names.has(r.item_id))
    .sort(
      (a, b) =>
        Number(!!b.source_character_cyberware_id) - Number(!!a.source_character_cyberware_id) ||
        (a.installed_day ?? 0) - (b.installed_day ?? 0) ||
        (!a.source_character_cyberware_id && !b.source_character_cyberware_id
          ? (a.created_at ?? "").localeCompare(b.created_at ?? "")
          : 0) ||
        (a.source_character_cyberware_id ?? a.id).localeCompare(
          b.source_character_cyberware_id ?? b.id,
        ),
    );
}

/** The same first-side preference on the saved figure and a dry fitting.
 * Additional mounts have no named side. */
export function foundationSide(itemId: string, index: number, placement: Placement = {}) {
  const site = foundations.get(itemId);
  if (!site || index < 0 || index > 1) return undefined;
  const first = placement[site] ?? FIRST[site];
  return index ? otherSide(first) : first;
}

export function installedParts(input: readonly Implant[], placement: Placement = {}) {
  const rows = inInstallationOrder(input);
  const sites: Limb[] = [];
  const attached = new Map<string, Limb>();
  const first = (site: Site) => placement[site] ?? FIRST[site];
  for (const r of rows) {
    const site = foundations.get(r.item_id);
    if (!site) continue;
    const count = sites.filter((l) => l.site === site).length;
    const side = foundationSide(r.item_id, count, placement);
    if (!side) continue;
    const limb: Limb = { site, side, options: [], finish: "alloy" };
    sites.push(limb);
    attached.set(r.id, limb);
    if (r.source_character_cyberware_id) attached.set(r.source_character_cyberware_id, limb);
  }
  const devices: Device[] = [];
  const installed = rows.map((r) => {
    const name = names.get(r.item_id)!;
    const base = r.foundational_for ? attached.get(r.foundational_for) : undefined;
    if (base) {
      base.options.push(r.item_id);
      const cover = covers.find((v) => v === r.item_id);
      if (cover && (base.site === "arm" || base.site === "leg")) base.finish = cover;
    }
    const kind = mechanisms.find((m) => m === r.item_id);
    const site = kind === "talon_foot" ? "leg" : "arm";
    // Natural hands/feet can carry several of the blades. Don't invent a
    // chrome arm for one. A lost parent never moves an attachment across.
    const side =
      (base ?? attached.get(r.id))?.side ?? (kind && !r.foundational_for ? first(site) : undefined);
    if (
      kind &&
      side &&
      (!base || base.site === site) &&
      !devices.some((d) => d.kind === kind && d.side === side)
    )
      devices.push({ kind, side, name });
    return { name, ...(side && { side }) };
  });
  return { sites, devices, installed };
}

export function withChrome(look: Appearance, rows: readonly Implant[] = []): Appearance {
  if (!rows.length) return look;
  const parts = installedParts(rows, look.likeness?.placement);
  if (!parts.installed.length) return look;
  const has = (id: string) => rows.some((r) => r.item_id === id);
  const chrome: Chrome = {
    ...parts,
    woman: look.build === "w",
    techhair: has("techhair"),
    chemskin: has("chemskin"),
    tattoo: has("light_tattoo"),
    threading: has("emp_threading"),
    watch: has("skinwatch") || has("biomonitor"),
    links: has("interface_plugs"),
    color: look.likeness?.accent ?? "#42ffeb",
    metalgear: look.kit?.body?.id === "metalgear",
    sleeves: !["ribbed", "clubber"].includes(look.kit?.layer ?? ""),
  };
  const head =
    chrome.techhair ||
    chrome.chemskin ||
    chrome.threading ||
    chrome.tattoo ||
    chrome.sites.some((l) => l.site === "eye" || l.site === "ear");
  return { ...look, chrome, ...(head && !look.likeness && { likeness: legacyFace(look) }) };
}

/** Review routes and old package lines have IDs in list order. Bind options
 * to the most recent matching foundation for the visual sample only. */
export function sampleImplants(ids: string[]): Implant[] {
  const seen: Implant[] = [];
  for (const id of ids) {
    const item = CYBERWARE.find((c) => c.id === id);
    if (!item) continue;
    const base = [...seen]
      .reverse()
      .find((r) =>
        covers.some((c) => c === id)
          ? ["cyberarm", "cyberleg"].includes(r.item_id)
          : item.requires === r.item_id,
      );
    seen.push({
      id: "example-" + String(seen.length).padStart(3, "0"),
      item_id: id,
      foundational_for: base?.id ?? null,
    });
  }
  return seen;
}
