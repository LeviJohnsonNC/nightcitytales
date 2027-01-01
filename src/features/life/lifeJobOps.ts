/** What happens on a job Life's own Game Master runs, written down.
 *
 * Every step is a `job_moved` row (`engine/jobMoves.ts`), put there by what the player did:
 * a roll that got them past something, a word somebody let slip, a fight with whoever was
 * keeping it, the thing changing hands. The engine says what each step may do. The end of
 * it goes through the one settlement every job has. No React in here. */
import {
  ALARM,
  pickupFight,
  finishOpenJob,
  isTheThing,
  jobClosing,
  jobMovedEventData,
  jobNow,
  LEDGER_EVENTS,
  nextToLearn,
  type JobEnding,
  type JobMove,
  type LifeFight,
  type LifeFightResult,
} from "@/engine";
import type { GmStakes } from "@/engine/ledger";
import { saveMissionRuntime } from "@/features/campaign/missionState";
import { settleMission } from "@/features/play/playSettleOps";
import { appendCampaignEvent, type CampaignEventInsert, type Json } from "@/lib/backend";
import { loadLife, type LifeBundle } from "./lifeBundleOps";
import type { GmAnswer } from "./gm/schema";
import { jobMeeting, onTheJob, type LifeJob } from "./lifeJob";
import { commitJobAction } from "./jobAction";
import type { LifeStory } from "./lifeStory";
import { WIPED, WIPED_SAYS, wipes } from "./wiped";
import {
  planStoryFight,
  readUpOnStory,
  settleStory,
  planStoryRoll,
  planStoryScene,
} from "./lifeStoryOps";

type Step = Omit<JobMove, "missionId" | "day">;

/** What a step reads as in the player's own log. */
function inWords(job: LifeJob, step: Step): string {
  const { the } = job.file;
  const said = [
    step.past?.includes("way")
      ? step.past.includes("eyes")
        ? "You got inside and past the guards."
        : "You got inside."
      : step.past?.includes("eyes") && "You got past the guards.",
    step.past?.includes("hold") && !step.taken && `You got ${the} loose.`,
    step.saw?.length && step.saw.map((part) => job.file.parts[part].what).join(" "),
    step.learned?.length && step.learned.map((part) => job.file.parts[part].knack).join(" "),
    step.taken && `You have ${the}.`,
    step.lost && `They have ${the} back.`,
    step.settled && "That is dealt with.",
    step.wiped && WIPED,
    step.alarm && "Somebody there has noticed something.",
    step.ended === "delivered" && `You handed over ${the}.`,
    step.ended === "sold" && `You sold ${the}.`,
    step.ended === "gone" && `Nobody will be getting ${the} now.`,
    step.ended === "quit" && "You dropped the job.",
  ].filter(Boolean);
  return said.join(" ") || "Something changed on the job.";
}

/** Plan once, so the consequence and the die share a transaction. */
function planStep(bundle: LifeBundle, job: LifeJob, what: Step) {
  const move: JobMove = { missionId: job.file.missionId, day: bundle.clock.day, ...what };
  const row: CampaignEventInsert = {
    campaign_id: bundle.campaign.id,
    type: LEDGER_EVENTS.jobMoved,
    summary: inWords(job, what),
    data: jobMovedEventData(move) as unknown as Json,
  };
  return { job: { ...job, moves: [...job.moves, move] }, move: row };
}

async function step(bundle: LifeBundle, job: LifeJob, what: Step) {
  const plan = planStep(bundle, job, what);
  await appendCampaignEvent(plan.move);
  return plan.job;
}

/** What a settled roll did to the job. */
export type RolledOnJob = {
  job?: LifeJob;
  move?: CampaignEventInsert;
  /** The same for a story job, which is written down by `lifeStoryOps.ts`. */
  story?: LifeStory;
  /** The thing, now in their hands, or still out of them. */
  got?: string;
  kept?: string;
  also: string[];
  /** It went wrong and nobody will ever know. */
  wiped?: true;
};

/**
 * A roll the Game Master asked for on a job, once the dice have spoken.
 *
 * Getting past something is what the stakes said it was. The thing itself comes away only
 * when nothing is left between them and it, whatever the win was going to be.
 */
export function planJobRoll(
  bundle: LifeBundle,
  stakes: GmStakes,
  worked: boolean,
): RolledOnJob | null {
  if (bundle.story) return planStoryRoll(bundle, stakes, worked);
  const { job } = bundle;
  const on = onTheJob(bundle);
  if (!job || !on) return null;
  const { now, here } = on;
  const reaching =
    here && !now.inHand && isTheThing(job.mission.retrieval!.open!.target, stakes.item);
  if (!worked) {
    // Somebody going about it badly is somebody they notice, while there is anybody to.
    const risk = reaching || stakes.learns || stakes.past?.length || stakes.exposed;
    if (!risk || !here || now.inHand || !now.guards.length || now.alarm >= ALARM.most)
      return { job, also: [], ...(reaching && { kept: job.file.the }) };
    if (wipes(bundle.cards, job.moves))
      return {
        ...planStep(bundle, job, { wiped: true }),
        also: [WIPED_SAYS],
        wiped: true,
        ...(reaching && { kept: job.file.the }),
      };
    const after = planStep(bundle, job, { alarm: ALARM.found });
    const { mood } = jobNow(job.file, after.job.moves, bundle.clock.day);
    return { ...after, also: [mood], ...(reaching && { kept: job.file.the }) };
  }
  const past = here ? (stakes.past ?? []).filter((p) => !now.past.includes(p)) : [];
  const left = now.left.filter((o) => !past.includes(o.part));
  const learnt = stakes.learns ? nextToLearn({ ...now, left }, here, stakes.focus) : null;
  const taken = reaching && !left.length;
  const what: Step = {
    ...(past.length && { past }),
    ...(learnt && { learned: [learnt.part] }),
    ...(taken && { taken: true as const }),
  };
  return {
    ...(Object.keys(what).length ? planStep(bundle, job, what) : { job }),
    also: [
      ...(learnt ? [learnt.knack] : []),
      ...(stakes.learns && !learnt
        ? [
            stakes.focus
              ? "They already know that part. No new information on that question."
              : "There is nothing more to find out about this job. They have it all.",
          ]
        : []),
      ...(reaching && !taken ? left.map((o) => `Still in the way: ${o.what}`) : []),
    ],
    ...(taken && { got: job.file.the }),
    ...(reaching && !taken && { kept: job.file.the }),
  };
}

/** What reading up at home turned up: a way round one thing, or null when there is nothing. */
export async function readUpOnJob(bundle: LifeBundle): Promise<string | null> {
  if (bundle.story) return readUpOnStory(bundle);
  const on = onTheJob(bundle);
  const word = on && !on.now.inHand ? nextToLearn(on.now, on.here) : null;
  if (!word) return null;
  await step(bundle, bundle.job!, { learned: [word.part] });
  return word.knack;
}

/** What a scene did to the job with no roll in it (`GmAnswer.job`, already held to what
 * they could do). */
export function planJobScene(bundle: LifeBundle, did: NonNullable<GmAnswer["job"]>) {
  const { job } = bundle;
  if (!job || !onTheJob(bundle)) return;
  const { past, heard, thing, fixed, quits, saw } = did;
  if (
    thing === "handed_over" &&
    (!onTheJob(bundle)!.now.inHand ||
      bundle.campaign.location_key !== jobMeeting(job.file.placeKey).key)
  )
    throw new Error("Bring the pickup to the agreed meeting first.");
  const ended: JobEnding | undefined = quits
    ? quits
    : thing === "handed_over"
      ? "delivered"
      : thing === "sold" || thing === "gone"
        ? thing
        : undefined;
  const what: Step = {
    ...(past.length && { past }),
    ...(saw?.length && { saw }),
    ...(heard && { learned: ["eyes" as const] }),
    ...(thing === "taken" && { taken: true as const }),
    ...(fixed && { settled: true as const }),
    ...(ended && { ended }),
  };
  if (!Object.keys(what).length) return;
  const { worth } = onTheJob(bundle)!.now;
  const { move } = planStep(bundle, job, what);
  return ended === "sold"
    ? { move, cash: worth, receipt: `Sold ${job.file.the} for ${worth}eb` }
    : { move };
}

/** What a fight did to the job, and what the Game Master is told of it. Only one with the
 * people keeping the thing counts, or one the player lost with it in their pocket. */
export function planJobFight(
  bundle: LifeBundle,
  at: string,
  { against, story, beside }: Pick<LifeFight, "against" | "story" | "beside">,
  result: LifeFightResult,
  /** How much noise it made, when nobody swung. A fight always makes the same. */
  noise: number | null = null,
): { move?: CampaignEventInsert | undefined; report: string } | null {
  if (bundle.story)
    return planStoryFight(
      bundle,
      { against, ...(beside && { beside }), ...(story && { story }) },
      result,
      noise !== null,
    );
  const { job } = bundle;
  const on = onTheJob(bundle);
  if (!job || !on) return null;
  const heard = noise ?? ALARM.fought;
  const { now } = on;
  const { guards: theirs, onSite, atRisk } = pickupFight(job.file, now, at, against);
  const lost = result.ending === "lost" && atRisk;
  if (!onSite && !lost) return atRisk ? { report: `The player still has ${job.file.the}.` } : null;
  const gone = [...result.dead, ...result.down, ...result.ran].map((p) => p.id);
  const out = theirs.map((g) => g.id).filter((id) => result.ending === "won" || gone.includes(id));
  const { job: after, move } = planStep(bundle, job, {
    ...(at === job.file.placeKey && heard && { alarm: heard }),
    ...(out.length && { out }),
    ...(lost && { lost: true as const }),
  });
  const { mood } = jobNow(job.file, after.moves, bundle.clock.day);
  return {
    move,
    report: [
      lost && `They took ${job.file.the} back, and it is where it was, at the site.`,
      !lost && now.inHand && `The player still has ${job.file.the}.`,
      !now.inHand && `${job.file.the} is still where it was.`.replace(/^./, (c) => c.toUpperCase()),
      at === job.file.placeKey && mood,
    ]
      .filter(Boolean)
      .join(" "),
  };
}

/**
 * The job is over: the wrap-up every job has.
 *
 * What the city noticed was priced as it happened, the way everything in Life is, so the
 * settlement tells it and charges for none of it again. Asked for twice, it settles once.
 */
export async function settleOpenJob(campaignId: string): Promise<void> {
  const bundle = await loadLife(campaignId);
  if (bundle.story) return settleStory(bundle);
  const { job } = bundle;
  if (!job || bundle.campaign.status !== "active") return;
  const { over } = jobNow(job.file, job.moves, bundle.clock.day);
  if (!over) throw new Error("This job is not finished yet.");
  const delivered = over === "delivered";
  const next = finishOpenJob(job.mission, job.runtime, delivered);
  if (next !== job.runtime) await saveMissionRuntime(campaignId, next);
  await settleMission(
    { campaign: bundle.campaign, character: bundle.character, agreedPayout: job.payout },
    next,
    job.mission,
    delivered,
    jobClosing(job.file, over, job.broker.name),
  );
}

/** A named handoff or confirmed withdrawal has no interpretation left to
 * buy. Check the very same location and state as a typed decision. */
export async function decideJob(bundle: LifeBundle, choice: "leave" | "deliver") {
  const { job, story, campaign } = bundle;
  const run = job ?? story;
  if (!run) throw new Error("This job is no longer open.");
  const leaving = choice === "leave";
  const plan = job
    ? planJobScene(bundle, {
        thing: leaving ? "none" : "handed_over",
        quits: leaving ? "quit" : null,
        past: [],
        fixed: false,
        heard: false,
      })
    : leaving
      ? planStoryScene(bundle, { did: [], met: [], quits: true, costs: 0 })
      : undefined;
  if (!plan) throw new Error("The job has changed. Check the file.");
  // The identity is tied to this run's last move. A new campaign or repeat
  // of this same job can't accidentally inherit an old delivery.
  const who = run.broker.name;
  await commitJobAction(bundle, {
    kind: "scene",
    request: `${choice}-${run.seq}`,
    move: plan.move,
    scene: {
      campaign_id: campaign.id,
      type: "life_narration",
      summary: leaving
        ? `You let ${who} know you’re out.`
        : `${who} takes ${job!.file.the} from you and checks it over. “We’re good.”`,
      data: {
        at: campaign.location_key,
        day: campaign.day,
        title: "",
        actions: [],
        decision: choice,
      },
    },
  });
}
