/** Presentation-only selectors for the version-one artwork pilot. Asset paths
 * and focal points use the existing art manifest. The ledger and authored
 * venue facts continue to decide what is eligible for illustration. */
import {
  placeKeyOf,
  readJobMoved,
  readPeopleRemember,
  readNarrationPlace,
  type MadeUpRoom,
  type Memory,
} from "@/engine";
import { acquaintanceOf } from "@/features/campaign/people";
import { inventoryRequestOf } from "@/features/campaign/chatInventory";
import { sceneArt as catalogArt } from "@/features/chargen/art";
import type { CampaignEvent, CampaignNpc } from "@/lib/backend";
import type { SceneArt } from "./sceneArt";
import type { ScenePortrait } from "./scenePortrait";

const roomVariants = [
  { light: "lamps", state: "worn" },
  { light: "white", state: "kept" },
  { light: "dark", state: "worn" },
] as const;

/** A specific condition never falls through to a contradictory painting. */
export function pilotRoomArt(room: MadeUpRoom) {
  const variant = roomVariants.find(
    ({ light, state }) =>
      (!room.light || room.light === light) && (!room.state || room.state === state),
  );
  if (!variant) return undefined;
  const art = catalogArt(`life.room.${room.kind}.${variant.light}.${variant.state}`, room.name);
  return art.src ? art : undefined;
}

// Public names and roles only. Authored venue profiles stay on the server.
const venuePeople = [
  { at: "t10", id: "olin", name: "Olin Soto", role: "Bartender" },
  { at: "t10", id: "merle", name: "Merle Cade", role: "Bouncer" },
  { at: "g6", id: "gio", name: "Gio Katz", role: "Bartender" },
  { at: "g6", id: "tavi", name: "Tavi Yoo", role: "Dance tech" },
  { at: "t9", id: "inez", name: "Inez Solano", role: "Bodega cook" },
  { at: "t9", id: "harlan", name: "Harlan Poe", role: "Bike courier" },
] as const;

export function pilotPerson(
  location: string,
  id: string,
  day = 1,
  knownName?: string | null,
): ScenePortrait | null {
  const person = venuePeople.find((p) => p.at === placeKeyOf(location) && p.id === id);
  if (!person) return null;
  const key = `life.person.${person.at}.${person.id}`;
  const primary = catalogArt(`${key}.primary`, person.name);
  const alternate = day % 2 === 0 ? catalogArt(`${key}.alternate`, person.name) : null;
  const art = alternate?.src ? alternate : primary;
  const name = knownName === undefined ? person.name : knownName;
  return art.src
    ? {
        name: name ?? person.role,
        role: name ? person.role : "Here",
        artwork: { src: art.src, srcSet: art.srcSet ?? "" },
      }
    : null;
}

export function pilotContact(contact: CampaignNpc, day = 1): ScenePortrait | null {
  const met = acquaintanceOf(contact);
  if (!met || contact.status === "dead") return null;
  const person = venuePeople.find((p) => p.at === placeKeyOf(met.was.at) && p.id === met.was.who);
  if (!person) return null;
  const first = person.name.split(" ")[0]!;
  const name = contact.name.toLowerCase();
  if (name !== person.name.toLowerCase() && name !== first.toLowerCase()) return null;
  return pilotPerson(person.at, person.id, day, contact.name);
}

/** Respect the amount of the person's name already spoken to the player. */
export function pilotKnownName(
  location: string,
  id: string,
  events: readonly CampaignEvent[],
  contacts: readonly CampaignNpc[],
): string | null {
  const person = venuePeople.find((p) => p.at === placeKeyOf(location) && p.id === id);
  if (!person) return null;
  const first = person.name.split(" ")[0]!;
  const passages = events
    .filter(
      (event) => event.type === "life_narration" && readNarrationPlace(event.data) === location,
    )
    .map((event) => event.summary ?? "");
  for (const contact of contacts) {
    const met = acquaintanceOf(contact);
    if (met?.was.who === id && placeKeyOf(met.was.at) === person.at && pilotContact(contact))
      passages.push(contact.name);
  }
  const spoken = (name: string) =>
    passages.some((passage) => new RegExp(`\\b${name}\\b`, "iu").test(passage));
  return spoken(person.name) ? person.name : spoken(first) ? first : null;
}

const momentTitles = {
  "debt-repaid": "Debt repaid",
  handoff: "Handoff completed",
  repair: "Armor repaired",
  "promise-kept": "Promise kept",
} as const;
type MomentKind = keyof typeof momentTitles;

function receiptKind(
  event: CampaignEvent,
  memories: ReadonlyMap<string, Memory>,
): MomentKind | null {
  const data = event.data as Record<string, unknown> | null;
  if (event.type === "life_action" && typeof data?.["repaid"] === "number" && data["repaid"] > 0)
    return "debt-repaid";
  if (
    event.type === "downtime_repair" &&
    typeof data?.["restoredSp"] === "number" &&
    data["restoredSp"] > 0
  )
    return "repair";
  if (
    event.type === "inventory_changed" &&
    data?.["mode"] === "give" &&
    typeof data["quantity"] === "number" &&
    data["quantity"] > 0
  )
    return "handoff";
  if (event.type === "job_moved" && readJobMoved(event.data)?.ended === "delivered")
    return "handoff";
  if (
    event.type === "people_remember" &&
    readPeopleRemember(event.data)?.changes.some(
      (change) => change.how === "kept" && memories.get(change.id)?.kind === "promise",
    )
  )
    return "promise-kept";
  return null;
}

/** A completed ledger event in the active exchange can briefly show a labeled
 * illustration. It is never selected from GM prose or a pending roll. */
export function pilotOutcome(input: {
  events: readonly CampaignEvent[];
  start: CampaignEvent | undefined;
  narration: CampaignEvent;
  scene: SceneArt;
}): SceneArt | null {
  const { events, start, narration, scene } = input;
  if (
    start?.type !== "player_input" ||
    narration.seq <= start.seq ||
    !readNarrationPlace(narration.data)
  )
    return null;
  const memories = new Map<string, Memory>();
  const counts = new Map<MomentKind, number>();
  const eligible: { kind: MomentKind; variant: number }[] = [];
  for (const event of events) {
    if (event.type === "day_began") counts.clear();
    if (event.type === "people_remember") {
      for (const memory of readPeopleRemember(event.data)?.memories ?? [])
        memories.set(memory.id, memory);
    }
    const kind = receiptKind(event, memories);
    if (!kind) continue;
    const count = counts.get(kind) ?? 0;
    counts.set(kind, count + 1);
    if (event.seq <= start.seq) continue;
    if (event.type === "inventory_changed") {
      const data = event.data as { request_id?: unknown } | null;
      if (data?.request_id !== inventoryRequestOf(start)) continue;
    }
    if (count < 3) eligible.push({ kind, variant: count + 1 });
  }
  if (eligible.length !== 1) return null;
  const { kind, variant } = eligible[0]!;
  const title = momentTitles[kind];
  const art = catalogArt(`life.moment.${kind}.${variant}`, title);
  if (!art.src) return null;
  return {
    ...scene,
    title,
    subtitle: scene.title,
    artwork: { src: art.src, srcSet: art.srcSet ?? "" },
    alt: art.alt,
    focalPoint: art.focalPoint,
    viewCaption: "Moment illustration",
    fallback: scene,
  };
}
