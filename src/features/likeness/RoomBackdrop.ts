import { createContext, useContext, useLayoutEffect } from "react";
import type { HomeStage } from "../home/stage/stage";

/** The mirror, equipment panel and editor all put a second WebGL canvas
 * over the room. Portals keep this context. Standalone editors have none. */
export const RoomBackdrop = createContext<Pick<HomeStage, "blur" | "inMirror"> | null>(null);

/** Cover the room as soon as the dialog opens. The fitting room can still
 * be loading its code and textures, or recovering a lost graphics context. */
export function PauseRoom() {
  const backdrop = useContext(RoomBackdrop);
  useLayoutEffect(() => {
    if (!backdrop) return;
    backdrop.inMirror = true;
    backdrop.blur();
    return () => {
      backdrop.inMirror = false;
    };
  }, [backdrop]);
  return null;
}
