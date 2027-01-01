/**
 * "Previously": the last job, retold when you come back to Life.
 *
 * Finishing a job and starting the next stretch of Life are two screens, and
 * between them a player may close the tab for a night. The Life screen then
 * opens on the situation — a bar, a bill — with nothing to say about the thing
 * that was happening when they left. `welcomeBack` covers what is OWED after a
 * long gap; this covers what HAPPENED, which is the other half of picking a
 * story back up.
 *
 * It reads the closing frame the settlement stored with the receipt
 * (`readClosingFrameEventData`), so it is the same moment Aftermath showed, not a
 * second telling. It shows for exactly as long as it is news: the newest settled
 * job only, until the player does anything in Life, or says they have seen it.
 * It never shows a frame for an older job, never invents one for a quiet job, and
 * has no clock, no streak and no "come back" in it.
 *
 * Pure: rows in, a frame (or nothing) out.
 */
import {
  LEDGER_EVENTS,
  readClosingFrameEventData,
  readJobAfter,
  screamsheet,
  type ClosingFrame,
  type StoryEnd,
  type SheetItem,
} from "@/engine";
import { payloadOf, readStoryEnd } from "@/engine/ledger";
import type { CampaignEvent } from "@/lib/backend";

export type LatestFrame = {
  frame: ClosingFrame;
  /** The `job_settled` receipt it came from, so it is dismissed once per job. */
  settledId: string;
  settledSeq: number;
};

/**
 * The frame of the NEWEST settled job. If that job closed quietly, there is
 * none: an older job's frame is history, not what just happened.
 */
export function latestClosingFrame(settled: CampaignEvent[]): LatestFrame | null {
  let newest: CampaignEvent | null = null;
  for (const event of settled) {
    if (event.type !== LEDGER_EVENTS.jobSettled) continue;
    if (newest === null || event.seq > newest.seq) newest = event;
  }
  if (!newest) return null;
  const frame = readClosingFrameEventData(newest.data);
  return frame ? { frame, settledId: newest.id, settledSeq: newest.seq } : null;
}

/**
 * The receipt of the job in progress, once it has settled. Aftermath reads this
 * while the settlement may still be in flight, so it must not hand back the
 * PREVIOUS job's receipt in the meantime: the settled receipt has to come after
 * this job began, and when the window no longer reaches back to the start it has
 * to be inside the window itself.
 */
function settledOfCurrentJob(input: {
  /** The recent ledger, newest last. */
  events: CampaignEvent[];
  /** Every settled-job receipt, whole. */
  settled: CampaignEvent[];
}): CampaignEvent | null {
  let startedSeq = -1;
  for (const event of input.events) {
    if (event.type === "mission_started" && event.seq > startedSeq) startedSeq = event.seq;
  }
  let newest: CampaignEvent | null = null;
  for (const event of input.settled) {
    if (event.type !== LEDGER_EVENTS.jobSettled) continue;
    if (newest === null || event.seq > newest.seq) newest = event;
  }
  if (!newest || newest.seq < startedSeq) return null;
  if (startedSeq === -1 && !input.events.some((e) => e.id === newest.id)) return null;
  return newest;
}

/** How the job in progress ended, once it has settled. */
export function frameOfCurrentJob(input: {
  events: CampaignEvent[];
  settled: CampaignEvent[];
}): ClosingFrame | null {
  const receipt = settledOfCurrentJob(input);
  return receipt ? readClosingFrameEventData(receipt.data) : null;
}

/** How the job just settled came out, when it was a story: what became of everybody. */
export function storyEndOfCurrentJob(input: {
  events: CampaignEvent[];
  settled: CampaignEvent[];
}): StoryEnd | null {
  const receipt = settledOfCurrentJob(input);
  return receipt ? readStoryEnd(receipt.data) : null;
}

/**
 * The frame to open Life on, or null when it is no longer news: the player has
 * already acted since the job closed, or has seen it and put it away.
 */
export function previouslyFor(input: {
  latest: LatestFrame | null;
  /** The recent ledger, newest last. */
  events: CampaignEvent[];
  dismissedId: string | null;
}): ClosingFrame | null {
  const { latest } = input;
  if (!latest) return null;
  // The roll itself stays in the receipt. Leave the new scene to the
  // player when a die was the only thing worth recapping.
  if (!latest.frame.thread && ["critical", "hardest_check"].includes(latest.frame.peak?.kind ?? ""))
    return null;
  if (input.dismissedId === latest.settledId) return null;
  const acted = input.events.some((e) => e.type === "player_input" && e.seq > latest.settledSeq);
  return acted ? null : latest.frame;
}

const KEY = "nct.previously";

/** What this browser has put away for a campaign. Storage can be absent or blocked. */
export function readDismissed(campaignId: string): string | null {
  try {
    return window.localStorage.getItem(`${KEY}.${campaignId}`);
  } catch {
    return null;
  }
}

export function writeDismissed(campaignId: string, settledId: string): void {
  try {
    window.localStorage.setItem(`${KEY}.${campaignId}`, settledId);
  } catch {
    // A convenience, not state: if it cannot be kept it simply shows again.
  }
}

/**
 * What the Screamsheet will print about the job that just settled: its headline,
 * and the Reputation it earned if it earned any. Read from the settled receipts
 * alone — a receipt now carries its own day and venue — so Aftermath can show
 * the cutting without loading the rest of the ledger. A clean or quiet job has
 * none, and the wrap-up says nothing rather than something. Like the closing
 * frame, it is only ever THIS job's: while the settlement is still in flight the
 * previous job's cutting is not shown in its place.
 */
export function clippingsFor(input: {
  events: CampaignEvent[];
  settled: CampaignEvent[];
  handle: string;
}): SheetItem[] {
  const receipt = settledOfCurrentJob(input);
  if (!receipt) return [];
  const seq = receipt.seq;
  return screamsheet({ events: input.settled, handle: input.handle }).filter(
    (item) => item.seq === seq,
  );
}

/** A single thing a person on the line or in the room remembers. Only
 * this person's entry on a settled receipt qualifies. A later job with
 * the same person supersedes it, even if that job went quietly. */
export function lastWorkTogether(
  events: readonly Pick<CampaignEvent, "type" | "seq" | "data">[] | undefined,
  key: string,
  expectedName?: string,
): string | null {
  if (!events || !key) return null;
  let seq = -1;
  let text: string | null = null;
  for (const e of events) {
    if (e.type !== LEDGER_EVENTS.jobSettled || e.seq <= seq) continue;
    const data = payloadOf(e);
    const people = data["people"];
    const person = (Array.isArray(people) ? people : [])
      .map((p) => payloadOf({ data: p }))
      .find((p) => p["key"] === key);
    if (!person && data["brokerKey"] !== key) continue;
    seq = e.seq;
    if (expectedName && (person?.["name"] ?? data["brokerName"]) !== expectedName) {
      text = null;
      continue;
    }
    const remembered = readJobAfter(e.data)?.contacts.find((p) => p.key === key);
    text = remembered?.cost ?? remembered?.fact ?? null;
    if (text || !person) continue;
    const before = person["before"],
      after = person["after"],
      name = person["name"];
    if (typeof name !== "string" || typeof after !== "number" || before === after) continue;
    const known = readClosingFrameEventData(e.data)?.title;
    const when = known ? `After ${known}` : "After your last job together";
    if (typeof before === "number")
      text = `${when}, ${name} trusted you ${after > before ? "more" : "less"}.`;
    if (before === null) text = `${when}, you kept ${name}’s number.`;
  }
  return text;
}
