/** Night One has four doors and one durable choice. The model writes prose.
 * The engine determines who answers, what is in hand and what work is offered. */
import {
  A_NIGHT_AT_THE_OPERA,
  DEFAULT_START,
  OPENING_FLAG,
  agentCallEventData,
  firstNightEventData,
  nextPhase,
  openingSituation,
  phaseOf,
  readFirstNight,
  storyMission,
  turnProvenanceDataIfAny,
  type CastMember,
  type FirstNight,
  type OpeningChoice,
  type OpeningDoor,
} from "@/engine";
import {
  getCampaign,
  getCharacter,
  getStartingEvent,
  listCampaignFlags,
  fileStartingEvent,
  setCampaignFlag,
  setCampaignPhase,
  upsertSituations,
  type Campaign,
  type CampaignEvent,
  type CampaignInventoryItem,
  type CampaignVitals,
  type FullCharacter,
  type Json,
  type SituationUpsert,
} from "@/lib/backend";
import { castFrom, ensureCast } from "@/features/campaign/castSeeding";
import { upAndAbout } from "@/features/campaign/friendState";
import { hookPosting } from "@/features/life/postHookOffer";
import { buildOpeningFacts, planForOpening, renderOpeningPrompt } from "./openingContext";
import { openingFn } from "./opening.server";
import type { OpeningScene } from "./openingResponse";

const FIRST_NIGHT = "night-one";
export { OPENING_FLAG };
export const QUICK_OPENING_FLAG = "opening_quick";

export type OpeningBundle = {
  campaign: Campaign;
  vitals: CampaignVitals;
  character: FullCharacter;
  cast: CastMember[];
  inventory?: CampaignInventoryItem[];
  plan?: ReturnType<typeof planForOpening>;
  continued?: boolean;
};

/** A pre-opening campaign always had a mission at creation. */
export function needsOpening(
  campaign: Pick<Campaign, "phase" | "current_mission_id">,
  flags: { flag: string }[],
): boolean {
  if (flags.some((f) => f.flag === OPENING_FLAG)) return false;
  if (campaign.current_mission_id) return false;
  return phaseOf(campaign.phase) === "life";
}

export async function loadOpeningBundle(campaignId: string): Promise<OpeningBundle> {
  const [found, saved] = await Promise.all([
    getCampaign(campaignId),
    getStartingEvent(campaignId, FIRST_NIGHT),
  ]);
  if (!found) throw new Error("Campaign not found.");
  if (!found.vitals) throw new Error("That campaign has no vitals row.");
  const character = await getCharacter(found.campaign.character_id);
  if (!character) throw new Error("That campaign has no character.");

  const { day } = found.campaign;
  const seeded = await ensureCast({
    campaignId,
    character,
    day,
    flags: found.flags,
    npcs: found.npcs,
  });
  const now = (seeded.seeded && (await getCampaign(campaignId))) || found;
  const bundle: OpeningBundle = {
    campaign: now.campaign,
    vitals: now.vitals ?? found.vitals,
    character,
    inventory: now.inventory,
    cast: castFrom(upAndAbout(seeded.npcs, day ?? 0)),
  };
  bundle.plan = planForOpening(bundle);
  if (saved || !needsOpening(now.campaign, now.flags)) {
    if (saved && needsOpening(now.campaign, now.flags)) await finishOpening(bundle, saved);
    bundle.continued = true;
  }
  return bundle;
}

/** One paid request. A failed generation is always retried by hand. */
export async function generateOpening(bundle: OpeningBundle): Promise<OpeningScene> {
  const facts = buildOpeningFacts(bundle);
  return openingFn({ data: { userPrompt: renderOpeningPrompt(facts) } });
}

function openingJob() {
  return storyMission(A_NIGHT_AT_THE_OPERA);
}

function firstOffer(bundle: OpeningBundle, key: string | null) {
  const broker = bundle.cast.find((c) => c.key === key && c.role === "fixer") ?? null;
  return hookPosting(bundle.campaign.id, openingJob(), undefined, broker);
}

const situationKey = (choice: OpeningChoice) => `opening_${choice}`;

function firstSituation(bundle: OpeningBundle, first: FirstNight): SituationUpsert {
  if (first.choice === "take_work") return firstOffer(bundle, first.person).row;
  return {
    ...openingSituation(first.choice, bundle.campaign.day ?? 0, !!first.lead),
    situationKey: situationKey(first.choice),
    status: "live",
    title: first.label,
    summary: first.line,
    ...(first.person && { npcKey: first.person }),
  };
}

/** The receipt wins even if a different door is tapped in another tab. Finish
 * missing writes in order, without ever resetting a live or negotiated offer. */
async function finishOpening(bundle: OpeningBundle, event: CampaignEvent): Promise<void> {
  const first = readFirstNight(event.data);
  if (!first) throw new Error("The saved opening could not be read.");
  const { id, phase } = bundle.campaign;
  if ((await listCampaignFlags(id)).some((row) => row.flag === OPENING_FLAG)) return;
  await upsertSituations(id, [firstSituation(bundle, first)], { ignoreDuplicates: true });
  if (first.choice === "take_work") {
    const to = nextPhase(phaseOf(phase), "offer_hook");
    if (to) await setCampaignPhase(id, to);
  }
  // Inserted last. Its existing database trigger also records opening_selected.
  await setCampaignFlag(id, OPENING_FLAG, first.choice);
}

function firstEvent(bundle: OpeningBundle, door: OpeningDoor, scene?: OpeningScene) {
  const { choice, label, line, person } = door;
  const { campaign } = bundle;
  const first = firstNightEventData({
    choice,
    label,
    line,
    person: person?.key ?? null,
    ...(door.gear && { gear: door.gear }),
    ...(door.good && { good: door.good }),
    lead: scene?.paragraphs.join("\n\n") ?? "",
  });
  if (choice === "take_work") {
    const { event } = firstOffer(bundle, first.firstNight.person);
    return { ...event, data: { ...event.data, ...first, day: campaign.day } };
  }
  const base = {
    campaign_id: campaign.id,
    data: {
      ...first,
      situationKey: situationKey(choice),
      at: campaign.location_key ?? DEFAULT_START,
      day: campaign.day ?? 0,
    },
  };
  // A quick restart has no scene. Keep Life's ordinary first GM turn there.
  if (!scene) return { ...base, type: "life_action", summary: `${label}. ${line}` };
  const call =
    choice === "see_someone" && person
      ? agentCallEventData({
          contactKey: person.key,
          name: person.name,
          role: person.role,
          direction: "outgoing",
        })
      : {};
  const answer = scene.replies[choice];
  return {
    ...base,
    type: "life_narration",
    summary: choice === "see_someone" ? `“${answer.replace(/^["“]|["”]$/g, "")}”` : answer,
    data: {
      ...base.data,
      title: scene.title,
      actions: [],
      walkOns: [],
      ...call,
      ...turnProvenanceDataIfAny(scene.provenance),
    } as unknown as Json,
  };
}

export async function chooseOpening(
  bundle: OpeningBundle,
  choice: OpeningChoice,
  scene?: OpeningScene,
  recover = false,
): Promise<void> {
  const door = (bundle.plan ?? planForOpening(bundle)).doors.find((d) => d.choice === choice);
  if (!door) throw new Error("That choice is unavailable.");
  const id = bundle.campaign.id;
  if (recover) {
    const saved = await getStartingEvent(id, FIRST_NIGHT);
    if (saved) return finishOpening(bundle, saved);
  }
  await fileStartingEvent(id, FIRST_NIGHT, firstEvent(bundle, door, scene));
  const event = await getStartingEvent(id, FIRST_NIGHT);
  if (!event) throw new Error("Couldn’t confirm your choice. Try again.");
  await finishOpening(bundle, event);
}

export function openingJobId(): string {
  return openingJob().id;
}
