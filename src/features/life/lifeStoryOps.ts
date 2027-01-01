/** What happens on a story job (`lifeStory.ts`), written down.
 *
 * Every step is a `story_moved` row, put there by what the player did: something they found
 * out, a roll, somebody walking in, a fight. Nothing is worked out here that the story does
 * not say. The end of it goes through the one settlement every job has. No React in here. */
import {
  closeStory,
  closeTheStory,
  eventsHere,
  goalInWords,
  isTheirs,
  LEDGER_EVENTS,
  nextLead,
  partnerIn,
  planOf,
  spotOpen,
  stepsHere,
  storyNow,
  storyOf,
  type LifeFight,
  type LifeFightResult,
  type PlanNow,
  type Story,
  type StoryMove,
} from "@/engine";
import { isMeetingChoice } from "@/engine/tales/firstMeeting";
import { secondTries, availableMethods, missedWith } from "@/engine/stories/storyWays";
import { storyMovedEventData, type GmStakes } from "@/engine/ledger";
import { saveMissionRuntime } from "@/features/campaign/missionState";
import { feelsAfter, foeIn } from "@/features/campaign/feud";
import { keyOf } from "@/features/campaign/people";
import { settleMission } from "@/features/play/playSettleOps";
import {
  appendCampaignEvent,
  type CampaignEventInsert,
  type FullCampaign,
  type Json,
} from "@/lib/backend";
import { loadLife, type LifeBundle } from "./lifeBundleOps";
import type { GmAnswer } from "./gm/schema";
import { commitJobAction } from "./jobAction";
import type { RolledOnJob } from "./lifeJobOps";
import { jobHistory } from "./jobHistory";
import { WIPED, WIPED_SAYS, wipes } from "./wiped";
import {
  couldCome,
  onTheStory,
  openStoryFrom,
  partnerNow,
  storyMeans,
  type LifeStory,
} from "./lifeStory";

type Step = Omit<StoryMove, "missionId" | "day">;
const some = (list: readonly string[]) => (list.length ? [...list] : undefined);

/** What a step reads as in the player's own log: what they now know, and no more. */
function inWords({ story, moves }: LifeStory, day: number, step: Step): string {
  const before = storyNow(story, moves, day);
  const after = storyNow(story, [...moves, { missionId: story.id, day, ...step }], day);
  const { over } = after;
  if (over) return over.over;
  if (step.wiped) return WIPED;
  const failed = story.steps.find((s) => step.missed?.includes(s.id));
  const missed = failed && missedWith(failed, step.via);
  const fresh = after.notes.slice(before.notes.length).map((n) => n.note);
  const hint = story.steps.find((s) => step.hinted?.includes(s.id))?.hint;
  const { crew } = step;
  const came =
    crew && (crew.gone ? `${crew.name} is out of it.` : `${crew.name} is coming with you.`);
  return (
    [
      ...(missed?.risk ? [missed.says] : []),
      ...fresh,
      ...(hint ? [hint] : []),
      ...(came ? [came] : []),
    ].join(" ") ||
    (step.missed ? "That did not work, and somebody noticed." : "Something moved on the job.")
  );
}

/** An empty delta leaves the story as it was. */
function planStep(
  bundle: LifeBundle,
  on: LifeStory,
  what: Step,
): { story: LifeStory; move?: CampaignEventInsert } {
  const { day } = bundle.clock;
  const kept = Object.fromEntries(
    Object.entries(what).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length)),
  ) as Step;
  if (!Object.keys(kept).length) return { story: on };
  const move: StoryMove = { missionId: on.story.id, day, ...kept };
  // A conditional ending (including one triggered by a fight) also closes the
  // accounting window. Mark the move that caused it, even before collection.
  const ending = storyNow(on.story, [...on.moves, move], day).over;
  if (ending) move.ended = ending.id;
  const row: CampaignEventInsert = {
    campaign_id: bundle.campaign.id,
    type: LEDGER_EVENTS.storyMoved,
    summary: inWords(on, day, kept),
    data: storyMovedEventData(move) as unknown as Json,
  };
  return { story: { ...on, moves: [...on.moves, move] }, move: row };
}

async function step(bundle: LifeBundle, on: LifeStory, what: Step) {
  const plan = planStep(bundle, on, what);
  if (plan.move) await appendCampaignEvent(plan.move);
  return plan.story;
}

/** The first row there is: the day it was taken, which its last day is counted from. */
export function storyOpening(
  campaignId: string,
  { id, days, brings, people, spots, offer, events }: Story,
  day: number,
  /** Where they already know to look. */
  hinted: string[],
  here: string | null,
): CampaignEventInsert {
  // One invitation, no answer assumed. The same event cannot fire again
  // when the story reaches its original mid-job trigger.
  const contact = events.find((e) => e.call);
  const caller = contact?.call && people.find((p) => p.id === contact.call!.who);
  const crew = people.find((p) => p.id === brings);
  const first = crew && spots.find((s) => s.id === offer.spot);
  const meeting = first && first.placeKey !== here ? first.placeKey : null;
  return {
    campaign_id: campaignId,
    type: LEDGER_EVENTS.storyMoved,
    summary:
      contact?.call && caller
        ? `${caller.name} called. “${contact.call.asks}”`
        : `It has to be settled by the end of day ${day + days.most}.`,
    data: storyMovedEventData({
      missionId: id,
      day,
      ...(hinted.length && { hinted }),
      ...(contact && { seen: [contact.id] }),
      ...(meeting ? { meetAt: meeting } : crew && { crew: { id: crew.id, name: crew.name } }),
    }) as unknown as Json,
  };
}

/**
 * A roll the Game Master asked for on a story, once the dice have spoken.
 *
 * Only a specific attempt gets the result of that step. Improvising can turn up a lead.
 */
export function planStoryRoll(
  bundle: LifeBundle,
  stakes: Pick<GmStakes, "step" | "lead" | "via">,
  worked: boolean,
): RolledOnJob | null {
  const { story: run } = bundle;
  const on = onTheStory(bundle);
  if (!run || !on || !stakes.step) return null;
  const { now, at } = on;
  if (stakes.step === "any") {
    if (!worked) return { story: run, also: [] };
    const lead = nextLead(run.story, now, at, stakes.lead);
    if (!lead)
      return {
        story: run,
        also: ["No new lead on that question. Use only what they already know."],
      };
    return {
      ...planStep(bundle, run, { hinted: [lead.step.id] }),
      also: [`What it gets them is where to look next: ${lead.step.hint}`],
    };
  }
  let tried = stepsHere(run.story, now, at).find((s) => s.id === stakes.step);
  if (stakes.via) {
    const means = storyMeans(bundle);
    const retry = secondTries(run.story, run.moves, now, at, means).find(
      (a) => a.step.id === stakes.step,
    );
    const ways = tried ? availableMethods(tried, means, now) : retry?.methods;
    if (!ways?.some((w) => w.via === stakes.via))
      throw new Error(
        "That approach is no longer available. Take back the check and try something else.",
      );
    tried ??= retry?.step;
  }
  if (!tried) return null;
  const miss = missedWith(tried, stakes.via);
  // What goes wrong and still gets them somewhere is not something to take back.
  if (!worked && !miss?.gets && wipes(bundle.cards, run.moves))
    return { ...planStep(bundle, run, { wiped: true }), also: [WIPED_SAYS], wiped: true };
  if (!worked)
    return {
      ...planStep(bundle, run, {
        missed: [tried.id],
        ...(stakes.via && { via: stakes.via }),
        ...(miss?.sets && { sets: miss.sets }),
        ...(miss?.gets && { did: [tried.id] }),
      }),
      also: miss
        ? [miss.says, ...(miss.gets && tried.note ? [tried.note] : [])]
        : ["They drew attention. This approach is closed for today."],
    };
  return {
    ...planStep(bundle, run, {
      did: [tried.id],
      ...(stakes.via && { via: stakes.via }),
      ...(tried.ends && { ended: tried.ends }),
    }),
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

/** A trip can reveal the next authored event. Nothing the model proposes
 * (a purchase, a roll, another step, an ending) is part of the trip. */
export function planStoryArrival(
  bundle: LifeBundle,
  seen: string | undefined,
): ReturnType<typeof planStoryScene> {
  const on = onTheStory(bundle);
  if (!seen || !on || !bundle.story) return;
  const expected = eventsHere(bundle.story.story, on.now, on.at).next;
  if (expected?.id !== seen) return;
  const { move } = planStep(bundle, bundle.story, { seen: [seen] });
  return move ? { move } : undefined;
}

/** What a scene did to the story with no roll in it (`GmAnswer.story`, already held to what
 * could be done). Looked up again on the rows as they are now. */
export function planStoryScene(
  bundle: LifeBundle,
  { did, seen, met, quits, costs }: NonNullable<GmAnswer["story"]>,
) {
  const { story: run } = bundle;
  const on = onTheStory(bundle);
  if (!run || !on) return;
  const { story } = run;
  // The decision may have gone away while this reply was in flight.
  if (did.some(isMeetingChoice)) {
    if (
      did.length !== 1 ||
      costs ||
      quits ||
      seen ||
      eventsHere(story, on.now, on.at).next ||
      !stepsHere(story, on.now, on.at).some((s) => s.offer && s.id === did[0])
    )
      return;
  }
  const ends = story.steps.find((s) => did.includes(s.id) && s.ends)?.ends;
  const { move } = planStep(bundle, run, {
    did: some(did.filter((id) => !on.now.flags.has(id))),
    seen: some(seen && !on.now.flags.has(seen) ? [seen] : []),
    met: some(met.filter((id) => !on.now.flags.has(`${id}.met`))),
    ended: quits ? story.quit : ends,
  } as Step);
  if (!move) return;
  return costs ? { move, cash: -costs, receipt: `Paid ${costs}eb — handed over` } : { move };
}

/** The story a campaign is on, off its own rows and nothing else. */
export async function storyIn(full: FullCampaign): Promise<LifeStory | null> {
  if (!storyOf(full.campaign.current_mission_id)) return null;
  return openStoryFrom(full, await jobHistory(full.campaign.id));
}
/** What one of its fights is about, as things stand today. */
export const planFor = (run: LifeStory | null, fight: string, day: number): PlanNow | null =>
  run && planOf(run.story, fight, storyNow(run.story, run.moves, day));

/** Somebody the player knows comes along, for whatever they asked. Asked for twice, they come
 * once: with somebody already there, nobody else could. */
export async function bringAlong(campaignId: string, id: string): Promise<void> {
  const bundle = await loadLife(campaignId);
  const offer = onTheStory(bundle) && couldCome(bundle).find((o) => o.id === id);
  if (!offer) return;
  const { eurobucks } = bundle.vitals;
  if (offer.asks > eurobucks) throw new Error("You do not have that much on you.");
  const { move } = planStep(bundle, bundle.story!, { crew: { id: offer.id, name: offer.name } });
  if (move)
    await commitJobAction(bundle, {
      kind: "recruit",
      move,
      cash: -offer.asks,
      receipt: `Paid ${offer.name} ${offer.asks}eb to come along.`,
    });
}

/** What a fight did to the story, and what the Game Master is told of it. */
export function planStoryFight(
  bundle: LifeBundle,
  { story: id, against, beside }: Pick<LifeFight, "story" | "against" | "beside">,
  result: LifeFightResult,
  /** It was got out of without a blow. */
  calm: boolean,
) {
  const { story: run } = bundle;
  const on = onTheStory(bundle);
  if (!run || !on) return null;
  const { story } = run;
  const theirs = (people: readonly { id: string }[]) =>
    people.map((p) => p.id).filter((x) => story.people.some((p) => p.id === x));
  const ending = calm && result.ending === "won" ? "calm" : result.ending;
  const dead = theirs(result.dead);
  const known = id && story.fights.some((f) => f.id === id);
  const { goal } = result;
  const plan = known ? planOf(story, id, on.now)?.goal : undefined;
  // Whoever they brought is carried home, or does not go home.
  const partner = partnerIn(run.moves);
  const down = [...result.dead, ...result.down].some((p) => p.id === partner?.id);
  const home = beside && partner && down && { ...partner, gone: true as const };
  // Whoever is beaten is out of it. Whoever was talked round may yet be back.
  const out = theirs([...(ending === "won" ? against : result.down), ...(home ? [home] : [])]);
  if (!known && !dead.length && !out.length && !home) return null;
  const { story: after, move } = planStep(bundle, run, {
    ...(known && { fight: { id, ending, ...(goal && { goal }) } }),
    ...(home && { crew: home }),
    dead: some(dead),
    out: some([...new Set(out)].filter((x) => !dead.includes(x))),
    met: some(theirs(against).filter((x) => !on.now.flags.has(`${x}.met`))),
  } as Step);
  const now = storyNow(story, after.moves, bundle.clock.day);
  const came = goalInWords(plan, goal);
  const hurt = home && !result.dead.some((p) => p.id === home.id);
  const said = [
    ...came,
    ...(hurt ? [`${home.name} is alive, needs a ripperdoc, and is out of this job.`] : []),
  ];
  if (now.over)
    return { move, report: [...said, `That is the end of the job. ${now.over.over}`].join(" ") };
  const fresh = now.notes.slice(on.now.notes.length).map((n) => n.note);
  // Somewhere they were about to be sent is somewhere they can go now.
  const opened = story.spots.filter((s) => spotOpen(s, now) && !spotOpen(s, on.now));
  return { move, report: [...said, ...fresh, ...opened.map((s) => s.why)].join(" ") };
}

/** It is over: what it paid, what became of everybody, and the wrap-up every job has. */
export async function settleStory(bundle: LifeBundle): Promise<void> {
  const { campaign, character, story: run, clock } = bundle;
  if (!run || campaign.status !== "active") return;
  const { mission, runtime, payout, moves, story } = run;
  const now = storyNow(story, moves, clock.day);
  if (!now.over) throw new Error("This job is not finished yet.");
  const closing = closeStory(story, now, now.over, payout, run.broker.key);
  // Nobody was ever going to pay for some of them, and seeing it through is what counts.
  const met = (closing.pays > 0 || !story.pays) && closing.brokerStanding >= 0;
  // Somebody who saw it through beside them thinks the more of them for it.
  const partner = met && partnerNow(bundle);
  if (partner && partner.id !== run.broker.key) {
    // Whoever came at them does not count. Anybody else who did not go home does.
    const came = story.fights
      .filter((f) => now.flags.has(`${f.id}.over`))
      .flatMap((f) => f.who.map((w) => w.who));
    const lost = story.people.some((p) => now.flags.has(`${p.id}.dead`) && !came.includes(p.id));
    if (!lost) closing.story.home = true;
    closing.story.beside = partner.id;
    closing.story.keeps.push({
      id: partner.id,
      name: partner.name,
      by: 1,
      is: "",
      look: {},
      at: "",
    });
  }
  // How it came out between the player and whoever wanted them dead is how they feel from now on.
  const foe = foeIn(bundle.npcs);
  const feels = foe && isTheirs(story.id) && feelsAfter(now.over.id);
  if (typeof feels === "number" && run.broker.key === keyOf(foe!))
    closing.brokerStanding = feels - foe!.disposition;
  const next = closeTheStory(mission, runtime, met);
  if (next !== runtime) await saveMissionRuntime(campaign.id, next);
  await settleMission({ campaign, character, agreedPayout: payout }, next, mission, met, closing);
}
