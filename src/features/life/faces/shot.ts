import { hourAt, placeKeyOf, type GameClock } from "@/engine";
import flavor from "@/data/cast/flavor-art.json";
import { sceneArt as catalogArt } from "@/features/chargen/art";
import type { SceneArt } from "../sceneArt";
import type { ScenePortrait } from "../scenePortrait";

// Bind the take to an exact sitting. Replacing an illustration is safe
// even when the artist reuses the same character slot in the manifest.
const pilot = "/images/life-pilot-v1/";
const wave = "/images/life-wave-two-v1/";
type Sitting = { at: string; area: string | string[]; take: string; daylight?: string };
const sittings: Record<string, Sitting> = {
  [pilot + "gio-katz.webp"]: { at: "g6", area: "bar", take: "gio" },
  [pilot + "gio-katz-alternate.webp"]: { at: "g6", area: "bar", take: "gio-alt" },
  [pilot + "tavi-yoo.webp"]: { at: "g6", area: "floor", take: "tavi" },
  [pilot + "tavi-yoo-alternate.webp"]: { at: "g6", area: "floor", take: "tavi-alt" },
  [wave + "venue-g6-lenora-primary.webp"]: { at: "g6", area: "alcove", take: "lenora" },
  [wave + "venue-g6-lenora-alternate.webp"]: { at: "g6", area: "alcove", take: "lenora-alt" },
  // The yellow stripe runs along the bar too. Both pictures show Merle
  // against it. The booth has a seat and a window onto the rink instead.
  [pilot + "merle-cade.webp"]: { at: "t10", area: ["rail", "bar"], take: "merle" },
  [pilot + "merle-cade-alternate.webp"]: { at: "t10", area: ["rail", "bar"], take: "merle-alt" },
  [pilot + "olin-soto.webp"]: { at: "t10", area: "bar", take: "olin" },
  [pilot + "olin-soto-alternate.webp"]: { at: "t10", area: "bar", take: "olin-alt" },
  [wave + "venue-t10-winnie-primary.webp"]: { at: "t10", area: "rail", take: "winnie" },
  [wave + "venue-t10-winnie-alternate.webp"]: { at: "t10", area: "rail", take: "winnie-alt" },
  [wave + "venue-t10-zuzu-primary.webp"]: { at: "t10", area: "booth", take: "zuzu" },
  [wave + "venue-t10-zuzu-alternate.webp"]: { at: "t10", area: "booth", take: "zuzu-alt" },
  [pilot + "harlan-poe.webp"]: { at: "t9", area: "stoop", take: "harlan", daylight: "harlan-day" },
  [pilot + "harlan-poe-alternate.webp"]: {
    at: "t9",
    area: "stoop",
    take: "harlan-alt",
    daylight: "harlan-alt-day",
  },
  [pilot + "inez-solano.webp"]: { at: "t9", area: "bodega", take: "inez" },
  [pilot + "inez-solano-alternate.webp"]: { at: "t9", area: "bodega", take: "inez-alt" },
  [wave + "venue-t9-ayu-primary.webp"]: {
    at: "t9",
    area: "courtyard",
    take: "ayu",
    daylight: "ayu-day",
  },
  [wave + "venue-t9-ayu-alternate.webp"]: {
    at: "t9",
    area: "courtyard",
    take: "ayu-alt",
    daylight: "ayu-alt-day",
  },
};

// Prop-free closeups can follow a known contact. The ID and painting
// must agree. The legacy name-only contact fallback remains a still.
const closeups: Record<string, { id: string; take: string }> = {
  "/images/cast/ilsa-braun.webp": { id: "ilsa-braun", take: "ilsa" },
  [wave + "cast-ilsa-braun-2.webp"]: { id: "ilsa-braun", take: "ilsa-2" },
  [wave + "cast-ilsa-braun-3.webp"]: { id: "ilsa-braun", take: "ilsa-3" },
  "/images/cast/kit-mwangi.webp": { id: "kit-mwangi", take: "kit" },
  "/images/life-wave-three-v1/cast-kit-mwangi-2.webp": { id: "kit-mwangi", take: "kit-2" },
  "/images/life-wave-three-v1/cast-kit-mwangi-3.webp": { id: "kit-mwangi", take: "kit-3" },
};

// The square for a walk-on's contact thumbnail locates their face in the
// original 1024px painting. Don't reuse this crop for a different sitting.
function walkOnCentre(src: string) {
  const id = /^\/images\/flavor\/([^/]+)\.webp$/.exec(src)?.[1];
  const face = id && flavor.entries.find((row) => row.id === id)?.face;
  return face ? (face.x + face.size / 2) / 1024 : undefined;
}

function framing(src: string, centre: number | undefined) {
  if (centre !== undefined) return centre < 0.4 ? "walk-left" : "walk";
  const sitting = sittings[src];
  if (sitting?.take === "olin" || sitting?.take === "winnie") return "hands-left";
  if (sitting && ["zuzu", "harlan-alt", "ayu"].includes(sitting.take)) return "hands";
  if (closeups[src]?.id === "kit-mwangi" && closeups[src].take !== "kit") return "hands";
  if (src.startsWith("/images/cast/")) return "close";
  // Torrell and Chiang share the counter and all three paintings.
  if (
    src === "/images/keepers/armorer-a13.webp" ||
    /^\/images\/life-wave-three-v1\/keeper-armorer-a13-[23]\.webp$/.test(src)
  )
    return "pair";
  return sitting || closeups[src] ? "wide" : "still";
}

/** Never start with a caption. The same person can be "Bartender", "Gio"
 * or "Gio Katz". Start with the illustration Life already selected. */
export function conversationShot(
  portrait: ScenePortrait,
  location: string | null,
  clock: GameClock,
  scene: SceneArt,
  base: SceneArt,
) {
  const place = placeKeyOf(location);
  const hour = hourAt(clock.minute);
  const light =
    place === "g6"
      ? "club"
      : place === "t10"
        ? "rink"
        : place === "t9" && scene.artwork?.src === catalogArt("life.area.t9.bodega", "").src
          ? "bodega"
          : hour;
  const sitting = sittings[portrait.artwork.src];
  const closeup = closeups[portrait.artwork.src];
  let take =
    closeup && closeup.id === portrait.castId
      ? "/images/faces-of-night-city/" + closeup.take + ".webm"
      : null;
  if (sitting && sitting.at === place && scene.artwork) {
    const src = scene.artwork.src;
    // Accept a venue-wide shot or this area. Never bring a bar to the
    // dance floor, an unpictured room, a different venue or the street.
    const areas = Array.isArray(sitting.area) ? sitting.area : [sitting.area];
    const local = areas.some((area) => {
      const room = `life.area.${place}.${area}`;
      return src === catalogArt(room, "").src || src === catalogArt(room + "." + hour, "").src;
    });
    const venue =
      scene.title === base.title &&
      scene.precision === "place" &&
      ((!scene.viewCaption && src === base.artwork?.src) ||
        src === catalogArt(`life.venue.${place}.${hour}`, "").src);
    if (local || venue) {
      const file = hour === "day" && sitting.daylight ? sitting.daylight : sitting.take;
      take = "/images/faces-of-night-city/" + file + ".webm";
    }
  }
  const centre = walkOnCentre(portrait.artwork.src);
  return { light, hour, take, centre, framing: framing(portrait.artwork.src, centre) };
}
