import { playtestProfile, type PlaytestRole } from "@/engine/playtestProfiles";
import {
  CAMPAIGN_START_CLOCK,
  DEFAULT_START,
  DOWNTIME_MONTH_DAYS,
  GARAGE_HOLDOUT,
  LAST_CALL_OFFERED,
  lastCallMission,
  type LastCallSite,
  GARAGE_LAYOUTS,
  GARAGE_PLAYTEST_LAYOUT,
  WAREHOUSE_MANIFEST,
  WAREHOUSE_OFFERED,
  derivedStatColumns,
  generateJob,
  getArmor,
  missionPayout,
  weaponProfile,
  type OpeningChoice,
  type StatBlock,
  type Mission,
} from "@/engine";
import { consultWire } from "@/features/campaign/oracles";
import { startCampaignForCharacter } from "@/features/campaign/newCampaign";
import { lifestyleRates, paidThroughDay, recoveredVitals } from "@/features/downtime/downtimeModel";
import { NEXT_JOB_SEED_FLAG } from "@/features/life/hookOffer";
import { postHookOffer } from "@/features/life/postHookOffer";
import { seedEncounter } from "./seedEncounter";
import { OPENING_FLAG } from "@/features/opening/openingOps";
import {
  appendCampaignEvent,
  deleteCharacter,
  getCampaign,
  getCharacter,
  saveCompleteCharacter,
  setCampaignClock,
  setCampaignFlag,
  updateCampaignVitals,
} from "@/lib/backend";

/** Uses the MOVE 6, 40 HP and SP 7 setup from the route reviews. */
export function startWarehousePlaytest(): Promise<string> {
  return startCombatPlaytest(WAREHOUSE_MANIFEST, "Warehouse Playtest");
}

/** Match the Reclamation Zone playtest without waiting through the offer cycle. */
export function startInquiryPlaytest(role: PlaytestRole = "solo"): Promise<string> {
  const mission = generateJob(37587);
  if (mission.investigation?.source !== "Luz Varela" || mission.force?.members.length !== 2)
    return Promise.reject(new Error("The generated inquiry fixture has changed."));
  return startCombatPlaytest(mission, "Quiet Inquiry Playtest", undefined, role);
}

export function startLastCallPlaytest(site: LastCallSite, role: PlaytestRole = "solo") {
  return startPlaytest(
    "Last Call Playtest",
    5,
    async (campaignId) => {
      await setCampaignFlag(campaignId, LAST_CALL_OFFERED, true);
      await postHookOffer(campaignId, "life", lastCallMission(site));
    },
    { role },
  );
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

const RENT_PLAYTEST_SEED = 144;
const RENT_SHORTFALL = 105;
const DAYS_BEFORE_RENT = 2;

/** Start both rent decisions at the same point in the ordinary campaign loop. */
export function startRentDeadlinePlaytest({ expiringOffer = false } = {}): Promise<string> {
  const mission = generateJob(RENT_PLAYTEST_SEED);
  const payout = missionPayout(mission);
  if (mission.retrieval?.recipe !== "office" || !payout || payout.total <= RENT_SHORTFALL)
    return Promise.reject(new Error("The rent playtest offer has changed."));

  return startPlaytest(
    expiringOffer ? "Expiring Offer Playtest" : "Rent Deadline Playtest",
    5,
    async (campaignId, characterId) => {
      const full = await getCampaign(campaignId);
      const character = await getCharacter(characterId);
      if (!full?.vitals || !character) throw new Error("The new campaign could not be loaded.");

      const rates = lifestyleRates(character, full.campaign);
      const day = paidThroughDay(full.campaign, rates) + DOWNTIME_MONTH_DAYS - DAYS_BEFORE_RENT;
      await setCampaignClock(campaignId, { ...CAMPAIGN_START_CLOCK, day });
      await updateCampaignVitals(campaignId, {
        eurobucks: rates.perMonth - RENT_SHORTFALL,
        ...recoveredVitals(full.vitals, full.vitals.seriously_wounded_threshold - 2),
      });
      // This opening passage holds the starting state until the tester acts.
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "life_narration",
        summary:
          "Rent and groceries come due in two days. You're short, and the wound still needs time. Your fixer has sent a paying lead.",
        data: { title: "Two days to rent", day, at: full.campaign.location_key ?? DEFAULT_START },
      });
      await postHookOffer(campaignId, "life", mission, expiringOffer ? day + 1 : undefined);
    },
    { openingChoice: "just_living" },
  );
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
    { meleeKit: true },
  );
}

function startCombatPlaytest(
  mission: Mission,
  name: string,
  seed?: number,
  role?: PlaytestRole,
): Promise<string> {
  return startPlaytest(
    name,
    seed === undefined ? 3 : 5,
    async (campaignId) => {
      if (seed === undefined) await setCampaignFlag(campaignId, WAREHOUSE_OFFERED, true);
      else await setCampaignFlag(campaignId, GARAGE_PLAYTEST_LAYOUT, seed);
      await postHookOffer(campaignId, "life", mission);
    },
    role ? { role } : {},
  );
}

async function startPlaytest(
  name: string,
  handgunLevel: number,
  prepare: (campaignId: string, characterId: string) => Promise<void>,
  {
    role,
    meleeKit = false,
    openingChoice = "take_work",
  }: {
    role?: PlaytestRole;
    meleeKit?: boolean;
    openingChoice?: OpeningChoice;
  } = {},
): Promise<string> {
  const build = role && playtestProfile(role);
  const stats: StatBlock = build?.stats ?? {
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
      role: build?.role ?? "solo",
      creation_method: build?.method ?? "streetrat",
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
    skills: build?.skills.map((s) => ({
      skill_id: s.skillId,
      level: s.level,
      specialization: s.specialization,
    })) ?? [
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
    role_ability: build
      ? {
          ability_id: build.ability.abilityId,
          rank: build.ability.startingRank,
          metadata: { name: build.ability.abilityName },
        }
      : null,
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
    await setCampaignFlag(campaignId, OPENING_FLAG, openingChoice);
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
