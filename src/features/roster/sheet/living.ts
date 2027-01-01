/** Read-only projection. The saved build remains the input to the creator and
 * JSON export. Only this view sees what has happened in a particular run. */
import {
  LEDGER_EVENTS,
  ammoFormOf,
  ammoName,
  catalogItem,
  deathSave,
  districtOfPlace,
  getPlace,
  homeRates,
  housingById,
  humanityNow,
  lifestyleById,
  luckRemaining,
  readSkillRaisedEventData,
  reputationFromLedger,
  resolvePackageItem,
  sheetSkillLines,
  skillLineKey,
  type FactionStanding,
} from "@/engine";
import { leftBy } from "@/features/campaign/closer";
import { castMemberInRole } from "@/features/campaign/castSeeding";
import { campaignHome, hasMoved } from "@/features/campaign/home";
import { roomPicture } from "@/features/campaign/homeArt";
import type { LastingInjury } from "@/features/campaign/injury";
import type { CampaignTally } from "@/features/campaign/tally";
import type { Dead } from "@/features/campaign/theDead";
import { thenAndNow } from "@/features/campaign/thenAndNow";
import { kindOf } from "@/features/play/carriedKit";
import { wornLayers } from "@/features/play/encounterModel";
import { liveInventory } from "@/features/play/liveInventory";
import { effectiveStatsRecord } from "@/features/play/playModel";
import { sourceFromCampaign } from "@/features/rapsheet/rapSheetModel";
import type {
  CampaignEvent,
  CampaignInventoryItem,
  CampaignVitals,
  FullCampaign,
} from "@/lib/backend";
import { installedChrome, scanItems, type KitLine, type SavedSheet } from "./saved";

export type Adventure = Pick<FullCampaign, "campaign" | "inventory" | "cyberware" | "npcs"> & {
  vitals: CampaignVitals;
  injury: LastingInjury | null;
  tally: CampaignTally;
  standings: FactionStanding[];
  events: CampaignEvent[];
  dead?: Dead[];
  known?: string | null;
  chairWaits?: string | null;
};

function carried(rows: CampaignInventoryItem[]): KitLine[] {
  const layers = wornLayers(rows);
  return rows.flatMap((row): KitLine[] => {
    const type = kindOf(row);
    if (type === "cyberware") return []; // Installed rows have their own tab.
    const legacy = row.slot?.startsWith("package:") ? resolvePackageItem(row.item_id) : null;
    const id = legacy?.id ?? row.item_id;
    const kind =
      id.startsWith("fashion:") || row.slot === "package:outfit"
        ? "fashion"
        : (legacy?.kind ?? type);
    let item = null;
    try {
      item = catalogItem(kind, id);
    } catch {
      // Older campaigns store some printed labels instead of ids.
    }
    const location =
      row.slot === "head" || row.slot === "body" || row.slot === "shield"
        ? row.slot
        : (legacy?.location ?? null);
    const worn =
      location === "body" || location === "head"
        ? layers[location]?.row.id === row.id
        : row.equipped;
    const name = item && kind === "ammunition" ? ammoName(id, ammoFormOf(row)) : (item?.name ?? id);
    return [
      {
        key: row.id,
        id,
        kind,
        item,
        name,
        location,
        worn,
        count: row.quantity,
        cost: null,
        broken: row.condition === "broken",
        loaded: row.ammo_loaded,
        currentSp:
          row.current_sp ?? (item && "sp" in item && typeof item.sp === "number" ? item.sp : null),
      },
    ];
  });
}

export function livingSheet(saved: SavedSheet, run: Adventure) {
  const { campaign, vitals, cyberware, events, npcs, standings, injury } = run;
  const character = saved.data;
  if (campaign.character_id !== character.character.id)
    throw new Error("This adventure belongs to another character.");

  const inventory = liveInventory(run.inventory, character);
  const { installed, unmatched } = installedChrome(
    cyberware.map((row) => ({
      ...row,
      character_id: campaign.character_id,
    })),
  );
  const model = { ...saved.model, implants: installed };
  const implants = scanItems(installed, model.traits.placement);
  const stats = effectiveStatsRecord(character, run);
  const skills = sheetSkillLines(saved.build.skills, stats, saved.build.homeDistrictKey);
  const humanity = humanityNow(vitals.humanity_max, vitals.humanity_current);
  const address = campaignHome(campaign, character);
  const rates = homeRates(address);
  const place = address.placeKey && getPlace(address.placeKey);
  const moved = hasMoved(campaign);
  const home = moved
    ? {
        housing: housingById(address.housingId)?.name ?? address.housingId,
        image: roomPicture(address.housingId),
        location: address.placeKey
          ? (districtOfPlace(address.placeKey)?.name ?? null)
          : saved.home.location,
        place: place ? place.name : null,
        rent: rates.rent,
        lifestyle: lifestyleById(address.lifestyleId)?.name ?? address.lifestyleId,
      }
    : saved.home;
  const reputation = reputationFromLedger(events);
  const jobs = events.filter((e) => e.type === LEDGER_EVENTS.jobSettled);
  // A legacy campaign can have receipts from before the running tally existed.
  const tally = { ...run.tally, jobsFinished: Math.max(run.tally.jobsFinished, jobs.length) };
  const raised = new Set(
    events.flatMap((row) => {
      const skill = row.type === LEDGER_EVENTS.skillRaised && readSkillRaisedEventData(row.data);
      return skill ? [skillLineKey(skill.skillId, skill.specialization)] : [];
    }),
  );
  const source = sourceFromCampaign({
    character,
    campaign,
    chrome: cyberware,
    npcs,
    standings,
    tally,
    reputation,
    known: run.known,
    dead: campaign.status === "lost",
  });
  return {
    ...saved,
    model,
    implants,
    unmatched,
    skills,
    home,
    cash: vitals.eurobucks,
    gear: carried(inventory),
    sheet: {
      ...saved.sheet,
      stats,
      empCurrent: humanity.emp,
      humanity,
      skills,
      skillsByCategory: saved.sheet.skillsByCategory.map(({ category }) => ({
        category,
        lines: skills.filter((s) => s.category === category),
      })),
      finance: {
        ...saved.sheet.finance,
        eurobucks: vitals.eurobucks,
        housing: home.housing,
        rent: home.rent,
        lifestyle: home.lifestyle,
        lifestyleCost: moved ? rates.lifestyleCost : saved.sheet.finance.lifestyleCost,
      },
    },
    vitals: {
      hp: vitals.hp_current,
      hpMax: vitals.hp_max,
      wounded: vitals.seriously_wounded_threshold,
      deathSave: stats["body"] == null ? saved.vitals.deathSave : deathSave(stats["body"]),
      humanity: humanity.humanitySheet,
      humanityMax: vitals.humanity_max,
      emp: humanity.emp,
      lost: humanity.humanityLost,
      risk: humanity.cyberpsychosisRisk,
    },
    live: {
      campaign,
      npcs,
      dead: run.dead ?? [],
      jobs,
      tally,
      injury,
      raised,
      luck: luckRemaining(vitals.luck_current, stats),
      inventory: run.inventory,
      waiting: !!run.chairWaits && castMemberInRole(npcs, "ripperdoc")?.key === run.chairWaits,
      steady: !!leftBy(jobs).steady,
      vitals,
      reputation,
      cyberware,
      source: { ...source, stats },
      changes: thenAndNow({
        day: campaign.day,
        character,
        vitals,
        inventory,
        cyberware,
        npcs,
        standings,
        events,
      }),
      firstHome: saved.home,
      owned: address.owned,
      moved,
    },
  };
}

export type SheetFile = SavedSheet & { live?: ReturnType<typeof livingSheet>["live"] };
