import {
  getPlace,
  placeKeyOf,
  readGmNotes,
  readLifeFightMarks,
  readNarrationPlace,
  type GmNotes,
  type MadeUpRoom,
} from "@/engine";
import type { CampaignEvent } from "@/lib/backend";
import { savedPilotArea, sceneAreaWords, type SceneArea } from "./sceneArea";

export type SceneWhereabouts = { area: SceneArea } | { room: MadeUpRoom } | { outside: string };

/** A view across the alley from inside is still inside. Only use the opening
 * of the saved whereabouts to recognize a departure onto open ground. */
const outdoorStart =
  /^(?:(?:just |right )?outside|(?:out |up |down )?(?:(?:on|in|at|among|along|between) )?(?:alley(?:way)?|street|sidewalk|pavement|road|kerb|curb|roof(?:top)?|park|garden|plaza|market|waterfront|docks?|pier|quay|wharf|jetty|camp|containers|parking lot|car park|junkyard|scrapyard|loading bay|back lot)|(?:out|around|round) back)\b(?! (?:facing|view|door|window)\b)/i;

export function reportedWhereabouts(
  location: string,
  notes: GmNotes | null | undefined,
  atHome: boolean,
): SceneWhereabouts | undefined {
  if (!notes || (notes.view && notes.view.at !== location)) return undefined;
  const venue = getPlace(placeKeyOf(location) ?? location)?.name ?? "";
  const room = notes.room ?? notes.view?.room;
  const saved = notes.view?.area ?? (!room && savedPilotArea(location, venue, notes.where));
  const area = saved && (saved.id !== "home-workbench" || atHome) ? saved : undefined;
  if (area && (!room || area.id === "home-workbench")) return { area };
  if (room) return { room };

  const where = sceneAreaWords(notes.where, venue);
  const fightGround = notes.fight?.ground?.at;
  return outdoorStart.test(where) || (fightGround && fightGround !== "here")
    ? { outside: notes.where }
    : undefined;
}

/** Walk back through the active visit. A turn with no sublocation is common
 * during dialogue. Only another confirmed setting or a departure supersedes it. */
export function lastSceneWhereabouts(
  events: readonly Pick<CampaignEvent, "type" | "data" | "seq">[],
  location: string,
  atHome: boolean,
  before = Infinity,
): SceneWhereabouts | undefined {
  for (let index = events.length - 1; index >= 0; index--) {
    const event = events[index]!;
    if (event.seq >= before) continue;
    if (event.type === "travelled") {
      const trip = event.data as { from?: unknown; to?: unknown } | null;
      if (typeof trip?.from !== "string" || trip.from !== trip.to) return undefined;
      continue;
    }
    if (
      event.type === "moved_house" ||
      event.type === "phase_changed" ||
      (event.type === "life_fight_settled" && !readLifeFightMarks(event.data)?.stayed)
    )
      return undefined;
    if (event.type !== "life_narration") continue;
    const at = readNarrationPlace(event.data);
    if (at && at !== location) return undefined;
    if (at !== location) continue;
    const where = reportedWhereabouts(location, readGmNotes(event.data), atHome);
    if (where) return where;
  }
  return undefined;
}

/** Keep the confirmed room on new narration rows as presentation metadata.
 * This also keeps it available when its original entry rolls out of history. */
export function carrySceneRoom(
  notes: GmNotes,
  location: string,
  atHome: boolean,
  events: readonly Pick<CampaignEvent, "type" | "data" | "seq">[],
): GmNotes {
  if ((notes.view && notes.view.at !== location) || reportedWhereabouts(location, notes, atHome))
    return notes;
  const previous = lastSceneWhereabouts(events, location, atHome);
  if (!previous || "outside" in previous) return notes;
  return { ...notes, view: { at: location, ...notes.view, ...previous } };
}
