import {
  GARAGE_HOLDOUT,
  GARAGE_LAYOUTS,
  GARAGE_PLAYTEST_LAYOUT,
  WAREHOUSE_MANIFEST,
  WAREHOUSE_OFFERED,
  derivedStatColumns,
  getArmor,
  weaponProfile,
  type StatBlock,
  type Mission,
} from "@/engine";
import { startCampaignForCharacter } from "@/features/campaign/newCampaign";
import { postHookOffer } from "@/features/life/postHookOffer";
import { OPENING_FLAG } from "@/features/opening/openingOps";
import { deleteCharacter, saveCompleteCharacter, setCampaignFlag } from "@/lib/backend";

/** Uses the MOVE 6, 40 HP and SP 7 setup from the route reviews. */
export function startWarehousePlaytest(): Promise<string> {
  return startCombatPlaytest(WAREHOUSE_MANIFEST, "Warehouse Playtest");
}

export function startGaragePlaytest(seed: number): Promise<string> {
  if (!GARAGE_LAYOUTS.some((layout) => layout.seed === seed))
    return Promise.reject(new Error("Choose a garage layout."));
  return startCombatPlaytest(GARAGE_HOLDOUT, "Garage Playtest", seed);
}

async function startCombatPlaytest(mission: Mission, name: string, seed?: number): Promise<string> {
  const stats: StatBlock = {
    int: 5,
    ref: 7,
    dex: 6,
    tech: 5,
    cool: 5,
    will: 6,
    luck: 5,
    move: 6,
    body: 6,
    emp: 5,
  };
  const columns = derivedStatColumns(stats);
  const pistol = weaponProfile("very_heavy_pistol");
  const kevlar = getArmor("kevlar");
  const characterId = await saveCompleteCharacter({
    draft_id: null,
    character: {
      name,
      handle: null,
      role: "solo",
      creation_method: "streetrat",
      portrait_id: null,
      portrait_path: null,
    },
    stats: {
      ...stats,
      ...columns,
      hp_current: columns.hp_max,
      humanity_current: columns.humanity_max,
      emp_max: stats.emp,
    },
    skills: [
      { skill_id: "basic_tech", level: 3, specialization: null },
      ...(pistol.skillId
        ? [{ skill_id: pistol.skillId, level: seed === undefined ? 3 : 5, specialization: null }]
        : []),
    ],
    role_ability: null,
    gear: [
      {
        item_id: pistol.itemId,
        quantity: 1,
        equipped: false,
        slot: "weapon",
        current_sp: null,
        notes: null,
      },
      {
        item_id: "basic_ammo",
        quantity: 24,
        equipped: false,
        slot: "ammunition",
        current_sp: null,
        notes: null,
      },
      ...kevlar.locations.map((slot) => ({
        item_id: kevlar.id,
        quantity: 1,
        equipped: true,
        slot,
        current_sp: kevlar.sp,
        notes: null,
      })),
    ],
    cyberware: [],
    lifepath: { general: {}, role_specific: {} },
    finance: { eurobucks: 500, lifestyle: "Kibble", housing: "Cargo Container", rent: 0 },
  });
  try {
    const campaignId = await startCampaignForCharacter({ id: characterId, name, handle: null });
    await setCampaignFlag(campaignId, OPENING_FLAG, "take_work");
    if (seed === undefined) await setCampaignFlag(campaignId, WAREHOUSE_OFFERED, true);
    else await setCampaignFlag(campaignId, GARAGE_PLAYTEST_LAYOUT, seed);
    await postHookOffer(campaignId, "life", mission);
    return campaignId;
  } catch (error) {
    // This ID was just created for the playtest. Deleting it also removes the campaign if creation reached that step.
    try {
      await deleteCharacter(characterId);
    } catch {
      throw new Error(`Setup failed. A new ${name} character may be on your roster.`, {
        cause: error,
      });
    }
    throw error;
  }
}
