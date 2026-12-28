/** Somebody's face with no fight on: cut from the same drawing they would be on the board,
 * so they are the same person in both. Drawn once each, on the player's own machine. */
import { useEffect, useState } from "react";
import type { PersonLook } from "@/engine/personLook";

const drawn = new Map<string, Promise<string | null>>();

/** One after another: the parts are big until they are cut down. */
let queue: Promise<unknown> = Promise.resolve();

async function draw(key: string, name: string, look: PersonLook): Promise<string | null> {
  const [{ personAppearance }, { paintFigure }, { bustOf }] = await Promise.all([
    import("./appearance"),
    import("./peopleAtlas"),
    import("./faces"),
  ]);
  const subject = personAppearance({ key, name, look });
  if (typeof WebGL2RenderingContext !== "undefined") {
    try {
      const { card } = await import("../../likeness/models/cards");
      return await card(subject);
    } catch {
      // On a WebGL-free device use the same face as the backup board.
    }
  }
  return bustOf(await paintFigure(subject, null, ["idle"], new Map(), false));
}

/** Their picture, or null until there is one, or for good where one cannot be drawn. */
export function useDrawnFace(id: string, name: string, look: PersonLook): string | null {
  const [face, setFace] = useState<string | null>(null);
  useEffect(() => {
    let here = true;
    let picture = drawn.get(id);
    if (!picture) {
      picture = queue.then(() => draw(id, name, look)).catch(() => null);
      queue = picture;
      drawn.set(id, picture);
    }
    void picture.then((src) => here && setFace(src));
    return () => {
      here = false;
    };
  }, [id, name, look]);
  return face;
}
