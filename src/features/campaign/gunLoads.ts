/** What kind of round each of the player's guns has in it.
 *
 * A magazine is all of one kind. The number in it is on the gun's own row, which has nowhere to
 * say which kind they are, so that is here, by the row's id, and nothing is said about a gun
 * with the ordinary sort in it. */
import {
  listCampaignFlags,
  setCampaignFlag,
  type CampaignFlag,
  type CampaignInventoryItem,
  type Json,
} from "@/lib/backend";
import { ammoFormFor } from "@/engine";
import { ROUNDS, SKIRMISH, takesOf, type GunId, type RoundId } from "@/engine/skirmish";

export const GUN_LOADS_FLAG = "gun_loads";
export type GunLoads = Record<string, RoundId>;

const KINDS = SKIRMISH.kit.rounds as Record<string, RoundId | undefined>;
const GUNS = SKIRMISH.kit.guns as Record<string, GunId | undefined>;
/** What kind of round a row of ammunition is, once it is known to be rounds. */
export const roundKindOf = (itemId: string): RoundId => KINDS[itemId] ?? "basic";

export function readLoads(flags: readonly Pick<CampaignFlag, "flag" | "value">[]): GunLoads {
  const value = flags.find((f) => f.flag === GUN_LOADS_FLAG)?.value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([id, kind]) => {
      const known = ROUNDS.find((r) => r === kind);
      return known ? [[id, known]] : [];
    }),
  );
}
/** Safe to ask for twice: what is in a gun is a fact, not a cost. */
export async function setLoads(campaignId: string, changed: GunLoads): Promise<void> {
  if (!Object.keys(changed).length) return;
  const now = readLoads(await listCampaignFlags(campaignId));
  await setCampaignFlag(campaignId, GUN_LOADS_FLAG, { ...now, ...changed } as unknown as Json);
}

/** The rows a reload of this gun comes out of: more of what is in it, or the ordinary kind, or
 * whatever else goes in it. Rows of anything it does not take are left alone. */
export function rowsToLoad(
  weapon: Pick<CampaignInventoryItem, "id" | "item_id">,
  rows: CampaignInventoryItem[],
  loads: GunLoads,
): { rows: CampaignInventoryItem[]; kind: RoundId | null; was: RoundId | null } {
  const gun = GUNS[weapon.item_id];
  if (!gun || ammoFormFor(weapon.item_id) !== "rounds") return { rows, kind: null, was: null };
  const takes = takesOf(gun);
  const was = loads[weapon.id] ?? takes[0]!;
  const fits = rows.filter((r) => takes.includes(roundKindOf(r.item_id)));
  const kinds = fits.map((r) => roundKindOf(r.item_id));
  const kind = [was, "basic" as const, ...kinds].find((k) => kinds.includes(k)) ?? null;
  return { rows: fits.filter((r) => roundKindOf(r.item_id) === kind), kind, was };
}
