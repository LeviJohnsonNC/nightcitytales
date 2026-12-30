/** Presentation-only selectors for the Life artwork catalog. Asset paths
 * and focal points use the existing art manifest. The ledger and authored
 * venue facts continue to decide what is eligible for illustration. */
import {
  placeKeyOf,
  readJobMoved,
  readCashFound,
  readPeopleRemember,
  readNarrationPlace,
  type MadeUpRoom,
  type Memory,
  type Mission,
} from "@/engine";
import { readStoryMoved } from "@/engine/ledger";
import { acquaintanceOf } from "@/features/campaign/people";
import { inventoryRequestOf } from "@/features/campaign/chatInventory";
import { sceneArt as catalogArt } from "@/features/chargen/art";
import type { CampaignEvent, CampaignNpc } from "@/lib/backend";
import { venuePeople } from "./faces/identity";
import type { SceneArt } from "./sceneArt";
import type { ScenePortrait } from "./scenePortrait";

const roomVariants = [
  { light: "lamps", state: "worn" },
  { light: "white", state: "kept" },
  { light: "dark", state: "worn" },
  { light: "lamps", state: "kept" },
  { light: "neon", state: "worn" },
  { light: "white", state: "worn" },
  { light: "dark", state: "ruined" },
  { light: "dark", state: "filthy" },
  { light: "neon", state: "kept" },
  { light: "lamps", state: "filthy" },
  { light: "dark", state: "kept" },
  { light: "white", state: "filthy" },
  { light: "neon", state: "filthy" },
  { light: "lamps", state: "ruined" },
  { light: "neon", state: "ruined" },
  { light: "white", state: "ruined" },
] as const;

/** A specific condition never falls through to a contradictory painting. */
export function pilotRoomArt(room: MadeUpRoom) {
  for (const variant of roomVariants) {
    if (room.light && room.light !== variant.light) continue;
    if (room.state && room.state !== variant.state) continue;
    const art = catalogArt(`life.room.${room.kind}.${variant.light}.${variant.state}`, room.name);
    if (art.src) return art;
  }
  return undefined;
}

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
  "cash-gained": "Cash gained",
  "bills-paid": "Bills paid",
  "target-recovered": "Target recovered",
  "plan-completed": "Plan completed",
  "debt-settled": "Debt settled",
  "promise-broken": "Promise broken",
  "lead-uncovered": "Lead uncovered",
  "obstacle-cleared": "Obstacle cleared",
  "target-lost": "Target lost",
  "job-sold": "Target sold",
  "job-quit": "Job abandoned",
  "complication-settled": "Complication resolved",
} as const;
type MomentKind = keyof typeof momentTitles;

// Only a completed recovery at this mission's site earns the object close-up.
// Unknown and older targets keep the symbolic recovery paintings.
const recoveredObjects: Record<string, string> = {
  "a sealed data shard": "shard",
  "a prototype cyberarm": "cyberarm",
  "a crate of unlogged medical stock": "medical-stock",
  "a braindance master recording": "braindance",
  "an AV flight recorder": "flight-recorder",
};

function receiptKind(
  event: CampaignEvent,
  memories: ReadonlyMap<string, Memory>,
  day: number,
  mission: Mission | undefined,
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
  if (event.type === "job_moved") {
    const move = readJobMoved(event.data);
    if (!move || move.day !== day || (mission && move.missionId !== mission.id)) return null;
    if (move.ended === "delivered") return "handoff";
    if (move.ended === "sold") return "job-sold";
    if (move.ended === "quit") return "job-quit";
    if (move.lost || move.ended === "gone") return "target-lost";
    if (move.taken) return "target-recovered";
    if (move.settled) return "complication-settled";
    if (move.learned?.length) return "lead-uncovered";
    if (move.past?.length) return "obstacle-cleared";
  }
  if (event.type === "story_moved") {
    const move = readStoryMoved(event.data);
    if (!move || move.day !== day || (mission && move.missionId !== mission.id)) return null;
    if (move.ended === "quit") return "job-quit";
    // A finished step can be anything from a conversation to a rescue.
    if (move.hinted?.length) return "lead-uncovered";
  }
  if (event.type === "life_action" && readCashFound(event.data)) return "cash-gained";
  if (event.type === "downtime_bills" && typeof data?.["total"] === "number" && data["total"] > 0)
    return "bills-paid";
  if (event.type === "people_remember") {
    const changes = readPeopleRemember(event.data)?.changes ?? [];
    if (
      changes.some((change) => change.how === "kept" && memories.get(change.id)?.kind === "promise")
    )
      return "promise-kept";
    if (changes.some((change) => change.how === "kept" && memories.get(change.id)?.kind === "plan"))
      return "plan-completed";
    if (
      changes.some(
        (change) => change.how === "broken" && memories.get(change.id)?.kind === "promise",
      )
    )
      return "promise-broken";
    if (
      changes.some((change) => change.how === "kept" && memories.get(change.id)?.kind === "you_owe")
    )
      return "debt-settled";
  }
  return null;
}

/** A completed ledger event in the active exchange can briefly show a labeled
 * illustration. It is never selected from GM prose or a pending roll. */
export function pilotOutcome(input: {
  events: readonly CampaignEvent[];
  start: CampaignEvent | undefined;
  narration: CampaignEvent;
  scene: SceneArt;
  day: number;
  mission?: Mission | undefined;
}): SceneArt | null {
  const { events, start, narration, scene, day, mission } = input;
  if (
    start?.type !== "player_input" ||
    narration.seq <= start.seq ||
    !readNarrationPlace(narration.data)
  )
    return null;
  const memories = new Map<string, Memory>();
  const counts = new Map<MomentKind, number>();
  const eligible: { kind: MomentKind; variant: number; first: boolean }[] = [];
  for (const event of events) {
    if (event.type === "day_began") counts.clear();
    if (event.type === "people_remember") {
      for (const memory of readPeopleRemember(event.data)?.memories ?? [])
        memories.set(memory.id, memory);
    }
    const kind = receiptKind(event, memories, day, mission);
    if (!kind) continue;
    const count = counts.get(kind) ?? 0;
    counts.set(kind, count + 1);
    if (event.seq <= start.seq) continue;
    if (event.type === "inventory_changed") {
      const data = event.data as { request_id?: unknown } | null;
      if (data?.request_id !== inventoryRequestOf(start)) continue;
    }
    if (count < 3) {
      // Keep the first pilot evening familiar, then rotate to the second set
      // of three on alternate days. Never repeat a picture within one evening.
      const hasSecondSet = catalogArt(`life.moment.${kind}.4`, "").src !== null;
      const offset = hasSecondSet && day % 2 === 0 ? 3 : 0;
      eligible.push({ kind, variant: offset + count + 1, first: count === 0 });
    }
  }
  if (eligible.length !== 1) return null;
  const { kind, variant, first } = eligible[0]!;
  const title = momentTitles[kind];
  const target =
    kind === "target-recovered" &&
    first &&
    mission?.retrieval &&
    mission.offer?.placeKey === placeKeyOf(readNarrationPlace(narration.data))
      ? recoveredObjects[mission.retrieval.open.target]
      : undefined;
  const object = target && catalogArt(`life.recovery.${target}`, title);
  const art = object && object.src ? object : catalogArt(`life.moment.${kind}.${variant}`, title);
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
