/** What happens on a story job (`lifeStory.ts`), written down.
 *
 * Every step is a `story_moved` row, put there by what the player did: something they found
 * out, a roll, somebody walking in, a fight. Nothing is worked out here that the story does
 * not say. The end of it goes through the one settlement every job has. No React in here. */
import {
  closeStory,
  closeTheStory,
  LEDGER_EVENTS,
  nextLead,
  spotOpen,
  stepsHere,
  storyNow,
  type LifeFight,
  type LifeFightResult,
  type StoryMove,
} from "@/engine";
import { storyMovedEventData, type GmStakes } from "@/engine/ledger";
import { saveMissionRuntime } from "@/features/campaign/missionState";
import { settleMission } from "@/features/play/playSettleOps";
import { appendCampaignEvent, type Json } from "@/lib/backend";
import type { LifeBundle } from "./lifeBundleOps";
import type { GmAnswer } from "./gm/schema";
import { onTheStory, type LifeStory } from "./lifeStory";

type Step = Omit<StoryMove, "missionId" | "day">;
const some = (list: readonly string[]) => (list.length ? [...list] : undefined);

/** What a step reads as in the player's own log: what they now know, and no more. */
function inWords({ story, moves }: LifeStory, day: number, step: Step): string {
  const before = storyNow(story, moves, day);
  const after = storyNow(story, [...moves, { missionId: story.id, day, ...step }], day);
  const { over } = after;
  if (over) return over.over;
  const fresh = after.notes.slice(before.notes.length).map((n) => n.note);
  const hint = story.steps.find((s) => step.hinted?.includes(s.id))?.hint;
  return (
    [...fresh, ...(hint ? [hint] : [])].join(" ") ||
    (step.missed ? "That did not work, and somebody noticed." : "Something moved on the job.")
  );
}

/** Write one step down, and hand back the story as it stands after it. */
async function step(bundle: LifeBundle, on: LifeStory, what: Step): Promise<LifeStory> {
  const { day } = bundle.clock;
  const kept = Object.fromEntries(
    Object.entries(what).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length)),
  ) as Step;
  if (!Object.keys(kept).length) return on;
  const move: StoryMove = { missionId: on.story.id, day, ...kept };
  await appendCampaignEvent({
    campaign_id: bundle.campaign.id,
    type: LEDGER_EVENTS.storyMoved,
    summary: inWords(on, day, kept),
    data: storyMovedEventData(move) as unknown as Json,
  });
  return { ...on, moves: [...on.moves, move] };
}

/** The first row there is: the day it was taken, which its last day is counted from. */
export async function startTheStory(
  campaignId: string,
  { id, days }: { id: string; days: { most: number } },
  day: number,
  hinted: string | null,
): Promise<void> {
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: LEDGER_EVENTS.storyMoved,
    summary: `It has to be settled by the end of day ${day + days.most}.`,
    data: storyMovedEventData({
      missionId: id,
      day,
      ...(hinted && { hinted: [hinted] }),
    }) as unknown as Json,
  });
}

/**
 * A roll the Game Master asked for on a story, once the dice have spoken.
 *
 * What it gets them is what the story says that step gets. A good way at it nobody wrote
 * down gets whatever is next to be found here, or failing that where to look for it.
 */
export async function settleStoryRoll(
  bundle: LifeBundle,
  stakes: Pick<GmStakes, "step">,
  worked: boolean,
): Promise<{ story: LifeStory; also: string[] } | null> {
  const { story: run } = bundle;
  const on = onTheStory(bundle);
  if (!run || !on || !stakes.step) return null;
  const { now, at } = on;
  if (stakes.step === "any") {
    if (!worked) return { story: run, also: [] };
    const lead = nextLead(run.story, now, at);
    if (!lead)
      return { story: run, also: ["There is nothing more to find out that way. They have it."] };
    if (lead.here)
      return { story: await step(bundle, run, { did: [lead.step.id] }), also: [lead.step.says] };
    return {
      story: await step(bundle, run, { hinted: [lead.step.id] }),
      also: [`What it gets them is where to look next: ${lead.step.hint}`],
    };
  }
  const tried = stepsHere(run.story, now, at).find((s) => s.id === stakes.step);
  if (!tried) return null;
  const { miss } = tried;
  if (!worked)
    return {
      story: await step(bundle, run, {
        missed: [tried.id],
        ...(miss?.sets && { sets: miss.sets }),
        ...(miss?.gets && { did: [tried.id] }),
      }),
      also: miss ? [miss.says] : [],
    };
  return {
    story: await step(bundle, run, { did: [tried.id], ...(tried.ends && { ended: tried.ends }) }),
    also: [tried.says],
  };
}

/** What reading up at home turned up: somewhere to look. Null when there is nothing left. */
export async function readUpOnStory(bundle: LifeBundle): Promise<string | null> {
  const on = onTheStory(bundle);
  const lead = on && nextLead(bundle.story!.story, on.now, { placeKey: "" });
  if (!lead?.step.hint) return null;
  await step(bundle, bundle.story!, { hinted: [lead.step.id] });
  return lead.step.hint;
}

/** What a scene did to the story with no roll in it (`GmAnswer.story`, already held to what
 * could be done). Looked up again on the rows as they are now. */
export async function applyStoryScene(
  bundle: LifeBundle,
  { did, seen, met, quits }: NonNullable<GmAnswer["story"]>,
): Promise<void> {
  const { story: run } = bundle;
  const on = onTheStory(bundle);
  if (!run || !on) return;
  const { story } = run;
  const ends = story.steps.find((s) => did.includes(s.id) && s.ends)?.ends;
  await step(bundle, run, {
    did: some(did.filter((id) => !on.now.flags.has(id))),
    seen: some(seen && !on.now.flags.has(seen) ? [seen] : []),
    met: some(met.filter((id) => !on.now.flags.has(`${id}.met`))),
    ended: quits ? story.quit : ends,
  } as Step);
}

/** What a fight did to the story, and what the Game Master is told of it. */
export async function fightOnStory(
  bundle: LifeBundle,
  { story: id, against }: Pick<LifeFight, "story" | "against">,
  result: LifeFightResult,
  /** It was got out of without a blow. */
  calm: boolean,
): Promise<string | null> {
  const { story: run } = bundle;
  const on = onTheStory(bundle);
  if (!run || !on) return null;
  const { story } = run;
  const theirs = (people: readonly { id: string }[]) =>
    people.map((p) => p.id).filter((x) => story.people.some((p) => p.id === x));
  const ending = calm && result.ending === "won" ? "calm" : result.ending;
  const dead = theirs(result.dead);
  // Whoever is beaten is out of it. Whoever was talked round may yet be back.
  const out = ending === "won" ? theirs(against) : theirs(result.down);
  const known = id && story.fights.some((f) => f.id === id);
  if (!known && !dead.length && !out.length) return null;
  const after = await step(bundle, run, {
    ...(known && { fight: { id, ending } }),
    dead: some(dead),
    out: some(out.filter((x) => !dead.includes(x))),
    met: some(theirs(against).filter((x) => !on.now.flags.has(`${x}.met`))),
  } as Step);
  const now = storyNow(story, after.moves, bundle.clock.day);
  if (now.over) return `That is the end of the job. ${now.over.over}`;
  const fresh = now.notes.slice(on.now.notes.length).map((n) => n.note);
  // Somewhere they were about to be sent is somewhere they can go now.
  const opened = story.spots.filter((s) => spotOpen(s, now) && !spotOpen(s, on.now));
  return [...fresh, ...opened.map((s) => s.why)].join(" ") || null;
}

/** It is over: what it paid, what became of everybody, and the wrap-up every job has. */
export async function settleStory(bundle: LifeBundle): Promise<void> {
  const { campaign, character, story: run, clock } = bundle;
  if (!run || campaign.status !== "active") return;
  const { mission, runtime, payout, moves, story } = run;
  const now = storyNow(story, moves, clock.day);
  if (!now.over) throw new Error("This job is not finished yet.");
  const closing = closeStory(story, now, now.over, payout);
  const met = closing.pays > 0 && closing.brokerStanding >= 0;
  const next = closeTheStory(mission, runtime, met);
  if (next !== runtime) await saveMissionRuntime(campaign.id, next);
  await settleMission(
    { campaign, character, agreedPayout: payout },
    next,
    mission,
    met ? "delivered" : "withdrew",
    closing,
  );
}
