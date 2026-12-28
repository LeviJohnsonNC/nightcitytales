import { createContext } from "react";
import type { HomeStage } from "../home/stage/stage";

/** The mirror, equipment panel and editor all put a second WebGL canvas
 * over the room. Portals keep this context. Standalone editors have none. */
export const RoomBackdrop = createContext<Pick<HomeStage, "blur" | "inMirror"> | null>(null);
