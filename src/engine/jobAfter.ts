/** What survives a job besides the money. These facts are written in the
 * same receipt as the payment and the actual people, never in a second
 * write on opening Life. No log of moves or unrevealed story data. */
import { LEDGER_EVENTS, payloadOf, readJobSettledMeta } from "./ledger";
import type { Memory } from "./memories";
import type { JobClosing } from "./openJob";

type Person = { key: string; name: string };
type WorkContact = Person & {
  fact: string;
  /** Why the contact gave less credit, already priced by closeStory. */
  cost?: string;
  /** Only the day tick may play this line. */
  call?: string;
};
export type JobAfter = {
  word?: "delivery" | "buyer" | "discretion" | "publicity";
  contacts: WorkContact[];
  places: { at: string; sight: string }[];
};

function pickup(ending: NonNullable<JobClosing["retrieval"]>, item: string) {
  switch (ending) {
    case "delivered":
      return { fact: `You delivered ${item} as agreed.` };
    case "sold":
      return {
        fact: `You sold ${item} to another buyer.`,
        call: `Word’s out about ${item}. Who else heard the price?`,
      };
    case "gone":
      return {
        fact: `You put ${item} out of everybody’s reach.`,
        call: `My client wants to know what happened to ${item}. Can you give me a straight answer?`,
      };
    case "late":
      return { fact: `Time ran out on the job for ${item}.` };
    case "quit":
      return { fact: `You walked away from the job for ${item}.` };
  }
}

/** Only contacts made or retained by this ending can speak for it. A
 * broker can remember a delivery even when their standing didn't move. */
export function jobAfter(input: {
  closing: JobClosing;
  item?: string | undefined;
  broker: Person | null;
  people: readonly Person[];
}): JobAfter | undefined {
  const {
    closing: { story, retrieval },
    item,
    broker,
    people,
  } = input;
  const contacts: WorkContact[] = [];
  for (const p of story?.keeps ?? []) {
    if (!people.some((other) => other.key === p.id && other.name === p.name)) continue;
    const fact =
      p.is || (story?.beside === p.id ? `You worked side by side on “${story.title}”.` : "");
    if (!fact || contacts.some((c) => c.key === p.id)) continue;
    contacts.push({
      key: p.id,
      name: p.name,
      fact,
      ...(p.cost && { cost: p.cost }),
      ...(p.call && { call: p.call }),
    });
  }
  if (
    broker &&
    story?.personal?.key === broker.key &&
    input.closing.summary &&
    !contacts.some((p) => p.key === broker.key)
  ) {
    contacts.push({
      ...broker,
      fact: input.closing.summary,
      ...(story.personal.call && { call: story.personal.call }),
    });
  }
  if (broker && retrieval && item) contacts.push({ ...broker, ...pickup(retrieval, item) });
  const places = story?.marks ?? [];
  if (!places.length && !contacts.length) return;
  // A grievance that cost actual trust goes first. The rest of the cast
  // still remember their part, without a queue of calls about one night.
  const caller = contacts.find((c) => c.call && c.cost) ?? contacts.find((c) => c.call);
  for (const other of contacts) if (other !== caller) delete other.call;
  const word =
    retrieval === "delivered" ? "delivery" : retrieval === "sold" ? "buyer" : story?.word;
  return { contacts, places, ...(word && { word }) };
}

const line = (v: unknown, max = 512) => (typeof v === "string" && v.length <= max ? v.trim() : "");
const rows = (v: unknown) =>
  Array.isArray(v) ? v.slice(0, 16).map((data) => payloadOf({ data })) : [];

/** Older receipts have no such field. Join back to the people actually
 * recorded, so malformed or misattributed text can never ring a stranger. */
export function readJobAfter(raw: unknown): (JobAfter & { day: number }) | null {
  const receipt = payloadOf({ data: raw });
  const after = payloadOf({ data: receipt["jobAfter"] });
  const { day, missionId } = readJobSettledMeta(raw);
  if (!missionId || day === null || day < 0 || !Number.isSafeInteger(day) || !receipt["jobAfter"])
    return null;
  const participants = rows(receipt["people"]);
  const contacts: WorkContact[] = [];
  for (const r of rows(after["contacts"])) {
    const key = line(r["key"], 192),
      name = line(r["name"], 128),
      fact = line(r["fact"]);
    if (!key || !name || !fact || contacts.some((c) => c.key === key)) continue;
    const match = participants.find((p) => p["key"] === key);
    if (
      match
        ? match["name"] !== name
        : receipt["brokerKey"] !== key || receipt["brokerName"] !== name
    )
      continue;
    const cost = line(r["cost"]),
      call = line(r["call"]);
    contacts.push({
      key,
      name,
      fact,
      ...(cost && { cost }),
      ...(call && !contacts.some((c) => c.call) && { call }),
    });
  }
  const places: JobAfter["places"] = [];
  for (const r of rows(after["places"])) {
    const at = line(r["at"], 128),
      sight = line(r["sight"]);
    if (at && sight && !places.some((p) => p.at === at)) places.push({ at, sight });
  }
  const word = after["word"];
  return contacts.length || places.length
    ? {
        contacts,
        places,
        day,
        ...((word === "delivery" ||
          word === "buyer" ||
          word === "discretion" ||
          word === "publicity") && { word }),
      }
    : null;
}

type Row = { type: string; seq: number; data: unknown };
export function workAt(events: readonly Row[] | undefined, at: string): string | null {
  let latest = -1;
  let detail: string | null = null;
  for (const row of events ?? []) {
    if (row.type !== LEDGER_EVENTS.jobSettled || row.seq <= latest) continue;
    const mark = readJobAfter(row.data)?.places.find((p) => p.at === at);
    if (mark) {
      latest = row.seq;
      detail = mark.sight;
    }
  }
  return detail;
}

/** Pass receipts in ledger order. Any newer job with this person takes
 * precedence, even if it was quiet. The immutable event id is the key for
 * the ordinary people_remember change when the call comes in. */
export function callsFromWork(receipts: readonly (Row & { id: string })[]): Memory[] {
  const waiting = new Map<string, Memory>();
  for (const row of receipts) {
    if (row.type !== LEDGER_EVENTS.jobSettled) continue;
    const receipt = payloadOf(row);
    waiting.delete(line(receipt["brokerKey"]));
    for (const p of rows(receipt["people"])) waiting.delete(line(p["key"]));
    const work = readJobAfter(row.data);
    const caller = work?.contacts.find((c) => c.call);
    if (!work || !caller?.call) continue;
    waiting.set(caller.key, {
      id: `work_${row.id}`,
      who: caller.key,
      name: caller.name,
      day: work.day,
      kind: "fact",
      fact: caller.cost ?? caller.fact,
      call: caller.call,
      at: "",
    });
  }
  return [...waiting.values()];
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
      byKey.set(key, { name, memory: text });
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
