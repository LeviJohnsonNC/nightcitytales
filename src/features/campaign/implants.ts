import { hasCyberware } from "@/engine/catalog";

export type Implant = {
  id: string;
  item_id: string;
  foundational_for?: string | null;
  source_character_cyberware_id?: string | null;
  installed_day?: number;
  created_at?: string;
};

export function inInstallationOrder<T extends Implant>(input: readonly T[]) {
  // Match a saved character and its campaign copy even if fetch order changes.
  // New purchases come after the original character's foundations.
  return input
    .filter((r) => hasCyberware(r.item_id))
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

/** Keep slot occupancy and side selection identical in the scan and the clinic. */
export const campaignImplants = (rows: readonly Implant[]) =>
  inInstallationOrder(rows).map((row) => ({
    id: row.id,
    itemId: row.item_id,
    foundationId: row.foundational_for ?? null,
  }));
