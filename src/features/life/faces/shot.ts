import { hourAt, placeKeyOf, type GameClock } from "@/engine";
import type { SceneArt } from "../sceneArt";
import type { ScenePortrait } from "../scenePortrait";

/** Never start with a caption. The same person can be "Bartender", "Gio"
 * or "Gio Katz". Start with the illustration Life already selected. */
export function conversationShot(
  portrait: ScenePortrait,
  location: string | null,
  clock: GameClock,
  scene: SceneArt,
  venue: string,
) {
  const place = placeKeyOf(location);
  const hour = hourAt(clock.minute);
  const src = portrait.artwork.src;
  const light = place === "g6" ? "club" : place === "t10" ? "rink" : hour;
  const take =
    src === "/images/life-pilot-v1/gio-katz.webp" &&
    place === "g6" &&
    (scene.title === venue ||
      scene.artwork?.src === "/images/life-pilot-v1/atlantis-downstairs-bar.webp")
      ? "/images/faces-of-night-city/gio.webm"
      : null;
  return { light, hour, take };
}
