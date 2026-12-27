import { hourAt, placeKeyOf, type GameClock } from "@/engine";
import flavor from "@/data/cast/flavor-art.json";
import { sceneArt as catalogArt } from "@/features/chargen/art";
import type { SceneArt } from "../sceneArt";
import type { ScenePortrait } from "../scenePortrait";

// Bind the take to an exact sitting. Replacing an illustration is safe
// even when the artist reuses the same character slot in the manifest.
const pilot = "/images/life-pilot-v1/";
const wave = "/images/life-wave-two-v1/";
type Sitting = { at: string; area: string; take: string; daylight?: string };
const sittings: Record<string, Sitting> = {
  [pilot + "gio-katz.webp"]: { at: "g6", area: "bar", take: "gio" },
  [pilot + "gio-katz-alternate.webp"]: { at: "g6", area: "bar", take: "gio-alt" },
  [pilot + "tavi-yoo.webp"]: { at: "g6", area: "floor", take: "tavi" },
  [pilot + "tavi-yoo-alternate.webp"]: { at: "g6", area: "floor", take: "tavi-alt" },
  [wave + "venue-g6-lenora-primary.webp"]: { at: "g6", area: "alcove", take: "lenora" },
  [wave + "venue-g6-lenora-alternate.webp"]: { at: "g6", area: "alcove", take: "lenora-alt" },
  [pilot + "merle-cade.webp"]: { at: "t10", area: "rail", take: "merle" },
  [pilot + "harlan-poe.webp"]: { at: "t9", area: "stoop", take: "harlan", daylight: "harlan-day" },
};

// Prop-free closeups can follow a known contact. The ID and painting
// must agree. The legacy name-only contact fallback remains a still.
const closeups: Record<string, { id: string; take: string }> = {
  "/images/cast/ilsa-braun.webp": { id: "ilsa-braun", take: "ilsa" },
};

// The painted circle for the contact thumbnail tells us when the usual
// centred crop would put a walk-on's eyes under the phone caption.
function framing(src: string) {
  if (src.startsWith("/images/cast/")) return "close";
  const id = /^\/images\/flavor\/([^/]+)\.webp$/.exec(src)?.[1];
  const face = id && flavor.entries.find((row) => row.id === id)?.face;
  if (face && face.x + face.size / 2 < 410) return "left";
  return "wide";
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
    const room = `life.area.${place}.${sitting.area}`;
    const local = src === catalogArt(room, "").src || src === catalogArt(room + "." + hour, "").src;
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
  return { light, hour, take, framing: framing(portrait.artwork.src) };
}
