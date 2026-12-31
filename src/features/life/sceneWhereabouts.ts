import {
  getPlace,
  placeKeyOf,
  placeOpenGround,
  readGmNotes,
  readLifeFightMarks,
  readNarrationPlace,
  roomKey,
  type GmNotes,
  type MadeUpRoom,
} from "@/engine";
import { HOME_PLANS } from "@/engine/homeRoom/goods";
import type { CampaignEvent } from "@/lib/backend";
import {
  confirmedSceneGround,
  isOutdoorSceneArea,
  reportsIndoors,
  savedPilotArea,
  sceneGroundWords,
  type OutdoorSceneGround,
  type SceneArea,
} from "./sceneArea";

export type SceneWhereabouts =
  { area: SceneArea } | { room: MadeUpRoom } | { ground: OutdoorSceneGround } | { indoors: true };

const homeNames = new Set(Object.values(HOME_PLANS).map((plan) => roomKey(plan.name)));

/** Already at the home address. A narrator can name the very same room
 * "Zero's container" or "your flat". The building can also contain other
 * people's homes, shops and outdoor areas, which keep their own art. */
export function ownInterior(where: SceneWhereabouts | undefined, residents: readonly string[]) {
  if (!where || "indoors" in where) return true;
  if ("area" in where) return where.area.id === "home-workbench";
  if ("ground" in where) return false;
  const name = roomKey(where.room.name).replace(/^(?:inside|in|at) /, "");
  const owners = ["your", "my", ...residents.map(roomKey)].filter(Boolean);
  const owner = owners
    .sort((a, b) => b.length - a.length)
    .find((who) => name.startsWith(who + " "));
  const room = owner ? name.slice(owner.length + 1).replace(/^own /, "") : name;
  return (
    homeNames.has(room) ||
    /^(?:shipping container|container|apartment|flat|bedsit|studio|home|condo|conapt|penthouse|cube|house|pad)$/.test(
      room,
    ) ||
    (!!owner &&
      /^(?:place|room|bedroom|living room|kitchen|doorway|front door|apartment door|container door)$/.test(
        room,
      ))
  );
}

export function reportedWhereabouts(
  location: string,
  notes: GmNotes | null | undefined,
  atHome: boolean,
): SceneWhereabouts | undefined {
  if (!notes || (notes.view && notes.view.at !== location)) return undefined;
  const key = placeKeyOf(location) ?? location;
  const venue = getPlace(key)?.name ?? "";
  const room = notes.room ?? notes.view?.room;
  const saved = notes.view?.area ?? (!room && savedPilotArea(location, venue, notes.where));
  const area = saved && (saved.id !== "home-workbench" || atHome) ? saved : undefined;
  if (area && (!room || area.id === "home-workbench")) return { area };
  if (room) return { room };

  const fightGround = notes.fight?.ground?.at;
  if (fightGround && fightGround !== "here") return { ground: fightGround };
  const ground = confirmedSceneGround(notes.where, venue);
  const open = placeOpenGround(key);
  if (open) {
    const position = sceneGroundWords(notes.where, venue);
    // The Boneyard is a camp in a cemetery. The Slammer's dock is for
    // loading, well away from the sea.
    if (
      (key === "i1" && ground === "park" && /^(?:cemetery|graveyard)\b/.test(position)) ||
      (key === "i10" && ground === "waterfront" && /^dock\b/.test(position))
    )
      return { ground: open.at };
    // The shelter, open-roof mall and collapsed greenhouse are themselves
    // the pictured spaces. A distinct office inside still takes precedence.
    if (
      reportsIndoors(notes.where, venue) &&
      ((open.hour && !position) ||
        (key === "x5" && (!position || position === "mall")) ||
        (key === "x6" && (!position || position === "greenhouse")))
    )
      return { ground: open.at };
  }
  if (ground) return { ground };
  return reportsIndoors(notes.where, venue) ? { indoors: true } : undefined;
}

export function currentWhereabouts(
  location: string,
  reported: SceneWhereabouts | undefined,
  previous: SceneWhereabouts | undefined,
): SceneWhereabouts | undefined {
  if (!reported) return previous;
  if (!("indoors" in reported) || !previous) return reported;
  const outdoors =
    "ground" in previous || ("area" in previous && isOutdoorSceneArea(location, previous.area.id));
  return outdoors ? reported : previous;
}

/** Walk back through the active visit. A turn with no sublocation is common
 * during dialogue. Only another confirmed setting or a departure supersedes it. */
export function lastSceneWhereabouts(
  events: readonly Pick<CampaignEvent, "type" | "data" | "seq">[],
  location: string,
  atHome: boolean,
  before = Infinity,
): SceneWhereabouts | undefined {
  let indoors: SceneWhereabouts | undefined;
  for (let index = events.length - 1; index >= 0; index--) {
    const event = events[index]!;
    if (event.seq >= before) continue;
    if (event.type === "travelled") {
      const trip = event.data as { from?: unknown; to?: unknown } | null;
      if (typeof trip?.from !== "string" || trip.from !== trip.to) return indoors;
      continue;
    }
    if (
      event.type === "moved_house" ||
      event.type === "phase_changed" ||
      (event.type === "life_fight_settled" && !readLifeFightMarks(event.data)?.stayed)
    )
      return indoors;
    if (event.type !== "life_narration") continue;
    const at = readNarrationPlace(event.data);
    if (at && at !== location) return indoors;
    if (at !== location) continue;
    const where = reportedWhereabouts(location, readGmNotes(event.data), atHome);
    if (where && "indoors" in where) indoors = where;
    else if (where) return currentWhereabouts(location, indoors, where);
  }
  return indoors;
}

/** Keep the confirmed room on new narration rows as presentation metadata.
 * This also keeps it available when its original entry rolls out of history. */
export function carrySceneRoom(
  notes: GmNotes,
  location: string,
  atHome: boolean,
  events: readonly Pick<CampaignEvent, "type" | "data" | "seq">[],
): GmNotes {
  if (notes.view && notes.view.at !== location) return notes;
  const reported = reportedWhereabouts(location, notes, atHome);
  if (reported && !("indoors" in reported)) return notes;
  const previous = lastSceneWhereabouts(events, location, atHome);
  const room = currentWhereabouts(location, reported, previous);
  if (!room || "ground" in room || "indoors" in room) return notes;
  return { ...notes, view: { at: location, ...notes.view, ...room } };
}
