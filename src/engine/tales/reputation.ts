/** A reason for the next client to go looking for this runner. No new
 * score. Only the latest settlement can steer a draw, and only amongst
 * equally due plots, after honouring the broker's side. */
import { LEDGER_EVENTS, payloadOf, readJobSettledMeta, readStoryEnd } from "../ledger";
import { readJobAfter } from "../jobAfter";

const referrals = {
  discretion: {
    plots: ["tape", "witness", "nights"],
    line: "The client asked for somebody who can keep a name out of circulation.",
  },
  publicity: {
    plots: ["gig", "sickness", "chrome"],
    line: "The client wants somebody who can get a story heard across town.",
  },
  delivery: {
    plots: ["coffin", "parcel", "party"],
    line: "Word is, you can get a difficult delivery all the way to the door.",
  },
  loyalty: {
    plots: ["pit", "iron", "tenants"],
    line: "Somebody vouched for you. Said you stayed when you could have left.",
  },
  buyer: {
    plots: ["party", "parcel", "tape", "iron"],
    line: "Another buyer heard you’ll listen to a second price. The client wants to know who gets the last word.",
  },
};
export type Referral = keyof typeof referrals;
export const isReferral = (v: unknown): v is Referral =>
  typeof v === "string" && Object.hasOwn(referrals, v);
export const lookingFor = (why: Referral, plot: string) => referrals[why].plots.includes(plot);
export const referralLine = (why: Referral) => referrals[why].line;

// Key both halves. Two jobs ending in "back" need not have anything in
// common. This also works for a written ending saved before referrals.
export const wordFrom: Record<string, Partial<Record<Referral, string[]>>> = {
  "story-a-night-at-the-opera": {
    publicity: ["aired"],
    loyalty: ["patrons", "hospital"],
    discretion: ["cured"],
  },
  "story-staying-vigilant": { publicity: ["aired", "filed"], loyalty: ["hers"], buyer: ["sold"] },
  "story-popcorn-flavored-kibble": {
    discretion: ["quiet"],
    loyalty: ["truth", "shut"],
    delivery: ["wrap"],
    buyer: ["snaps", "softly"],
  },
  "story-reaping-the-reaper": {
    loyalty: ["goodnight"],
    delivery: ["handed", "vault"],
    discretion: ["broken"],
  },
  "story-stitch-to-wear": {
    delivery: ["back", "plain"],
    loyalty: ["mend"],
    buyer: ["flogged", "bought"],
  },
  "story-agents-of-desire": {
    discretion: ["bay", "free"],
    loyalty: ["boat"],
    delivery: ["back"],
    buyer: ["sold"],
  },
  "story-drummer-and-the-whale": { loyalty: ["over", "make"], discretion: ["deep"] },
  "story-bathed-in-red": {
    publicity: ["truth"],
    discretion: ["dead"],
    loyalty: ["dave", "lilah"],
    buyer: ["sold"],
  },
  "story-one-red-night": {
    publicity: ["light"],
    discretion: ["quiet", "circle"],
    buyer: ["names", "bury"],
  },
};

export function workReferral(
  events: readonly { type: string; seq: number; data: unknown }[],
): Referral | null {
  let last: (typeof events)[number] | undefined;
  for (const row of events)
    if (row.type === LEDGER_EVENTS.jobSettled && row.seq > (last?.seq ?? -1)) last = row;
  if (!last) return null;
  const { missionId } = readJobSettledMeta(last.data);
  if (!missionId) return null;
  const end = readStoryEnd(last.data);
  if (end && Object.hasOwn(wordFrom, missionId)) {
    for (const [word, ids] of Object.entries(wordFrom[missionId]!))
      if (isReferral(word) && ids.includes(end.id)) return word;
    return null;
  }
  const word = readJobAfter(last.data)?.word;
  if (word && isReferral(word)) return word;
  if (end?.there && end.id !== "alone") return "loyalty";
  return null;
}

/** A new job must not resurrect a previous relationship. Key, name, and
 * current direction of feeling all come from the live contacts. */
export function recentWork(events: readonly { type: string; seq: number; data: unknown }[]) {
  const byKey = new Map<string, { name: string; memory: string }>();
  const seen = new Set<string>();
  for (const event of [...events].sort((a, b) => b.seq - a.seq)) {
    if (event.type !== LEDGER_EVENTS.jobSettled) continue;
    const d = payloadOf(event);
    for (const { key, name, cost, fact } of readJobAfter(event.data)?.contacts ?? []) {
      if (seen.has(key)) continue;
      const text = cost ?? fact;
      if (text.length <= 160) byKey.set(key, { name, memory: text });
      seen.add(key);
    }
    if (typeof d["brokerKey"] === "string") seen.add(d["brokerKey"]);
    if (Array.isArray(d["people"]))
      for (const data of d["people"]) {
        const key = payloadOf({ data })["key"];
        if (typeof key === "string") seen.add(key);
      }
  }
  return byKey;
}
