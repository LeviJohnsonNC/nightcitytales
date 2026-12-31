import { placeKeyOf, placeRooms, plannedRooms, roomNames, roomKey, type GroundAt } from "@/engine";
import type { PlaceRoom } from "@/engine/placeLayout";

export type SceneArea = { id: string; name: string };

const outdoorAreas = new Set(["t9.courtyard", "t9.stoop", "o3.mamas-stall"]);

export const isOutdoorSceneArea = (location: string, area: string): boolean =>
  outdoorAreas.has(`${placeKeyOf(location)}.${area}`);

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

export type OutdoorSceneGround = Exclude<GroundAt, "here">;

const groundNames: readonly [OutdoorSceneGround, RegExp][] = [
  ["alley", /^(?:alley(?:way)?|back lot|loading (?:bay|dock))\b/],
  ["market", /^(?:open air market|street market|market(?: stalls?)?)\b/],
  ["street", /^(?:street|road|sidewalk|pavement|kerb|curb|crosswalk|intersection)\b/],
  ["rooftop", /^(?:roof(?:top)?)\b/],
  ["waterfront", /^(?:waterfront|docks?|pier|quay|wharf|jetty)\b/],
  ["park", /^(?:park|gardens?|plaza|cemetery|graveyard)\b/],
  ["camp", /^(?:camp|tents)\b/],
  ["containers", /^(?:containers|container (?:homes|village|settlement|yard|lane))\b/],
  ["lot", /^(?:parking lot|car park|junkyard|scrapyard|lot)\b/],
];

/** Match the same position for a specific venue and the general ground. */
export function sceneGroundWords(where: string, venueName: string): string {
  return sceneAreaWords(where, venueName).replace(
    /^(?:back |out |up |down )?(?:on |in |at |by |along |between |among )/,
    "",
  );
}

/** Only classify the position at the start of saved whereabouts. Looking at
 * an alley, or being by the door to it, does not put the player there. */
export function confirmedSceneGround(
  where: string,
  venueName: string,
): OutdoorSceneGround | undefined {
  const position = sceneGroundWords(where, venueName);
  const venue = roomKey(venueName);
  if (
    /^(?:(?:just |right )?outside|out front|outside (?:building|venue|front entrance))$/.test(
      position,
    )
  )
    return "street";
  const outside = position.match(/^(?:(?:just |right |back )?outside|out front of) (.+)/)?.[1];
  if (outside) {
    const alias = outside.match(/^(club|church|hotel|market|clinic|stadium|tower)\b/)?.[1];
    const namedVenue = venue && (outside === venue || outside.startsWith(venue + " "));
    if (namedVenue || (alias && venue.split(" ").includes(alias))) return "street";
  }
  if (/^(?:out|around|round) back$/.test(position)) return "alley";
  for (const [kind, pattern] of groundNames) {
    const match = pattern.exec(position);
    if (!match) continue;
    const detail = position.slice(match[0].length).trimStart();
    if (
      !/^(?:facing|side|view|door|window|access|entrance|counter|lights?|below|seen|through|reflected)\b/.test(
        detail,
      )
    )
      return kind;
  }
  return undefined;
}

export function reportsIndoors(where: string, venueName: string): boolean {
  const text = roomKey(where);
  const venue = roomKey(venueName);
  const position = venue && text.startsWith(venue + " ") ? text.slice(venue.length + 1) : text;
  return /^(?:back )?(?:inside|indoors)\b/.test(position);
}

/** Prefer named whereabouts over a declared ID. At a threshold the player
 * can see a door without having entered the room behind it. */
export function matchSceneArea(
  where: string,
  venueName: string,
  areas: readonly SceneArea[],
  declaredId?: string,
): SceneArea | undefined {
  const text = sceneAreaWords(where, venueName);
  if (
    /^(?:(?:just |right |back )?outside|near|leaving|approaching|front of)\b/.test(text) ||
    /^(?:by )?(?:door|doorway|entrance|threshold) (?:to|of)\b/.test(text) ||
    /^(?:by|beside|next to) .+ (?:door|doorway|entrance|threshold)\b/.test(text)
  )
    return undefined;
  const matches = areas.filter(({ name }) => {
    const named = roomKey(name);
    return named && (text === named || text.startsWith(named + " "));
  });
  if (matches.length > 1) return undefined;
  const named = matches[0];
  if (named) {
    const after = text.slice(roomKey(named.name).length).trimStart();
    if (/^(?:door|doorway|entrance|threshold|window|facing|seen|view)\b/.test(after))
      return undefined;
  }
  // A known ID can still identify a spot described by a local landmark.
  const area =
    named ??
    (declaredId && !confirmedSceneGround(where, venueName)
      ? areas.find(({ id }) => id === declaredId.trim())
      : undefined);
  if (!area) return undefined;
  const { id, name } = area;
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
