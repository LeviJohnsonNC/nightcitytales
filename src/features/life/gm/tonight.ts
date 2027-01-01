/** What the campaign already knows, read off the ledger for the GM. Pure.
 *
 * Nothing the GM makes up is kept in a table of its own. It is on a row of the
 * ledger, and is folded back out here. */
import {
  getPlace,
  groundLine,
  GROUNDS,
  OUT_THERE,
  listed,
  REPAIR_DAYS,
  roomKey,
  sameRoom,
  factsAbout,
  isAbout,
  matterLine,
  openMatters,
  stableKey,
  whenDue,
  type FightGround,
  type GroundAt,
  type Known,
  type MadeUpRoom,
  type Matter,
  type PeopleMemory,
} from "@/engine";
import {
  isEveningAction,
  readCashFound,
  readFirstNight,
  readGmNotes,
  readGmStakes,
  readRoomMadeUp,
  readLifeFightMarks,
  type GmStakes,
} from "@/engine/ledger";
import { PACKET_BUDGET } from "@/features/narration/packetBudget";
import type { CampaignEvent } from "@/lib/backend";
import type { Exchange } from "./schema";

/** Things that happened which the player saw, besides the prose. */
const HAPPENED = new Set([
  "travelled",
  "life_action",
  "inventory_changed",
  "action_refused",
  "encounter_ended",
  "life_fight_settled",
  "friend_came",
  "hook_declined",
  "skill_check",
  "check_retracted",
]);

type Row = Pick<CampaignEvent, "id" | "type" | "summary" | "data" | "roll">;
type Lived = Exchange & { day: number | null };

/** How a roll went and what that meant, without the numbers. */
function rolledLine(e: Row, stakes: GmStakes | null): string {
  const name = (e.data as { skill_name?: unknown } | null)?.skill_name;
  const worked = (e.roll as { success?: unknown } | null)?.success === true;
  if ((e.data as { wiped?: boolean } | null)?.wiped) return "It did not work, and nobody noticed.";
  const meant = stakes && (worked ? stakes.win : stakes.lose);
  return (
    `${typeof name === "string" ? name : "A roll"} ${worked ? "worked" : "did not work"}` +
    (meant ? `: ${meant}` : "")
  );
}

function lived(events: readonly Row[], here: string): Lived[] {
  const out: Lived[] = [];
  let stakes: GmStakes | null = null;
  const open = (player: string): Lived => {
    const row: Lived = { player, scene: "", day: null };
    out.push(row);
    return row;
  };
  for (const e of events) {
    if (e.type === "player_input") {
      open(e.summary ?? "");
      continue;
    }
    const first =
      e.type === "life_narration" || e.type === "hook_offered" ? readFirstNight(e.data) : null;
    if (!first && e.type !== "life_narration" && !HAPPENED.has(e.type) && e.type !== "check_prompt")
      continue;
    // An evening kept its own account of itself, in words nobody typed here.
    if (e.type === "life_action" && isEveningAction(e.data)) continue;
    const row = out.at(-1) ?? open("");
    if (e.type === "check_prompt") stakes = readGmStakes(e.data);
    if (e.type === "check_prompt" || !e.summary) continue;
    if (e.type !== "life_narration" && !first) {
      (row.then ??= []).push(e.type === "skill_check" ? rolledLine(e, stakes) : e.summary);
      continue;
    }
    const data = e.data as { at?: unknown; day?: unknown } | null;
    if (typeof data?.at === "string" && data.at !== here)
      row.at = getPlace(data.at)?.name ?? data.at;
    if (typeof data?.day === "number") row.day = data.day;
    if (first) row.player = `${first.label}. ${first.line}`;
    row.scene = [row.scene, first?.lead, e.summary].filter(Boolean).join("\n\n");
  }
  return out;
}

const shown = ({ at, player, scene, then }: Lived): Exchange => ({
  ...(at && { at }),
  player,
  scene,
  ...(then?.length && { then: then.slice(-6) }),
});

/** Everything said and done lately, oldest first. A turn that failed is left out. */
export function tonightFrom(events: readonly Row[], here: string, today: number): Exchange[] {
  return lived(events, here)
    .filter((x) => x.scene && (x.day === null || x.day >= today - 1))
    .slice(-PACKET_BUDGET.tonight)
    .map(shown);
}

/** The turn a roll belongs to, apart from everything before it. */
export function aroundCheck<T extends Row>(
  events: readonly T[],
  promptId: string,
): { before: T[]; player: string; sofar: string; paid: string[] } {
  const at = events.findIndex((e) => e.id === promptId);
  let from = Math.max(0, at);
  while (from > 0 && events[from]!.type !== "player_input") from--;
  const [turn] = lived(events.slice(from, at + 1), "");
  return {
    before: events.slice(0, from),
    player: turn?.player ?? "",
    sofar: turn?.scene ?? "",
    // Already out of their pocket, so that the second half does not charge for it again.
    paid: events
      .slice(from, at)
      .flatMap((e) =>
        e.type === "life_action" ? (/^Paid \d+eb — (.+)$/.exec(e.summary ?? "")?.[1] ?? []) : [],
      ),
  };
}

/** Whether somebody has already seen to their wounds that day. */
export const seenToOn = (events: readonly Row[], day: number): boolean =>
  events.some((e) => (e.data as { patchedUp?: unknown } | null)?.patchedUp === day);

/** Where in the place they were last standing, if they have not left since. */
export function whereabouts(events: readonly Row[]): string {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    // Out of a door or in a clinic bed, a fight never leaves them where it found them.
    if (e.type === "travelled") return "";
    if (e.type === "life_fight_settled") {
      // Nobody has been anywhere when nobody threw a punch.
      const marks = readLifeFightMarks(e.data);
      if (marks?.quiet && marks.stayed) continue;
      return "";
    }
    if (e.type === "life_narration") return readGmNotes(e.data)?.where ?? "";
  }
  return "";
}

export type KnownRoom = MadeUpRoom & { at: string };
const placeOf = (e: Row) => {
  const at = (e.data as { at?: unknown } | null)?.at;
  return typeof at === "string" ? at : null;
};

/** The room a row has them in, and the place it is by. */
function roomIn(e: Row): KnownRoom | null {
  if (e.type === "room_made_up") return readRoomMadeUp(e.data);
  const room = e.type === "life_narration" ? readGmNotes(e.data)?.room : null;
  const at = placeOf(e);
  return room && at ? { ...room, at } : null;
}

/** Every room the GM has made up and the place it is by, last visited first. */
export function roomsMadeUp(events: readonly Row[]): KnownRoom[] {
  const out = new Map<string, KnownRoom>();
  for (const e of events) {
    const room = roomIn(e);
    if (!room) continue;
    const { at } = room;
    const id = `${at}/${roomKey(room.name)}`;
    const known = out.get(id);
    out.delete(id);
    out.set(id, { ...sameRoom(room, known), at });
  }
  return [...out.values()].reverse();
}

/** The row that keeps a room for good, or null when the ones it has already say as much.
 * The light is not worth one: it is whatever it is when they walk in. */
export function roomToKeep(rows: readonly Row[], at: string, room: MadeUpRoom): KnownRoom | null {
  const known = findRoom(rows, at, room.name);
  if (!known) return { ...room, at };
  const now = { ...sameRoom(room, known), at };
  return now.things.length > known.things.length ? now : null;
}

/** The made-up room they are in now, or null when they are somewhere on the map. */
export function roomNow(events: readonly Row[], here: string): KnownRoom | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    if (e.type === "travelled") return null;
    // Whoever won a fight is still standing in the middle of it.
    if (e.type === "life_fight_settled" && !readLifeFightMarks(e.data)?.stayed) return null;
    if (e.type !== "life_narration") continue;
    const room = placeOf(e) === here ? readGmNotes(e.data)?.room : null;
    return room ? findRoom(events, here, room.name) : null;
  }
  return null;
}

/** Who the player knows that was in the last scene with them, and still is: nobody has gone
 * anywhere since. A flat the GM made up is on no map, so this is how the game knows. */
export function besideNow(events: readonly Row[], here: string, day: number): string[] {
  const last = [...events]
    .reverse()
    .find((e) => ["travelled", "life_narration", "life_fight_settled"].includes(e.type));
  if (last?.type !== "life_narration" || placeOf(last) !== here) return [];
  if ((last.data as { day?: unknown } | null)?.day !== day) return [];
  return readGmNotes(last.data)?.with ?? [];
}

/** One of them, as it has come to be. */
export const findRoom = (events: readonly Row[], at: string, name: string): KnownRoom | null =>
  roomsMadeUp(events).find((r) => r.at === at && roomKey(r.name) === roomKey(name)) ?? null;

/** Who has made it plain, out loud, what happens if the player goes on with something
 * here. It holds until they leave, or until it has come to blows. */
export function warnedHere(events: readonly Row[]): { who: string; over: string }[] {
  const out = new Map<string, string>();
  for (const e of events) {
    if (e.type === "travelled" || e.type === "encounter_ended") out.clear();
    // Nor does it stand once it has been settled some other way.
    if (e.type === "life_fight_settled" && !readLifeFightMarks(e.data)?.undone) out.clear();
    if (e.type !== "life_narration") continue;
    const threat = readGmNotes(e.data)?.threat;
    if (threat) out.set(threat.who, threat.over);
  }
  return [...out].map(([who, over]) => ({ who, over })).slice(-4);
}

/** Who the player backed down from here today, and will not have them back in before
 * tomorrow, or null. `room` is the made-up room it happened in, when it was one. */
export function barredHere(
  events: readonly { type: string; data?: unknown }[],
  here: string,
  today: number,
): { who: string; room?: string } | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    const marks = e.type === "life_fight_settled" ? readLifeFightMarks(e.data) : null;
    if (marks?.barred && marks.at === here && marks.day === today)
      return { who: marks.barred, ...(marks.room && { room: marks.room }) };
  }
  return null;
}

/** Whether nobody will serve the player across the counter here today. A made-up room next
 * door that they walked out of is none of the shop's business. */
export const refusedService = (
  events: readonly { type: string; data?: unknown }[],
  here: string | null,
  today: number,
) => {
  const barred = here ? barredHere(events, here, today) : null;
  return !!barred && !barred.room;
};

/** Everybody the GM may have to know something about here: the player's contacts, wherever
 * they are, and any stranger this place has had, last met first. Told by the key they go by. */
const heldBy = (people: PeopleMemory, here: string, contacts: readonly Known[]): Known[] => {
  const strangers = new Map<string, Known>();
  for (const m of [...people.memories].reverse())
    if (m.at === here && !contacts.some((c) => isAbout(m, c)) && !strangers.has(stableKey(m.who)))
      strangers.set(stableKey(m.who), { key: m.who, was: { who: m.who, at: here } });
  return [...contacts, ...strangers.values()];
};

/** What is true about people because somebody said so, by their key. */
export function remembered(
  people: PeopleMemory,
  here: string,
  contacts: readonly Known[],
): Record<string, string[]> {
  return Object.fromEntries(
    heldBy(people, here, contacts)
      .map((who) => [who.key, factsAbout(people, who, PACKET_BUDGET.rememberedEach)] as const)
      .filter(([, facts]) => facts.length)
      .slice(0, PACKET_BUDGET.remembered),
  );
}

/** What is open between the player and any of them, the ones it is time for first. */
export function between(
  people: PeopleMemory,
  here: string,
  contacts: readonly Known[],
  today: number,
): { id: string; who: string; what: string; when: string; owed?: number }[] {
  const known = heldBy(people, here, contacts);
  const late = (m: Matter) => m.due ?? today + 100;
  return openMatters(people, today)
    .flatMap((m) => {
      const who = known.find((k) => isAbout(m, k));
      return who ? [{ m, who }] : [];
    })
    .sort((a, b) => late(a.m) - late(b.m))
    .slice(0, PACKET_BUDGET.between)
    .map(({ m, who }) => ({
      id: m.id,
      who: who.key,
      what: matterLine(m),
      when: whenDue(m.due, today),
      ...(m.owed && { owed: m.owed }),
    }));
}

/** How the people who live here have come to feel, from -3 to 3. */
export function feelings(people: PeopleMemory, here: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { who, at, by } of people.warmer)
    if (at === here) out[who] = Math.max(-3, Math.min(3, (out[who] ?? 0) + by));
  return out;
}

/** What a spot in or by a place was like the last time there was a fight there, or null.
 * The narration it came out of is the only place it is kept. */
export function spotBefore(events: readonly Row[], here: string, at: GroundAt): FightGround | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    if (e.type !== "life_narration" || (e.data as { at?: unknown } | null)?.at !== here) continue;
    const ground = readGmNotes(e.data)?.fight?.ground;
    if (ground?.at === at) return ground;
  }
  return null;
}

/** The outside of this place as the player has already seen it, for whoever describes it. */
export const outsideBefore = (events: readonly Row[], here: string): string[] =>
  GROUNDS.flatMap((at) => {
    const ground = spotBefore(events, here, at);
    return (ground && groundLine(ground)) || [];
  });

/** What a fight smashed here that nobody has got round to yet: in words for the GM, and by
 * piece for the map of the spot it was smashed in. */
export function wreckedHere(
  events: readonly Row[],
  here: string,
  today: number,
  at: GroundAt = "here",
  room = "",
): { line: string; pieces: string[] } | null {
  const fights = events.flatMap((e) => {
    const marks = e.type === "life_fight_settled" ? readLifeFightMarks(e.data) : null;
    const lately = marks?.at === here && today - marks.day < REPAIR_DAYS;
    return lately && marks.broken.length ? [marks] : [];
  });
  const last = fights.at(-1);
  if (!last) return null;
  const isAt = (spot: GroundAt, name: string) => (f: (typeof fights)[number]) =>
    f.ground === spot && roomKey(f.room ?? "") === roomKey(name);
  const spots: [GroundAt, string, string][] = [
    ...GROUNDS.map((spot): [GroundAt, string, string] => [
      spot,
      "",
      OUT_THERE[spot] && ` ${OUT_THERE[spot]}`,
    ]),
    ...[...new Set(fights.flatMap((f) => f.room ?? []))].map((name): [GroundAt, string, string] => [
      "here",
      name,
      ` in ${name}`,
    ]),
  ];
  const broken = spots.flatMap(([spot, name, where]) => {
    const things = new Set(fights.filter(isAt(spot, name)).flatMap((f) => f.broken));
    return things.size ? [`${listed([...things].slice(0, 6))}${where}`] : [];
  });
  return {
    line: `${broken.join("; ")}, smashed in the player’s fight on day ${last.day} and not replaced yet`,
    pieces: [...new Set(fights.filter(isAt(at, room)).flatMap((f) => f.wrecked))],
  };
}

/** What light fingers have already brought in today. */
export function foundOn(events: readonly Row[], day: number): number {
  return events.reduce((sum, e) => {
    const cash = e.type === "life_action" ? readCashFound(e.data) : null;
    return cash?.day === day ? sum + cash.amount : sum;
  }, 0);
}
