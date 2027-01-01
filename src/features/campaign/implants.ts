import { getCyberware, hasCyberware } from "@/engine/catalog";
import { foundationKindsFor } from "@/engine/cyberwareInstall";
import { resolvePackageCyberware } from "@/engine/packageCatalog";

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

/** Early packages stored printed names and no parent keys. Keep unidentified
 * rows visible on the sheet, and infer a mount only when it is unambiguous.
 * The sheet, clinic and goal tracker must count the same occupied slots. */
export function catalogImplants<T extends Implant>(input: readonly T[]) {
  const unmatched: string[] = [];
  const rows = input.flatMap((row) => {
    const id = hasCyberware(row.item_id) ? row.item_id : resolvePackageCyberware(row.item_id);
    if (!id) {
      unmatched.push(row.item_id);
      return [];
    }
    return [{ ...row, item_id: id, item: getCyberware(id) }];
  });
  const installed = inInstallationOrder(rows).map((row) => {
    const kinds = foundationKindsFor(row.item_id);
    const bases = rows.filter((other) => kinds.includes(other.item_id));
    const parent = row.foundational_for ?? (bases.length === 1 ? bases[0]!.id : null);
    return { ...row, foundational_for: parent };
  });
  return { installed, unmatched };
}

export const campaignImplants = (rows: readonly Implant[]) =>
  catalogImplants(rows).installed.map((row) => ({
    id: row.id,
    itemId: row.item_id,
    foundationId: row.foundational_for,
  }));
