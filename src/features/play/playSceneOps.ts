import { isAuthoredCombatJob, isSiteCombatClimax } from "@/engine";
/**
 * Moving through a job's scenes: taking an exit, opening a beat, and reading
 * which suggestions and prompts are live. Split out of playOps.ts, which
 * re-exports them. No React and no TanStack Query in here.
 */

import { advance, getBeat, type BeatExit } from "@/engine";
import { jobSceneExits } from "@/engine/missions/nightAtTheOpera";
import { GmSuggestedActionSchema, type GmSuggestedAction } from "@/features/gm/gmResponse";
import { z } from "zod";
import { travelTo } from "@/features/atlas/travel";
import { logBeatAdvanced } from "@/features/campaign/missionLog";
import { saveMissionRuntime } from "@/features/campaign/missionState";
import type { CampaignEvent } from "@/lib/backend";
import { hasAuthoredOpening, needsOpeningScene, type PlayBundle } from "./playBundleOps";
import { pendingJobFight } from "./jobFightRows";
import { narrate } from "./playTurnOps";
import { revealBeatTruths } from "./playTruthOps";
import { settleMission } from "./playSettleOps";

/** A typed choice takes the same path as the corresponding button. */
export function inquiryExit(bundle: PlayBundle, input: string): BeatExit | undefined {
  if (
    !bundle.mission?.investigation ||
    bundle.campaign.phase !== "job" ||
    bundle.encounter ||
    bundle.beat?.evidenceDecision
  )
    return;
  const label = input.trim().replace(/^I\s+/i, "").replace(/[.!]$/, "").toLowerCase();
  return bundle.availableExits.find((exit) => exit.label.toLowerCase() === label);
}

export async function takeExit(bundle: PlayBundle, exit: BeatExit): Promise<void> {
  if (!bundle.mission || !bundle.runtime || !bundle.beat) return;
  if (isAuthoredCombatJob(bundle.mission.id) || isSiteCombatClimax(bundle.mission, bundle.beat.id))
    throw new Error("Resolve the job objective on the battlefield.");
  if (pendingJobFight(bundle.events) && !bundle.encounter)
    throw new Error("Decide what to do about them first.");
  const campaignId = bundle.campaign.id;
  if (bundle.encounter && bundle.mission.investigation)
    throw new Error("Finish the current encounter first.");
  const next = advance(bundle.mission, bundle.runtime, exit.to);
  if (bundle.beat.evidenceDecision) {
    if (bundle.encounter)
      throw new Error("Finish the current encounter before choosing an ending.");
    if (bundle.campaign.phase !== "job") throw new Error("This job has already ended.");
    await settleMission(bundle, next, bundle.mission);
    return;
  }
  const site =
    (bundle.mission.retrieval || bundle.mission.extraction) &&
    bundle.beat.id === bundle.mission.startBeatId
      ? bundle.mission.offer?.placeKey
      : undefined;
  const campaign =
    site && site !== bundle.campaign.location_key
      ? (await travelTo({ campaign: bundle.campaign, clock: bundle.campaign, to: site })).campaign
      : bundle.campaign;
  await saveMissionRuntime(campaignId, next);
  await revealBeatTruths(bundle, bundle.mission, exit.to);
  const toBeat = getBeat(bundle.mission, exit.to);
  await logBeatAdvanced(campaignId, {
    mission: bundle.mission,
    fromBeatId: bundle.beat.id,
    toBeat,
    choiceLabel: exit.label,
  });
  if (next.status === "completed") {
    await settleMission({ ...bundle, runtime: next }, next, bundle.mission);
  }

  if (hasAuthoredOpening(bundle.mission, toBeat)) return;
  // Narrate the new scene from the fresh beat.
  const advanced: PlayBundle = {
    ...bundle,
    campaign,
    runtime: next,
    beat: toBeat,
    availableExits: jobSceneExits(bundle.mission, next),
  };
  await narrate(advanced, `(You choose: ${exit.label}. Set the new scene.)`, {
    logInput: !bundle.mission.investigation,
  });
}

/** Ask the GM to open the current beat, without logging a fake player action. */
export async function openScene(bundle: PlayBundle): Promise<void> {
  if (!needsOpeningScene(bundle)) return;
  await narrate(
    bundle,
    "(ENGINE: open this scene. Dramatize the beat's read-aloud and brief, make clear how the character knows what they know and why they are involved, place them somewhere concrete, and end on a decision.)",
    { logInput: false },
  );
}

/** The clickable suggestions from the most recent GM narration. */
export function latestSuggestions(bundle: PlayBundle): GmSuggestedAction[] {
  for (let i = bundle.events.length - 1; i >= 0; i -= 1) {
    const event = bundle.events[i];
    if (!event || event.type !== "gm_narration" || event.beat_id !== bundle.beat?.id) continue;
    const data = event.data as { suggestedActions?: unknown } | null;
    const parsed = z.array(GmSuggestedActionSchema).safeParse(data?.suggestedActions ?? []);
    return parsed.success ? parsed.data : [];
  }
  return [];
}

/** Stable within a decision, including while the player browses ideas. */
export function suggestionSceneKey(bundle: PlayBundle): string {
  return JSON.stringify([
    bundle.campaign.id,
    bundle.beat?.id,
    bundle.campaign.location_key,
    bundle.events.at(-1)?.id,
  ]);
}

function actionWords(label: string): string {
  return (
    label
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu)
      ?.filter((word) => !["a", "an", "the", "your"].includes(word))
      .join(" ") ?? ""
  );
}

/** Keep the original order and ignore repeated actions, even with a longer lead-in. */
export function distinctSuggestions(
  suggestions: readonly GmSuggestedAction[],
  visibleActions: readonly string[],
): GmSuggestedAction[] {
  const seen = new Set(visibleActions.map(actionWords));
  return suggestions.filter(({ label }) => {
    const words = actionWords(label);
    if (!words || seen.has(words)) return false;
    if (
      [...seen].some(
        (other) => other.split(" ").length >= 4 && (" " + words + " ").includes(" " + other + " "),
      )
    )
      return false;
    seen.add(words);
    return true;
  });
}

/**
 * Which unresolved prompt is the live one. A stale check from an earlier turn
 * must never share the screen with a fresh attack: the newest ledger row wins.
 */
export function newestPrompt(
  events: CampaignEvent[],
  check: { eventId: string } | null,
  attack: { eventId: string } | null,
): "check" | "attack" | null {
  if (!check) return attack ? "attack" : null;
  if (!attack) return "check";
  const index = (id: string) => events.findIndex((e) => e.id === id);
  return index(attack.eventId) >= index(check.eventId) ? "attack" : "check";
}
