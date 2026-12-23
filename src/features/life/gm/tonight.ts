/** What the campaign already knows, read off the ledger for the GM. Pure.
 *
 * Nothing the GM makes up is kept in a table of its own. A fact about somebody
 * rides on the narration that made it true, and is folded back out here. */
import {
  getPlace,
  groundLine,
  GROUNDS,
  OUT_THERE,
  listed,
  REPAIR_DAYS,
  roomKey,
  sameRoom,
  type FightGround,
  type GroundAt,
  type MadeUpRoom,
} from "@/engine";
import {
  isEveningAction,
  readCashFound,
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
  "hook_declined",
  "skill_check",
]);

type Row = Pick<CampaignEvent, "id" | "type" | "summary" | "data" | "roll">;
type Lived = Exchange & { day: number | null };

/** How a roll went and what that meant, without the numbers. */
function rolledLine(e: Row, stakes: GmStakes | null): string {
  const name = (e.data as { skill_name?: unknown } | null)?.skill_name;
  const worked = (e.roll as { success?: unknown } | null)?.success === true;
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
    if (e.type !== "life_narration" && !HAPPENED.has(e.type) && e.type !== "check_prompt") continue;
    // An evening kept its own account of itself, in words nobody typed here.
    if (e.type === "life_action" && isEveningAction(e.data)) continue;
    const row = out.at(-1) ?? open("");
    if (e.type === "check_prompt") stakes = readGmStakes(e.data);
    if (e.type === "check_prompt" || !e.summary) continue;
    if (e.type !== "life_narration") {
      (row.then ??= []).push(e.type === "skill_check" ? rolledLine(e, stakes) : e.summary);
      continue;
    }
    const data = e.data as { at?: unknown; day?: unknown } | null;
    if (typeof data?.at === "string" && data.at !== here)
      row.at = getPlace(data.at)?.name ?? data.at;
    if (typeof data?.day === "number") row.day = data.day;
    row.scene = [row.scene, e.summary].filter(Boolean).join("\n\n");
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
): { before: T[]; player: string; sofar: string } {
  const at = events.findIndex((e) => e.id === promptId);
  let from = Math.max(0, at);
  while (from > 0 && events[from]!.type !== "player_input") from--;
  const [turn] = lived(events.slice(from, at + 1), "");
  return {
    before: events.slice(0, from),
    player: turn?.player ?? "",
    sofar: turn?.scene ?? "",
  };
}

/** Where in the place they were last standing, if they have not left since. */
export function whereabouts(events: readonly Row[]): string {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    // Out of a door or in a clinic bed, a fight never leaves them where it found them.
    if (e.type === "travelled" || e.type === "life_fight_settled") return "";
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

/** One of them, as it has come to be. */
export const findRoom = (events: readonly Row[], at: string, name: string): KnownRoom | null =>
  roomsMadeUp(events).find((r) => r.at === at && roomKey(r.name) === roomKey(name)) ?? null;

/** Who has made it plain, out loud, what happens if the player goes on with something
 * here. It holds until they leave, or until it has come to blows. */
export function warnedHere(events: readonly Row[]): { who: string; over: string }[] {
  const out = new Map<string, string>();
  for (const e of events) {
    if (e.type === "travelled" || e.type === "encounter_ended") out.clear();
    if (e.type !== "life_narration") continue;
    const threat = readGmNotes(e.data)?.threat;
    if (threat) out.set(threat.who, threat.over);
  }
  return [...out].map(([who, over]) => ({ who, over })).slice(-4);
}

/** What is true about people because somebody said so, by their key. */
export function remembered(
  events: readonly Row[],
  here: string,
  contacts: readonly string[],
): Record<string, string[]> {
  const facts = new Map<string, string[]>();
  for (const e of events) {
    const fought = e.type === "life_fight_settled" ? readLifeFightMarks(e.data) : null;
    if (e.type !== "life_narration" && !fought) continue;
    const at = fought?.at ?? (e.data as { at?: unknown } | null)?.at;
    for (const { who, fact } of (fought ?? readGmNotes(e.data))?.remember ?? []) {
      // A stranger belongs to where they were met. Somebody in the phone comes along.
      if (at !== here && !contacts.includes(who)) continue;
      const known = facts.get(who) ?? [];
      if (known.includes(fact)) continue;
      // Newest people last, so the ones this trims are the ones longest gone.
      facts.delete(who);
      facts.set(who, [...known, fact].slice(-PACKET_BUDGET.rememberedEach));
    }
  }
  return Object.fromEntries([...facts].slice(-PACKET_BUDGET.remembered));
}

/** How the people who live here have come to feel, from -3 to 3. */
export function feelings(events: readonly Row[], here: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of events) {
    const fought = e.type === "life_fight_settled" ? readLifeFightMarks(e.data) : null;
    if (e.type !== "life_narration" && !fought) continue;
    if ((fought?.at ?? (e.data as { at?: unknown } | null)?.at) !== here) continue;
    for (const { who, by } of (fought ?? readGmNotes(e.data))?.warmer ?? [])
      out[who] = Math.max(-3, Math.min(3, (out[who] ?? 0) + by));
  }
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
