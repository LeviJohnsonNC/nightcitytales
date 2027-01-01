/** What people remember, written down and read back (engine/memories.ts decides what it
 * comes to). Each scene that leaves something in somebody's head has a row of its own on
 * the ledger, because a turn reads only the newest rows of it and people remember longer. */
import {
  clampDisposition,
  callsFromWork,
  describePosition,
  factsAbout,
  getPlace,
  isAbout,
  hauntsOfMet,
  isAName,
  isMatterKind,
  isRegularFace,
  KNOWN_MOST,
  lookFromWords,
  matterDay,
  matterLine,
  matterNews,
  paidBack,
  memoryId,
  NOTICED,
  peopleAfter,
  readPersonLook,
  stableKey,
  warmthOf,
  whenDue,
  type Acquaintance,
  type Known,
  type Matter,
  type MatterTurn,
  type PeopleMemory,
  type PeopleSaid,
} from "@/engine";
import {
  LEDGER_EVENTS,
  peopleRememberEventData,
  readLifeFightMarks,
  readOldMemories,
  readPeopleRemember,
} from "@/engine/ledger";
import { flavorSubjectLabel, FLAVOR_SUBJECTS } from "@/features/cast/flavorArt";
import type { Dead } from "./theDead";
import {
  appendCampaignEvent,
  fileStartingEvent,
  saveCampaignNpc,
  setNpcDisposition,
  listSituations,
  setSituationStatus,
  updateCampaignVitals,
  type CampaignEvent,
  type CampaignNpc,
  type Json,
} from "@/lib/backend";

type Row = Pick<CampaignEvent, "id" | "seq" | "type" | "data">;

/** What everybody still alive remembers. A promise to the dead is nobody's now, though
 * what they were like is still known. */
export function peopleRemember(bundle: {
  memories: readonly Row[];
  events: readonly Row[];
  npcs: readonly CampaignNpc[];
  dead: readonly Dead[];
}): PeopleMemory {
  const people = peopleIn([...bundle.memories, ...bundle.events]);
  const buried: Known[] = [
    ...bundle.npcs.filter((n) => n.status === "dead").map(knownAs),
    ...bundle.dead.map(({ id, at }) => ({ key: "", was: { who: id, at } })),
    ...bundle.dead.map(({ name, at }) => ({ key: "", was: { who: name, at } })),
  ];
  const kept = (m: PeopleMemory["memories"][number]) =>
    !isMatterKind(m.kind) || !buried.some((who) => isAbout(m, who));
  return { ...people, memories: people.memories.filter(kept) };
}

/** Everything anybody remembers, folded off the ledger. The same row may be given twice. */
export function peopleIn(rows: readonly Row[]): PeopleMemory {
  const out: PeopleMemory = { memories: [], changes: [], warmer: [] };
  const once = [...new Map(rows.map((r) => [r.id, r])).values()].sort((a, b) => a.seq - b.seq);
  const work = callsFromWork(once);
  if (work.length) out.work = work;
  for (const { type, data } of once) {
    if (type === LEDGER_EVENTS.peopleRemember) {
      const kept = readPeopleRemember(data);
      if (!kept) continue;
      out.memories.push(...kept.memories);
      out.changes.push(...kept.changes);
      out.warmer.push(...kept.warmer);
      continue;
    }
    const fought = type === LEDGER_EVENTS.lifeFightSettled ? readLifeFightMarks(data) : null;
    if (type !== "life_narration" && !fought) continue;
    // Narrations carried what they made true themselves, before it had a row of its own.
    const told = (data ?? {}) as { at?: unknown; day?: unknown };
    const at = fought?.at ?? (typeof told.at === "string" ? told.at : "");
    const day = fought?.day ?? (typeof told.day === "number" ? told.day : 0);
    const { remember, warmer } = fought ?? readOldMemories(data);
    for (const { who, fact } of remember) {
      const made = { who, name: who, at, day, kind: "fact" as const, fact };
      out.memories.push({ id: memoryId(made), ...made });
    }
    out.warmer.push(...warmer.map((w) => ({ ...w, at, day })));
  }
  return out;
}

/** Somebody the player met by chance and kept, or null for the cast and everybody else. */
export function acquaintanceOf(npc: Pick<CampaignNpc, "data">): Acquaintance | null {
  const met = (npc.data as { met?: unknown } | null)?.met;
  if (!met || typeof met !== "object") return null;
  const { is, was, day, look, before } = met as Record<string, unknown>;
  const { who, at } = (was ?? {}) as Record<string, unknown>;
  if (typeof who !== "string" || typeof at !== "string") return null;
  const seen = readPersonLook(look);
  return {
    is: typeof is === "string" ? is : "",
    was: { who, at },
    day: typeof day === "number" ? day : 0,
    ...(seen && { look: seen }),
    ...(before === true && { before: true as const }),
  };
}

/** Met by chance, so whoever the city has on file under that name is somebody else. */
export const isStranger = (npc: Pick<CampaignNpc, "data">): boolean => {
  const met = acquaintanceOf(npc);
  return !!met && !met.before;
};

export const keyOf = (npc: Pick<CampaignNpc, "npc_id" | "name">): string => npc.npc_id ?? npc.name;
/** Somebody by every name the campaign has had for them. */
export const knownAs = (npc: CampaignNpc): Known => ({
  key: keyOf(npc),
  was: acquaintanceOf(npc)?.was,
});

/** Who somebody met by chance is, for the player and the Game Master alike. */
export function introduced({ is, was, day, before }: Acquaintance): string {
  const who = is.trim().replace(/[.\s]+$/, "");
  const said = who ? `${who[0]!.toUpperCase()}${who.slice(1)}. ` : "";
  const where = getPlace(was.at)?.name ?? describePosition(was.at);
  return before ? `${said}Found at ${where}.` : `${said}You met at ${where} on day ${day}.`;
}

/** Where they can be run into. Whoever works where they met is there anyway. */
export function hauntsOfContact(npc: CampaignNpc, seed: string): string[] {
  const met = acquaintanceOf(npc);
  const key = keyOf(npc);
  return met && key.startsWith(MET) && !isRole(met.was.who)
    ? hauntsOfMet(met.was.at, key, seed)
    : [];
}

const MET = "met_";
/** A walk-on is a role at a place until the player learns who they are. */
const isRole = (who: string) => FLAVOR_SUBJECTS.includes(who);
/** Somebody the city already has an id for keeps it. Anybody else gets one off their name:
 * the Game Master never names a key. */
export const acquaintanceKey = ({ who, name }: { who: string; name: string }): string =>
  who === name || isRole(who) ? `${MET}${stableKey(name)}` : who;

/** What is open between the player and one of their contacts, for the player to read. */
export function betweenYou(
  open: readonly Matter[],
  npc: CampaignNpc | undefined,
  today: number,
): string[] {
  if (!npc) return [];
  const who = knownAs(npc);
  return open
    .filter((m) => isAbout(m, who))
    .map((m) => {
      const when = m.due === undefined ? "" : ` (${whenDue(m.due, today)})`;
      return `${matterLine({ ...m, name: npc.name })}${when}`;
    });
}

/** Somebody new to the player's phone: what they are called here, and who they are. */
export type NewContact = { who: string; name: string; is: string };

/** Put somebody in the player's phone. Looked up first: they may already be in it. */
async function addContact(input: {
  campaignId: string;
  npcs: readonly CampaignNpc[];
  people: PeopleMemory;
  contact: NewContact;
  portraitFace?: string | undefined;
  at: string;
  day: number;
}): Promise<CampaignNpc | null> {
  const { campaignId, npcs, people, contact, at, day } = input;
  const key = acquaintanceKey(contact);
  const named = (n: CampaignNpc) => n.name.trim().toLowerCase() === contact.name.toLowerCase();
  if (npcs.some((n) => keyOf(n) === key || named(n))) return null;
  if (npcs.filter((n) => n.status !== "dead" && acquaintanceOf(n)).length >= KNOWN_MOST)
    return null;
  const was = { who: contact.who, at };
  const look = readPersonLook(lookFromWords(`${contact.name}, ${contact.is}`));
  const met: Acquaintance = { is: contact.is, was, day, ...(look && { look }) };
  const row = await saveCampaignNpc(campaignId, key, {
    name: contact.name,
    data: {
      lastSeenDay: day,
      met,
      ...(input.portraitFace && { portraitFace: input.portraitFace }),
    } as unknown as Json,
  });
  await setNpcDisposition(row.id, clampDisposition(warmthOf(people, { key, was })));
  return row;
}

/** Everybody here the player keeps coming back to, who has nobody's number yet. */
function regularFaces(
  people: PeopleMemory,
  npcs: readonly CampaignNpc[],
  at: string,
  /** What a walk-on here has turned out to be called. */
  names: ReadonlyMap<string, string>,
): NewContact[] {
  const known = npcs.map(knownAs);
  const seen = new Map<string, NewContact>();
  for (const m of people.memories) {
    if (m.at !== at || seen.has(stableKey(m.who)) || known.some((k) => isAbout(m, k))) continue;
    const name = isRole(m.who) ? (names.get(m.who) ?? "") : m.name;
    const who = { key: m.who, was: { who: m.who, at } };
    if (!isAName(name) || !isRegularFace(people, who)) continue;
    const role = isRole(m.who) ? flavorSubjectLabel(m.who) : "";
    seen.set(stableKey(m.who), {
      who: m.who,
      name,
      is: role || (factsAbout(people, who, 1)[0] ?? ""),
    });
  }
  return [...seen.values()];
}

const joined = (a: PeopleMemory, b: PeopleMemory): PeopleMemory => ({
  memories: [...a.memories, ...b.memories],
  changes: [...a.changes, ...b.changes],
  warmer: [...a.warmer, ...b.warmer],
});

/** Write a row of it, and take whoever was in touch about something finished off the board. */
async function write(campaignId: string, people: PeopleMemory, summary: string): Promise<void> {
  if (!people.memories.length && !people.changes.length && !people.warmer.length) return;
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: LEDGER_EVENTS.peopleRemember,
    summary,
    data: peopleRememberEventData(people) as unknown as Json,
  });
  const over = new Set(people.changes.filter((c) => c.how !== "raised").map((c) => c.id));
  if (!over.size) return;
  // Read now: they may have got in touch while this turn was being written.
  for (const { situation_key, status, data } of await listSituations(campaignId)) {
    const about = (data as { matter?: unknown } | null)?.matter;
    if (status === "live" && typeof about === "string" && over.has(about))
      await setSituationStatus(campaignId, situation_key, "resolved");
  }
}

/** What a scene left in people's heads, and who it left in the player's phone. */
export async function rememberScene(input: {
  campaignId: string;
  npcs: readonly CampaignNpc[];
  before: PeopleMemory;
  said: PeopleSaid & { numbers: NewContact[] };
  at: string;
  day: number;
  spoke: boolean;
  names: ReadonlyMap<string, string>;
  portraitFaces?: ReadonlyMap<string, string>;
}): Promise<{ repaid: number }> {
  const { campaignId, npcs, before, said, at, day, spoke, names } = input;
  const { deltas, ...after } = peopleAfter({
    before,
    said,
    known: npcs.map(knownAs),
    at,
    day,
    spoke,
  });
  const who = [...new Set(after.memories.map((m) => m.name))].join(", ");
  await write(campaignId, after, who);
  for (const { who, by } of deltas) {
    const npc = npcs.find((n) => keyOf(n) === who);
    if (npc) await setNpcDisposition(npc.id, clampDisposition(npc.disposition + by));
  }
  const people = joined(before, after);
  const fresh = [...said.numbers, ...regularFaces(people, npcs, at, names)];
  const met = new Set<string>();
  for (const contact of fresh) {
    const key = acquaintanceKey(contact);
    if (met.has(key)) continue;
    met.add(key);
    await addContact({
      campaignId,
      npcs,
      people,
      contact,
      at,
      day,
      portraitFace: input.portraitFaces?.get(contact.who),
    });
  }
  return { repaid: await sayPaidBack(campaignId, people, after.changes) };
}

/** Another day settled on, by somebody who said it for the player. */
export const putOffMatter = (
  campaignId: string,
  { id, name }: Pick<Matter, "id" | "name">,
  day: number,
  due: number,
): Promise<void> =>
  write(campaignId, { memories: [], changes: [{ id, how: "moved", day, due }], warmer: [] }, name);

/** What came back of what the player lent. The caller puts it in their pocket. */
async function sayPaidBack(
  campaignId: string,
  people: PeopleMemory,
  changes: PeopleMemory["changes"],
): Promise<number> {
  const loans = paidBack(people.memories, changes);
  for (const { name, lent } of loans)
    await appendCampaignEvent({
      campaign_id: campaignId,
      type: "life_action",
      summary: `${name} paid you back ${lent}eb`,
      data: { repaid: lent } as unknown as Json,
    });
  return loans.reduce((sum, m) => sum + (m.lent ?? 0), 0);
}

/** A day going by for everybody who is waiting on something. Hands back the one person who
 * is in touch about it, as a situation, or null. */
export async function rememberDay(input: {
  campaignId: string;
  npcs: readonly CampaignNpc[];
  people: PeopleMemory;
  eurobucks: number;
  day: number;
  stirring: boolean;
  workCanCall: boolean;
  busy: boolean;
}): Promise<{
  turn: MatterTurn;
  news: ReturnType<typeof matterNews>;
  afterDelivery?: () => Promise<unknown>;
} | null> {
  const { campaignId, npcs, people, eurobucks, day, stirring, busy } = input;
  const alive = npcs.filter((n) => n.status !== "dead");
  const { changes, warmer, turn } = matterDay({
    people,
    known: alive.map((n) => ({ ...knownAs(n), name: n.name, disposition: n.disposition })),
    day,
    stirring,
    workCanCall: input.workCanCall,
    busy,
    rng: Math.random,
  });
  const contact = (w: { who: string; at: string }) => alive.find((n) => isAbout(w, knownAs(n)));
  // A failed situation write must not use up the one chance for a caller
  // to get in touch. Save that marker only after their message exists.
  // write() also takes finished business off the board, so using it for
  // the marker would resolve a message nobody has heard yet.
  const delivered =
    turn?.why === "calls" ? changes.find((c) => c.id === turn.memory.id) : undefined;
  await write(
    campaignId,
    {
      memories: [],
      changes: changes.filter((c) => c !== delivered),
      warmer: warmer.filter((w) => !contact(w)),
    },
    "",
  );
  const repaid = await sayPaidBack(campaignId, people, changes);
  if (repaid) await updateCampaignVitals(campaignId, { eurobucks: eurobucks + repaid });
  const colder = new Map<string, number>();
  for (const w of warmer) {
    const npc = contact(w);
    if (npc) colder.set(npc.id, (colder.get(npc.id) ?? npc.disposition) + w.by);
  }
  for (const [id, disposition] of colder)
    await setNpcDisposition(id, clampDisposition(disposition));
  if (!turn) return null;
  const now = npcs.find((n) => keyOf(n) === turn.who.key);
  const disposition = (now && colder.get(now.id)) ?? turn.who.disposition;
  return {
    turn,
    news: matterNews({ ...turn, who: { ...turn.who, disposition } }, day),
    ...(delivered && {
      afterDelivery: () =>
        appendCampaignEvent({
          campaign_id: campaignId,
          type: LEDGER_EVENTS.peopleRemember,
          summary: "",
          data: peopleRememberEventData({
            memories: [],
            changes: [delivered],
            warmer: [],
          }) as unknown as Json,
        }),
    }),
  };
}

/** A first fixer finding out about a second one, once however many times it is written. */
export async function rememberNoticed(
  campaignId: string,
  fixer: CampaignNpc,
  other: string,
  day: number,
): Promise<void> {
  const fact = NOTICED.fact.replace("{other}", other);
  const made = { who: keyOf(fixer), name: fixer.name, at: "", day, kind: "slight" as const, fact };
  const memories = [{ id: memoryId(made), ...made }];
  await fileStartingEvent(campaignId, "noticed", {
    type: LEDGER_EVENTS.peopleRemember,
    summary: fixer.name,
    data: peopleRememberEventData({ memories, changes: [], warmer: [] }) as unknown as Json,
  });
}
