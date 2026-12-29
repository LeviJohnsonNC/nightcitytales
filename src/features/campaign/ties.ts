/**
 * The player's own people knowing each other (`engine/ties.ts`), read off the campaign: who
 * they are to each other, what the player has been told of it, and a piece of news a day going
 * from one of them to another. What there was to hear is on rows that are there anyway. All
 * that is written is that it was heard, and what it did to how they feel.
 */
import {
  calledBy,
  cameTo,
  heardMoves,
  heardSays,
  HEARD,
  mendHint,
  tieSays,
  tiesOf,
  type Heard,
} from "@/engine";
import {
  LEDGER_EVENTS,
  readWordTravelled,
  wordTravelledEventData,
  type WordTravelled,
} from "@/engine/ledger";
import {
  fileStartingEvent,
  setNpcDisposition,
  type CampaignEvent,
  type CampaignNpc,
  type Json,
} from "@/lib/backend";
import { castMemberFrom } from "./castSeeding";
import type { Closeness } from "./closer";
import { hasTurned } from "./friendState";
import { HOME_VISIT } from "./homeGuests";
import { keyOf } from "./people";

type Row = Pick<CampaignEvent, "type" | "data">;
/** Two of the player's people, as things are between them now. */
export type TieNow = {
  between: readonly [CampaignNpc, CampaignNpc];
  bad: boolean;
  /** It was bad, and the player put it right. */
  mended: boolean;
  why: string;
  /** One of them has told the player. */
  known: boolean;
};
export type Ties = { ties: TieNow[]; heard: WordTravelled[] };
export const NO_TIES: Ties = { ties: [], heard: [] };

/** The days somebody had a good evening at the player's place. */
const goodDays = (rows: readonly Row[], key: string) =>
  rows.flatMap((r) => {
    const { npcKey, what, day } = (r.data ?? {}) as Record<string, unknown>;
    return r.type === HOME_VISIT && npcKey === key && what !== "came" && typeof day === "number"
      ? [day]
      : [];
  });

export function tiesNow(on: {
  campaignId: string;
  npcs: readonly CampaignNpc[];
  closer: readonly Closeness[];
  /** Every visit there has been, and everything anybody has heard. */
  rows: readonly Row[];
}): Ties {
  const heard = on.rows.flatMap((r) =>
    r.type === LEDGER_EVENTS.wordTravelled ? (readWordTravelled(r.data) ?? []) : [],
  );
  const trusts = (npc: CampaignNpc) =>
    on.closer.some((c) => c.key === keyOf(npc) && cameTo(c.step, "trust"));
  const ties = tiesOf(on.campaignId).flatMap(({ between, bad, why }): TieNow[] => {
    const [a, b] = between.map((role) =>
      on.npcs.filter((n) => castMemberFrom(n)?.role === role),
    ) as [CampaignNpc[], CampaignNpc[]];
    // Whoever has a dead one's chair never knew them, or anybody they knew.
    if (a.length !== 1 || b.length !== 1) return [];
    const two = [a[0]!, b[0]!] as const;
    const days = goodDays(on.rows, keyOf(two[1]));
    const mended = bad && goodDays(on.rows, keyOf(two[0])).some((d) => days.includes(d));
    const known = two.some(trusts) || heard.some((h) => two.some((n) => keyOf(n) === h.who));
    return [{ between: two, bad, mended, why, known }];
  });
  return { ties, heard };
}

/** Everybody one of them has something to do with, that the player has been told about. */
const withThem = ({ ties }: Ties, key: string) =>
  ties.flatMap((tie) => {
    const [a, b] = tie.between;
    const other = keyOf(a) === key ? b : keyOf(b) === key ? a : null;
    return other && other.status !== "dead" && tie.known ? [{ ...tie, other }] : [];
  });

export type KnowsLine = { who: string; says: string; bad: boolean; hint: string | null };
/** For their page: who else of the player's people they know, and what would put it right. */
export const knowsLines = (ties: Ties, npc: CampaignNpc, home: boolean): KnowsLine[] =>
  withThem(ties, keyOf(npc)).map(({ other, ...tie }) => {
    const [a, b] = [calledBy(other.name), calledBy(npc.name)];
    const bad = tie.bad && !tie.mended;
    return {
      who: keyOf(other),
      says: tieSays(tie, a, b),
      bad,
      hint: bad && home ? mendHint(a, b) : null,
    };
  });

/** What they heard last about the player from somebody they know. */
export function lastHeard(
  { ties, heard }: Ties,
  npc: CampaignNpc,
): { says: string; day: number } | null {
  const last = heard.filter((h) => h.who === keyOf(npc)).at(-1);
  const tie = last && ties.find(({ between }) => between.some((n) => keyOf(n) === last.about));
  const about = tie?.between.find((n) => keyOf(n) === last!.about);
  if (!last || !about) return null;
  const bad = tie!.bad && last.what !== "mended";
  return {
    says: heardSays(last.what, bad, calledBy(about.name), calledBy(npc.name)),
    day: last.day,
  };
}
/** The same for the Game Master, who can have them bring it up. */
export function tiesForGm(ties: Ties, npc: CampaignNpc | undefined): string[] {
  if (!npc) return [];
  const heard = lastHeard(ties, npc);
  return [
    ...withThem(ties, keyOf(npc)).map(({ other, ...tie }) =>
      tieSays(tie, other.name, npc.name).replace("that was you", "that was the player"),
    ),
    ...(heard
      ? [
          `On day ${heard.day}: ${heard.says}`
            .replace("what you've been to each other", "what the player and they have been")
            .replace(/\byou are\b/g, "the player is")
            .replace(/\byou'd\b/g, "the player would")
            .replace(/\byou\b/g, "the player"),
        ]
      : []),
  ];
}

/** What there is to hear about the player and somebody, off what is true today. */
function newsOf(npc: CampaignNpc, closer: readonly Closeness[], mended: boolean): Heard[] {
  if (npc.status === "dead") return ["dead"];
  if (hasTurned(npc)) return ["turned"];
  const step = closer.find((c) => c.key === keyOf(npc))?.step ?? "know";
  return HEARD.filter(
    (what) =>
      (what === "bleed" && cameTo(step, "bleed")) ||
      (what === "family" && cameTo(step, "family")) ||
      (what === "mended" && mended),
  );
}

/** One piece of news going from one of them to another, if there is any that has not. It is
 * nobody's day: they heard, that is all. The row goes first, so a line that drops can only
 * ever cost the player nothing. */
export async function wordToday(input: {
  campaignId: string;
  day: number;
  closer: readonly Closeness[];
  ties: Ties;
}): Promise<WordTravelled | null> {
  const { campaignId, day, closer } = input;
  const { ties, heard } = input.ties;
  for (const { between, bad: was, mended } of ties)
    for (const [about, npc] of [between, [between[1], between[0]] as const]) {
      if (npc.status === "dead") continue;
      const [who, of] = [keyOf(npc), keyOf(about)];
      const what = newsOf(about, closer, mended).find(
        (w) => !heard.some((h) => h.who === who && h.about === of && h.what === w),
      );
      if (!what) continue;
      const bad = was && !mended;
      const word = {
        ...{ who, about: of, what, day },
        by: heardMoves(what, bad, npc.disposition),
      };
      await fileStartingEvent(campaignId, `word:${who}:${of}:${what}`, {
        type: LEDGER_EVENTS.wordTravelled,
        summary: heardSays(what, bad, calledBy(about.name), calledBy(npc.name)),
        data: wordTravelledEventData(word) as unknown as Json,
      });
      if (word.by) await setNpcDisposition(npc.id, npc.disposition + word.by);
      return word;
    }
  return null;
}
