/** Illustrations of confirmed outdoor settings, the current hour and recent travel. */
import {
  DEFAULT_MODE,
  areaOf,
  getDistrict,
  groundIn,
  hourAt,
  modeLabel,
  resolvePosition,
} from "@/engine";
import { sceneArt as catalogArt } from "@/features/chargen/art";
import type { CampaignEvent } from "@/lib/backend";
import { sceneArt, type SceneArt } from "./sceneArt";

function illustrated(base: SceneArt, slot: string, caption: string): SceneArt {
  const art = catalogArt(slot, base.title);
  if (!art.src) return base;
  return {
    ...base,
    artwork: { src: art.src, srcSet: art.srcSet ?? "" },
    alt: art.alt,
    viewCaption: caption,
    focalPoint: art.focalPoint,
    fallback: base,
  };
}

/** Use the venue's own day/night view only when no more specific room is known.
 * A regional street painting is deliberately labeled as an illustration. */
export function environmentScene(location: string, minute?: number, where?: string): SceneArt {
  const base = sceneArt(location);
  if (minute === undefined) return base;
  const position = resolvePosition(location);
  if (!position) return base;
  const hour = hourAt(minute);
  const ground = where
    ? groundIn(
        where.replace(/^(?:the )?(street|sidewalk|pavement)(?=$|[,.]| outside\b)/i, "on the $1"),
      )
    : undefined;
  const districtStreet = !position.placeKey && !position.landmarkKey && !where;
  if (
    ground === "street" ||
    ground === "alley" ||
    districtStreet ||
    (position.streetKey && (!ground || ground === "here"))
  ) {
    const kind = ground === "alley" ? "alley" : "street";
    const district = getDistrict(position.districtKey);
    if (!district) return base;
    const picture = illustrated(
      base,
      `life.outdoor.${district.key}.${kind}.${hour}`,
      `${kind === "alley" ? "Alley" : "Street"} illustration · ${district.name}`,
    );
    return picture === base ? (base.fallback ?? base) : { ...picture, precision: "district" };
  }
  if (position.placeKey)
    return illustrated(
      base,
      `life.venue.${position.placeKey}.${hour}`,
      `${hour === "day" ? "Day" : "Night"} view`,
    );
  return base;
}

/** A confirmed travel receipt is eligible only until the next player action
 * or scene boundary. The arrival region is known, but the route is not. */
export function arrivalScene(
  location: string,
  minute: number | undefined,
  start: CampaignEvent | undefined,
  base: SceneArt,
): SceneArt | null {
  if (minute === undefined || start?.type !== "travelled") return null;
  const data = start.data as Record<string, unknown> | null;
  if (
    data?.["to"] !== location ||
    typeof data["from"] !== "string" ||
    data["from"] === location ||
    typeof data["minutes"] !== "number" ||
    data["minutes"] <= 0
  )
    return null;
  // Map trips without an explicit mode are priced using the atlas default.
  // Owned vehicles have their own labels and need matching art of their own.
  const recordedMode = data["mode"] ?? modeLabel(DEFAULT_MODE);
  const mode =
    recordedMode === modeLabel("foot")
      ? "foot"
      : recordedMode === modeLabel("cab")
        ? "cab"
        : undefined;
  const position = resolvePosition(location);
  const area = position && areaOf(position.districtKey);
  if (!mode || !area) return null;

  // Stable over reloads, varied even when the player repeats the same trip.
  const variant =
    1 +
    ((start.seq +
      [...`${data["from"]}:${location}`].reduce(
        (sum, character) => sum + character.charCodeAt(0),
        0,
      )) %
      3);
  const picture = illustrated(
    base,
    `life.travel.${area.key}.${mode}.${hourAt(minute)}.${variant}`,
    `Travel illustration · ${area.name} · ${modeLabel(mode)}`,
  );
  return picture === base ? null : picture;
}
