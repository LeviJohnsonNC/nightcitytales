import { placeKeyOf, placeRooms, plannedRooms, roomNames, roomKey } from "@/engine";
import type { PlaceRoom } from "@/engine/placeLayout";

export type SceneArea = { id: string; name: string };

/** The public names of the pilot's three authored venues. The venue profiles
 * also contain private GM material, so the browser must never import them.
 * The server-side test keeps these public view names aligned with those profiles. */
const pilotAreas: Record<string, readonly SceneArea[]> = {
  t10: [
    { id: "bar", name: "Rinkside bar" },
    { id: "rail", name: "Rink rail" },
    { id: "booth", name: "Padded booth" },
  ],
  g6: [
    { id: "bar", name: "Downstairs bar" },
    { id: "floor", name: "Dance floor" },
    { id: "alcove", name: "Velvet alcove" },
  ],
  t9: [
    { id: "bodega", name: "Burning Bright Bodega" },
    { id: "stoop", name: "Front stoop" },
    { id: "courtyard", name: "Palms courtyard" },
  ],
};

/** A confirmed location may be stored as "Club Atlantis, Velvet alcove",
 * "inside the Velvet alcove", or the area name alone. Strip only the exact
 * current venue and a leading locative. "Outside" or "near" is not inside. */
export function sceneAreaWords(where: string, venueName: string): string {
  const locative = (text: string) => text.replace(/^(?:inside|within|in|at|on) /, "");
  const place = roomKey(venueName);
  const text = locative(roomKey(where));
  if (text === place) return "";
  return place && text.startsWith(place + " ") ? locative(text.slice(place.length + 1)) : text;
}

/** Match only a named area at the start of the confirmed whereabouts after
 * normalization. A mention elsewhere in prose is not a confirmed location. */
export function matchSceneArea(
  where: string,
  venueName: string,
  areas: readonly SceneArea[],
): SceneArea | undefined {
  const text = sceneAreaWords(where, venueName);
  const matches = areas.filter(({ name }) => {
    const named = roomKey(name);
    return named && (text === named || text.startsWith(named + " "));
  });
  if (matches.length !== 1) return undefined;
  const { id, name } = matches[0]!;
  return { id, name };
}

/** The public floor plan only supplies IDs for rooms that actually exist.
 * A plan can give several zones the same name (for example a corridor); keep
 * its first stable ID for that one place. */
export function sceneAreasForRooms(location: string, rooms: readonly PlaceRoom[]): SceneArea[] {
  const names = Object.entries(roomNames(placeKeyOf(location) ?? location));
  return rooms.flatMap(({ name }) => {
    const match = names.find(([, room]) => room === name);
    return match ? [{ id: match[0], name }] : [];
  });
}

export function plannedSceneAreas(location: string, casing = false): SceneArea[] {
  const key = placeKeyOf(location) ?? location;
  const rooms = placeRooms(key) ?? (casing ? plannedRooms(key) : null);
  return rooms ? sceneAreasForRooms(key, rooms) : [];
}

/** Recover a missing presentation reference in an older saved narration. Only
 * public, authored and confirmed floor-plan areas at the same venue can select a painting. */
export function savedPilotArea(
  location: string,
  venueName: string,
  where: string,
): SceneArea | undefined {
  return matchSceneArea(
    where,
    venueName,
    pilotAreas[placeKeyOf(location) ?? ""] ?? plannedSceneAreas(location),
  );
}
