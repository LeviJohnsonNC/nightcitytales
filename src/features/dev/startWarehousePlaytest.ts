import {
  GARAGE_HOLDOUT,
  GARAGE_LAYOUTS,
  GARAGE_PLAYTEST_LAYOUT,
  WAREHOUSE_MANIFEST,
  WAREHOUSE_OFFERED,
  derivedStatColumns,
  generateJob,
  getArmor,
  weaponProfile,
  type StatBlock,
  type Mission,
} from "@/engine";
import { consultWire } from "@/features/campaign/oracles";
import { startCampaignForCharacter } from "@/features/campaign/newCampaign";
import { NEXT_JOB_SEED_FLAG } from "@/features/life/hookOffer";
import { postHookOffer } from "@/features/life/postHookOffer";
import { seedEncounter } from "./seedEncounter";
import { OPENING_FLAG } from "@/features/opening/openingOps";
import {
  deleteCharacter,
  getCampaign,
  saveCompleteCharacter,
  setCampaignFlag,
} from "@/lib/backend";

/** Uses the MOVE 6, 40 HP and SP 7 setup from the route reviews. */
export function startWarehousePlaytest(): Promise<string> {
  return startCombatPlaytest(WAREHOUSE_MANIFEST, "Warehouse Playtest");
}

export function startGaragePlaytest(seed: number): Promise<string> {
  if (!GARAGE_LAYOUTS.some((layout) => layout.seed === seed))
    return Promise.reject(new Error("Choose a garage layout."));
  return startCombatPlaytest(GARAGE_HOLDOUT, "Garage Playtest", seed);
}

export const RETRIEVAL_PLAYTEST_SEEDS = { office: 51, warehouse: 35 } as const;
export type RetrievalPlaytestSite = keyof typeof RETRIEVAL_PLAYTEST_SEEDS;

export function startRetrievalPlaytest(site: RetrievalPlaytestSite): Promise<string> {
  const seed = RETRIEVAL_PLAYTEST_SEEDS[site];
  if (generateJob(seed).retrieval?.recipe !== site)
    return Promise.reject(new Error("The generated retrieval fixture has changed."));
  return startPlaytest("Retrieval Playtest", 5, async (campaignId) => {
    const full = await getCampaign(campaignId);
    if (!full?.vitals) throw new Error("The new campaign could not be loaded.");
    await setCampaignFlag(campaignId, NEXT_JOB_SEED_FLAG, seed);
    await setCampaignFlag(campaignId, WAREHOUSE_OFFERED, true);
    // Only seed today's wire. The first Life turn still asks the narrator to
    // present the offer through the shipping hook handler.
    const wire = await consultWire({
      campaignId,
      day: full.campaign.day,
      eurobucks: full.vitals.eurobucks,
      rng: () => 1 - Number.EPSILON,
    });
    if (!wire.offered) throw new Error("The retrieval offer could not be put on the wire.");
  });
}

const EXTRACTION_PLAYTEST_SEEDS = { office: 15, warehouse: 290 } as const;

export function startExtractionPlaytest(site: RetrievalPlaytestSite): Promise<string> {
  const mission = generateJob(EXTRACTION_PLAYTEST_SEEDS[site]);
  if (mission.extraction?.recipe !== site)
    return Promise.reject(new Error("The generated extraction fixture has changed."));
  return startCombatPlaytest(mission, "Extraction Playtest");
}

export function startMeleePlaytest(opponent: "weapon" | "brawling"): Promise<string> {
  const name = "Close Quarters Playtest";
  return startPlaytest(
    name,
    5,
    async (_campaignId, characterId) => {
      await seedEncounter({
        characterId,
        characterName: name,
        characterHandle: null,
        arena: "alley",
        force: { key: "close_quarters", size: opponent === "weapon" ? "small" : "standard" },
        wound: "none",
        emptyMagazines: false,
      });
    },
    true,
  );
}

function startCombatPlaytest(mission: Mission, name: string, seed?: number): Promise<string> {
  return startPlaytest(name, seed === undefined ? 3 : 5, async (campaignId) => {
    if (seed === undefined) await setCampaignFlag(campaignId, WAREHOUSE_OFFERED, true);
    else await setCampaignFlag(campaignId, GARAGE_PLAYTEST_LAYOUT, seed);
    await postHookOffer(campaignId, "life", mission);
  });
}

async function startPlaytest(
  name: string,
  handgunLevel: number,
  prepare: (campaignId: string, characterId: string) => Promise<void>,
  meleeKit = false,
): Promise<string> {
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
      ...(meleeKit
        ? [
            ...["brawling", "evasion", "melee_weapon"].map((skill_id) => ({
              skill_id,
              level: 5,
              specialization: null,
            })),
            { skill_id: "tactics", level: 2, specialization: null },
          ]
        : []),
      ...(pistol.skillId
        ? [{ skill_id: pistol.skillId, level: handgunLevel, specialization: null }]
        : []),
    ],
    role_ability: null,
    gear: [
      ...(meleeKit
        ? [
            {
              item_id: "medium_melee",
              quantity: 1,
              equipped: false,
              slot: "weapon",
              current_sp: null,
              notes: null,
            },
          ]
        : []),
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
    await prepare(campaignId, characterId);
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
