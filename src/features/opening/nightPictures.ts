import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { OpeningChoice } from "@/engine";

// A fresh <img> can be blank for two frames even when the file is cached.
// Carry the actual images across cuts, including the transition into Life.
// Slots are bounded, public artwork only. Never hold a player's portrait here.
type Slot = "map" | "building" | "room" | OpeningChoice;
const pictures = new Map<Slot, HTMLImageElement>();

export function warmPicture(slot: Slot, src: string) {
  const image = pictures.get(slot);
  if (image?.getAttribute("src") === src && (!image.complete || image.naturalWidth)) return image;
  const next = new Image();
  next.alt = "";
  next.src = src;
  pictures.set(slot, next);
  return next;
}

/** The old scene can still be handing its pictures to Life. Wait for
 * React to finish this commit before releasing them. An effect restart
 * reattaches the same main element and should leave the rain playing. */
export function useNightScene(onLeave?: () => void) {
  const scene = useRef<HTMLElement>(null);
  useEffect(
    () => () => {
      queueMicrotask(() => {
        if (scene.current) return;
        pictures.clear();
        onLeave?.();
      });
    },
    [onLeave],
  );
  return scene;
}

/** There is one room, and one illustration per action. Hand the same node
 * to its next frame before paint. The caller supplies the fallback art. */
export function useNightPicture<T extends HTMLElement>(
  slot: "room" | OpeningChoice,
  src: string | null | undefined,
) {
  const holder = useRef<T>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const fallback = !src || failed === src;
  useLayoutEffect(() => {
    const frame = holder.current;
    if (!frame || !src || fallback) return;
    const image = warmPicture(slot, src);
    const missed = () => setFailed(src);
    image.addEventListener("error", missed);
    frame.append(image);
    return () => {
      image.removeEventListener("error", missed);
      if (image.parentNode === frame) image.remove();
    };
  }, [slot, src, fallback]);
  return { holder, fallback };
}
