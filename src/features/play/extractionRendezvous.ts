import {
  advanceClock,
  getDV,
  RETRIEVAL_BEAT,
  TIME_COSTS,
  type Mission,
  type WoundStateCode,
} from "@/engine";
import {
  EXTRACTION_RENDEZVOUS,
  extractionRendezvousOptions,
  type RendezvousOption,
} from "@/engine/extractionScene";
import { officeCasingData, readOfficeCasing } from "@/engine/ledger";
import { skillCheckEvent } from "@/features/campaign/skillCheckLog";
import { loadCurrentScene } from "@/features/scenes/sceneOps";
import {
  commitOfficeRendezvous,
  listCurrentJobEvents,
  type Campaign,
  type Json,
} from "@/lib/backend";
import { describePendingCheck, type CheckRoll } from "./checkPrompt";
import type { PlayBundle } from "./playBundleOps";

export async function loadExtractionBriefing(campaign: Campaign, mission: Mission) {
  const location = mission.offer?.placeKey;
  if (!location || campaign.location_key !== location) throw new Error("Travel to the site first.");
  const identity = JSON.stringify([campaign.id, mission.id, RETRIEVAL_BEAT]);
  const saved = await loadCurrentScene(campaign.id);
  if (saved?.scene.anchor === `adventure-v1:${identity}`)
    return { confirmed: true as const, narration: saved.scene.narration };

  const events = await listCurrentJobEvents(campaign.id);
  const started = events[0];
  if (started?.type !== "mission_started") throw new Error("The extraction offer is missing.");
  const receipt = events.find(
    (event) =>
      event.type === "skill_check" &&
      event.beat_id === RETRIEVAL_BEAT &&
      readOfficeCasing(event.data, started.id) !== null,
  );
  return {
    site: EXTRACTION_RENDEZVOUS[mission.extraction!.recipe],
    confirmed: false as const,
    startedId: started.id,
    casing: receipt
      ? { success: readOfficeCasing(receipt.data, started.id), summary: receipt.summary }
      : null,
    options: extractionRendezvousOptions(mission, identity, location),
  };
}

export function extractionCasingCheck(bundle: PlayBundle, startedId: string) {
  const site = EXTRACTION_RENDEZVOUS[bundle.mission!.extraction!.recipe];
  return describePendingCheck(
    {
      id: startedId,
      beat_id: RETRIEVAL_BEAT,
      data: {
        skillId: "perception",
        dv: getDV("Everyday"),
        intent: `Case ${site.alternate} for a second meeting point`,
      },
    },
    bundle.character,
    bundle.vitals.wound_state as WoundStateCode,
    { vitals: bundle.vitals, inventory: bundle.inventory, cyberware: bundle.cyberware },
  );
}

export async function commitExtractionPlan(
  bundle: PlayBundle,
  action: CheckRoll | RendezvousOption,
) {
  const { campaign, mission, extractionBriefing: brief } = bundle;
  if (!brief || brief.confirmed || !mission?.extraction || bundle.encounter)
    throw new Error("The extraction rendezvous has already changed.");
  const base = {
    campaign_id: campaign.id,
    mission_id: mission.id,
    started_id: brief.startedId,
    location: campaign.location_key,
    anchor: brief.options.work.scene.anchor,
  };
  if ("scene" in action) {
    if (action.meeting === "service" && !brief.casing?.success)
      throw new Error(`Case ${brief.site.alternate} first.`);
    await commitOfficeRendezvous({
      ...base,
      action: action.meeting,
      manifest: {
        version: 1,
        scene: action.scene as unknown as Json,
      },
    });
    return;
  }
  if (action.kind !== "dv" || brief.casing)
    throw new Error("This casing check has already been resolved.");
  const check = extractionCasingCheck(bundle, brief.startedId);
  if (!check) throw new Error("Perception is unavailable.");
  const event = skillCheckEvent(campaign.id, action.result, {
    skillId: check.skillId,
    skillName: check.skillName,
    intent: check.intent,
    beatId: RETRIEVAL_BEAT,
    luckSpent: action.luckSpent,
  });
  await commitOfficeRendezvous({
    ...base,
    action: "case",
    expected_day: campaign.day,
    expected_minute: campaign.minute,
    ...advanceClock(campaign, TIME_COSTS.quick),
    expected_luck: bundle.vitals.luck_current,
    summary: event.summary ?? "",
    roll: event.roll ?? null,
    data: { ...(event.data as Record<string, Json>), ...officeCasingData(brief.startedId) },
  });
}
