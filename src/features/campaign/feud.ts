/**
 * Whoever wants the player dead, and what they have done about it so far (`engine/feud.ts`).
 *
 * Read off rows every time and stored nowhere: `enemy_coming` for each time it was said that
 * they are on the way, the mark on a settled fight for how it went, and `enemy_came` for one
 * that the player was not there for. The first and the last of those can only be written once
 * each, so a second tab finds it done.
 */
import {
  BLOOD_PEACE,
  calledBy,
  comingSays,
  describePosition,
  FEUD_FEELS,
  FEUD_NAMES,
  FEUD_NOTICE,
  FEUD_SETTLED,
  feudDanger,
  feudNow,
  feudSays,
  habitOf,
  hurtSays,
  markFrom,
  markSays,
  metSays,
  readFeudComing,
  readFeudMeeting,
  readTheirId,
  type FeudComing,
  type FeudDanger,
  type FeudEnd,
  type FeudFoe,
  type FeudFought,
  type FeudMark,
  type FeudMeeting,
  type FeudNow,
  type FeudSettled,
  type HauntPerson,
  type LifeFight,
} from "@/engine";
import {
  LEDGER_EVENTS,
  readAttackEventData,
  readJobSettledMeta,
  readLifeFightMarks,
  readLifeFightSettled,
  readStoryEnd,
  type LifeFightMarks,
} from "@/engine/ledger";
import { hashed } from "@/engine/stories/partner";
import {
  fileStartingEvent,
  listCampaignEventsOfTypes,
  type CampaignEvent,
  type CampaignNpc,
  type Json,
} from "@/lib/backend";
import { arcPersonFor } from "./arcs";
import { castMemberFrom } from "./castSeeding";
import type { Closeness } from "./closer";
import { hasTurned, laidUp, layUp } from "./friendState";
import { keyOf } from "./people";

export type Feud = {
  key: string;
  name: string;
  danger: FeudDanger;
  now: FeudNow;
  comings: FeudComing[];
  /** Everything that has come of it, oldest first. */
  meetings: FeudMeeting[];
  /** What the player did to them that shows. */
  mark: FeudMark | null;
};
type Row = Pick<CampaignEvent, "type" | "data">;

/** Whoever it is, dead or alive. Null for a campaign where nobody was ever that. */
export const foeIn = (npcs: readonly CampaignNpc[]): CampaignNpc | null =>
  npcs.find((n) => castMemberFrom(n)?.role === "enemy" && FEUD_NAMES.includes(n.name)) ?? null;

export function feudOf(input: {
  campaignId: string;
  npcs: readonly CampaignNpc[];
  /** Rows of `CLOSER_EVENTS`, and of settled fights. */
  rows: readonly Row[];
  memories: readonly Row[];
  settledJobs: readonly Pick<CampaignEvent, "data">[];
  /** Every job there has been an offer of, and the one that is open or under way now. */
  offered: readonly string[];
  open: readonly (string | null | undefined)[];
}): Feud | null {
  const npc = foeIn(input.npcs);
  if (!npc) return null;
  const key = keyOf(npc);
  const danger = feudDanger((npc.data as { danger?: unknown } | null)?.danger);
  const comings = input.rows
    .flatMap((r) => (r.type === LEDGER_EVENTS.enemyComing ? (readFeudComing(r.data) ?? []) : []))
    .filter((c) => c.who === key)
    .sort((a, b) => a.n - b.n);
  const meetings = [
    ...input.rows.flatMap((r) =>
      r.type === LEDGER_EVENTS.enemyCame ? (readFeudMeeting(r.data) ?? []) : [],
    ),
    ...input.memories.flatMap((r) => {
      const marks = readLifeFightMarks(r.data);
      return marks?.feud ? [{ ...marks.feud, day: marks.day }] : [];
    }),
  ].sort((a, b) => a.day - b.day || (a.n ?? 0) - (b.n ?? 0));
  const now = feudNow({
    danger,
    comings,
    meetings,
    dead: npc.status === "dead",
    peace: npc.disposition >= BLOOD_PEACE,
    talk: arcPersonFor(npc, input.campaignId)?.state.branch === "involved",
    night: nightWith(key, input),
  });
  const mark = meetings.find((m) => m.left)?.left ?? null;
  return { key, name: npc.name, danger, now, comings, meetings, mark };
}

/** Being asked to see them: whether it has been, and what became of it. Walking out halfway is
 * the same as never going. */
function nightWith(
  key: string,
  on: Pick<Parameters<typeof feudOf>[0], "offered" | "open" | "settledJobs">,
): "asked" | "refused" | FeudSettled | null {
  const id = on.offered.find((o) => readTheirId(o)?.friend.key === key);
  if (!id) return null;
  const row = on.settledJobs.find((r) => readJobSettledMeta(r.data).missionId === id);
  if (!row) return on.open.includes(id) ? "asked" : "refused";
  const end = readStoryEnd(row.data)?.id ?? "";
  return FEUD_SETTLED.find((s) => end.startsWith(s)) ?? "refused";
}
/** How they feel once it is settled between them, whatever they felt before. */
export const feelsAfter = (ending: string): number | null => {
  const end = FEUD_SETTLED.find((s) => ending.startsWith(s));
  return end ? FEUD_FEELS[end] : null;
};

/** Everything a fight says about how the player goes about one, oldest first. */
export function foughtSoFar(rows: readonly Row[]): FeudFought[] {
  return rows.flatMap((row) => {
    const settled = row.type === LEDGER_EVENTS.lifeFightSettled && readLifeFightSettled(row.data);
    const marks = settled && readLifeFightMarks(row.data);
    if (!settled || !marks || marks.undone) return [];
    const used = rows.flatMap((r) => {
      const hit = r.type === LEDGER_EVENTS.attack ? readAttackEventData(r.data) : null;
      const its = (r.data as { encounterId?: unknown } | null)?.encounterId;
      return hit?.playerAttack && its === settled.encounterId
        ? [{ weapon: hit.weapon, melee: hit.attackStyle === "melee" }]
        : [];
    });
    return [{ quiet: !!marks.quiet, company: !!marks.beside?.length, used }];
  });
}

export type FeudDay = {
  campaignId: string;
  day: number;
  npcs: readonly CampaignNpc[];
  feud: Feud | null;
  closer: readonly Closeness[];
  /** Everybody knows how the player goes about things, so nobody has to find out the hard way. */
  known?: boolean;
  /** They are on a job, where nobody comes looking for them. */
  busy: boolean;
  /** Where somebody can be found, the first of them the likeliest, and never the player's home. */
  foundAt: (key: string) => string[];
};
/** One day of it: somebody the player was not there for, or word that they are on the way.
 * Null on a day with nothing new. */
export async function feudToday(input: FeudDay): Promise<{ name: string } | null> {
  const { campaignId, day, feud, npcs } = input;
  if (!feud) return null;
  const { now, name, key } = feud;
  if (now.at === "coming") {
    const { coming } = now;
    if (coming.kind !== "friend" || day <= coming.on) return null;
    await missed(input, coming);
    return { name };
  }
  const foe = npcs.find((n) => keyOf(n) === key);
  if (now.at !== "waiting" || day < now.from || input.busy || !foe || laidUp(foe, day)) return null;
  const { n, last } = now.next;
  const friend = now.next.kind === "friend" ? closestOf(input) : null;
  // Nobody is close enough to go after, so it is the player again.
  const kind = now.next.kind === "friend" && !friend ? "people" : now.next.kind;
  const habit =
    n > 1 || input.known
      ? habitOf(
          foughtSoFar(
            await listCampaignEventsOfTypes(campaignId, [
              LEDGER_EVENTS.attack,
              LEDGER_EVENTS.lifeFightSettled,
            ]),
          ),
        )
      : null;
  const coming: FeudComing = {
    ...{ n, who: key, kind, day, on: day + FEUD_NOTICE },
    ...(last && { last }),
    ...(friend && { friend }),
    ...(habit && { habit }),
  };
  const { title, says } = saidOf(name, coming, day);
  await fileStartingEvent(campaignId, `enemy:coming:${n}`, {
    type: LEDGER_EVENTS.enemyComing,
    summary: `${title}. ${says}`,
    data: coming as unknown as Json,
  });
  return { name };
}
const saidOf = (name: string, coming: FeudComing, day: number) =>
  comingSays(
    { name, coming, ...(coming.friend && { at: describePosition(coming.friend.at) }) },
    day,
  );

/** Whoever would be missed the most, and is on their feet and somewhere to be found. */
function closestOf({ closer, npcs, day, foundAt }: FeudDay): FeudComing["friend"] | null {
  const STEPS = ["know", "trust", "bleed", "family"];
  const near = [...closer]
    .filter((c) => c.step !== "know" && !c.cold)
    .sort(
      (a, b) =>
        STEPS.indexOf(b.step) - STEPS.indexOf(a.step) ||
        b.had.length - a.had.length ||
        a.name.localeCompare(b.name),
    );
  for (const { key, name } of near) {
    const npc = npcs.find((n) => keyOf(n) === key);
    const at = foundAt(key)[0];
    if (at && npc && npc.status !== "dead" && !laidUp(npc, day) && !hasTurned(npc))
      return { key, name, at };
  }
  return null;
}

/** The day went by and the player was somewhere else. Somebody they rang was half ready. */
async function missed({ campaignId, npcs, feud, day }: FeudDay, coming: FeudComing): Promise<void> {
  const friend = coming.friend!;
  const npc = npcs.find((n) => keyOf(n) === friend.key);
  const seen = (npc?.data as { lastSeenDay?: unknown } | null)?.lastSeenDay;
  const warned = typeof seen === "number" && seen >= coming.day;
  const bed =
    npc && npc.status !== "dead"
      ? await layUp(campaignId, npc, { at: friend.at, day: coming.on, saved: warned })
      : null;
  const met: FeudMeeting = {
    ...{ day, n: coming.n, kind: "friend", how: "missed", foe: "absent" },
    friend: friend.name,
  };
  await fileStartingEvent(campaignId, `enemy:came:${coming.n}`, {
    type: LEDGER_EVENTS.enemyCame,
    summary: [
      metSays(feud!.name, met),
      bed &&
        hurtSays(warned ? "warned" : "not", friend.name, bed.until - day, describePosition(bed.at)),
    ]
      .filter(Boolean)
      .join(" "),
    data: { ...met, who: friend.key } as unknown as Json,
  });
}

/** What a fight, or getting out of one, was to the two of them: for its own row, and null for
 * one they had nothing to do with. */
export function feudMark(input: {
  feud: Feud | null;
  fight: LifeFight;
  how: Exclude<FeudEnd, "missed">;
  /** Whoever is on the floor or gave up, and whoever is dead. */
  down?: readonly { id: string }[];
  dead?: readonly { id: string }[];
  /** The fight's own rows. */
  events?: readonly Row[];
  encounterId?: string;
}): LifeFightMarks["feud"] | null {
  const { feud, fight, how, events = [] } = input;
  if (!feud || fight.story) return null;
  const coming = feud.comings.find((c) => c.n === fight.feud);
  const there = fight.against.find((p) => p.id === feud.key);
  if (!coming && !there) return null;
  const is = (list: readonly { id: string }[] = []) => list.some((p) => p.id === feud.key);
  const foe: FeudFoe = !there
    ? "absent"
    : is(input.dead)
      ? "dead"
      : is(input.down)
        ? "down"
        : "away";
  const hit = events.some((e) => {
    const blow = e.type === LEDGER_EVENTS.attack ? readAttackEventData(e.data) : null;
    return !!blow?.playerAttack && !!blow.damage && blow.target === there?.name;
  });
  return {
    ...{ n: coming?.n ?? null, kind: coming?.kind ?? "met", how, foe },
    ...(hit && foe !== "dead" && !feud.mark && { left: markFrom(hashed(input.encounterId ?? "")) }),
    ...(coming?.friend && { friend: coming.friend.name }),
  };
}

/** Everybody who can be found somewhere, with whoever they are after today where they said they
 * would be, all day long. */
export function whereTheyAre(
  people: HauntPerson[],
  feud: Feud | null | undefined,
  day: number,
): HauntPerson[] {
  const coming = feud?.now.at === "coming" ? feud.now.coming : null;
  const friend = coming?.friend;
  if (!friend || coming.on !== day) return people;
  return people.map((p) =>
    p.key === friend.key && !p.laidUp ? { ...p, haunts: [friend.at], laidUp: true as const } : p,
  );
}

/** Whether it is about to happen, here and now, on something the player typed: never at home,
 * never on a job, and for somebody else's sake only where that person is. */
export function comingNow(
  feud: Feud | null,
  on: { day: number; at: string; home: boolean; busy: boolean; up: (key: string) => boolean },
): FeudComing | null {
  if (feud?.now.at !== "coming" || on.home || on.busy) return null;
  const { coming } = feud.now;
  if (coming.kind === "self" && !on.up(feud.key)) return null;
  const { friend } = coming;
  if (friend)
    return on.day === coming.on && on.at === friend.at && on.up(friend.key) ? coming : null;
  return on.day >= coming.on ? coming : null;
}

/** Whether they are on the floor in front of the player, and the player has yet to say. */
export function fateOf(rows: readonly Row[], encounterId: string): { kill: boolean } | null {
  for (const r of rows) {
    const d = r.type === LEDGER_EVENTS.enemyFate ? (r.data as Record<string, unknown>) : null;
    if (d?.["fight"] === encounterId) return { kill: d["kill"] === true };
  }
  return null;
}

/** Everything the player can see of it, on their page. */
export type FeudPage = {
  /** Where it stands, in a line. Bad while anything can still come of it. */
  says: string;
  open: boolean;
  /** Somebody is on the way. */
  coming: FeudWarned | null;
  mark: string | null;
  met: { says: string; day: number }[];
};
export type FeudWarned = {
  key: string;
  name: string;
  title: string;
  says: string;
  knows?: string;
  beats?: string;
};
export function feudWarning(feud: Feud | null, day: number): FeudWarned | null {
  if (feud?.now.at !== "coming") return null;
  const { coming } = feud.now;
  return { key: feud.key, name: feud.name, ...saidOf(feud.name, coming, day) };
}
export function feudPage(feud: Feud | null, day: number): FeudPage | null {
  if (!feud) return null;
  const { now, name, danger, mark, meetings } = feud;
  const coming = feudWarning(feud, day);
  return {
    says: coming?.title ?? feudSays(now, name, danger),
    open: now.at !== "over",
    coming,
    mark: mark && now.at !== "over" ? `${markSays(mark, name).page}.` : null,
    met: meetings.map((m) => ({ says: metSays(name, m), day: m.day })),
  };
}

/** The same for the Game Master, about whoever it is. */
export function feudForGm(feud: Feud | null, key: string, day: number): string | undefined {
  if (!feud) return undefined;
  const { now, name } = feud;
  if (now.at === "coming" && now.coming.friend?.key === key) {
    const { at } = now.coming.friend;
    return `${name} is sending people after them to get at the player: they are at ${describePosition(at)} all of day ${now.coming.on}${day === now.coming.on ? ", which is today" : ""}. If the player tells them, they believe it, and will not hide from it.`;
  }
  if (key !== feud.key) return undefined;
  const been = feud.meetings.slice(-3).map((m) => metSays(name, m));
  const after = {
    coming:
      "They are coming for the player and have let it be known. Nothing the player says to anybody else calls it off.",
    waiting: "They want the player dead and are making up their mind how.",
    night: "It has gone quiet, and they have something they want to say to the player themselves.",
    over: "",
  }[now.at];
  const how = now.at === "over" && now.how !== "dead" ? feudSays(now, name, feud.danger) : "";
  const line = [
    ...been,
    feud.mark && now.at !== "over" && `${calledBy(name)} ${markSays(feud.mark, name).gm}.`,
    after,
    how,
  ]
    .filter(Boolean)
    .join(" ");
  // "You", to the Game Master, is the Game Master.
  return line
    ? line
        .replace(/\byour\b/gi, "the player's")
        .replace(/\byou\b/gi, "the player")
        .replace(/(^|[.!?] )the player/g, "$1The player")
    : undefined;
}
