/** Illustrations of confirmed outdoor settings, the current hour and recent travel. */
import {
  DEFAULT_MODE,
  areaOf,
  getDistrict,
  hourAt,
  modeLabel,
  placeOpenGround,
  resolvePosition,
} from "@/engine";
import { sceneArt as catalogArt } from "@/features/chargen/art";
import type { CampaignEvent } from "@/lib/backend";
import { sceneArt, type SceneArt } from "./sceneArt";
import type { OutdoorSceneGround } from "./sceneArea";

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

const groundLabels: Record<OutdoorSceneGround, string> = {
  alley: "Alley",
  street: "Street",
  rooftop: "Rooftop",
  waterfront: "Waterfront",
  park: "Park",
  market: "Open-air market",
  camp: "Camp",
  containers: "Container settlement",
  lot: "Lot",
};

/** A confirmed outdoor spot can have its own art. A matching regional or
 * reusable outdoor view is available when there is no exact timed painting. */
export function environmentScene(
  location: string,
  minute?: number,
  {
    ground,
    described = false,
    indoors = false,
  }: { ground?: OutdoorSceneGround | undefined; described?: boolean; indoors?: boolean } = {},
): SceneArt {
  const base = sceneArt(location);
  if (minute === undefined) return base;
  const position = resolvePosition(location);
  if (!position) return base;

  const open = position.placeKey ? placeOpenGround(position.placeKey) : undefined;
  if (indoors && open) return base.fallback ?? base;
  const venue = !ground || ground === open?.at ? position.placeKey : undefined;
  const clockHour = hourAt(minute);
  const hour = (venue && open?.hour) || clockHour;
  if (venue) {
    const exact = illustrated(
      base,
      `life.venue.${venue}.${hour}`,
      open?.hour ? "Sheltered view" : hour === "day" ? "Day view" : "Night view",
    );
    if (exact !== base || open?.hour) return exact;
  }

  const districtStreet = !position.placeKey && !position.landmarkKey && !described && !indoors;
  const outdoors = ground ?? open?.at ?? (districtStreet ? "street" : undefined);
  if (!outdoors) return base;
  const label = groundLabels[outdoors];
  const district = getDistrict(position.districtKey);
  if (district && (outdoors === "street" || outdoors === "alley")) {
    const picture = illustrated(
      base,
      `life.outdoor.${district.key}.${outdoors}.${hour}`,
      `${label} illustration · ${district.name}`,
    );
    if (picture !== base) return { ...picture, precision: "district" };
  }
  const picture = illustrated(base, `life.ground.${outdoors}.${hour}`, `${label} illustration`);
  return picture === base ? (base.fallback ?? base) : { ...picture, precision: "none" };
}

/** Art and arrival audio use the same proof of a completed journey. */
export function arrivalMode(location: string, start: CampaignEvent) {
  if (start.type !== "travelled") return undefined;
  const data = start.data as Record<string, unknown> | null;
  if (
    data?.["to"] !== location ||
    typeof data["from"] !== "string" ||
    data["from"] === location ||
    typeof data["minutes"] !== "number" ||
    data["minutes"] <= 0
  )
    return undefined;
  // Map trips without an explicit mode are priced using the atlas default.
  // Owned vehicles have their own labels and need matching art of their own.
  const recordedMode = data["mode"] ?? modeLabel(DEFAULT_MODE);
  if (recordedMode === modeLabel("foot")) return { mode: "foot", from: data["from"] } as const;
  if (recordedMode === modeLabel("cab")) return { mode: "cab", from: data["from"] } as const;
  return undefined;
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
  const trip = arrivalMode(location, start);
  if (!trip) return null;
  const { mode, from } = trip;
  const position = resolvePosition(location);
  const area = position && areaOf(position.districtKey);
  if (!area) return null;

  // Stable over reloads, varied even when the player repeats the same trip.
  const variant =
    1 +
    ((start.seq +
      [...`${from}:${location}`].reduce((sum, character) => sum + character.charCodeAt(0), 0)) %
      3);
  const picture = illustrated(
    base,
    `life.travel.${area.key}.${mode}.${hourAt(minute)}.${variant}`,
    `Travel illustration · ${area.name} · ${modeLabel(mode)}`,
  );
  return picture === base ? null : picture;
}
