/** Somebody's face with no fight on: cut from the same drawing they would be on the board,
 * so they are the same person in both. Drawn once each, on the player's own machine. */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Look } from "../../skirmish/skirmishCast";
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

type Photo = { key: string; src: string | null };
function useLocalPortrait(key: string | undefined, make: () => Promise<string | null>) {
  const [photo, setPhoto] = useState<Photo>();
  useEffect(() => {
    if (!key) return;
    let here = true;
    let picture = drawn.get(key);
    if (!picture) {
      picture = queue.then(make).catch(() => null);
      queue = picture;
      // Bound the cache across campaigns and repeated mirror fittings.
      if (drawn.size >= 64) drawn.delete(drawn.keys().next().value!);
      drawn.set(key, picture);
    }
    void picture.then((src) => {
      if (here) setPhoto((last) => (last?.key === key && last.src === src ? last : { key, src }));
    });
    return () => {
      here = false;
    };
  }, [key, make]);
  // A new wearer must never flash the last wearer's face, even for one frame.
  return photo && photo.key === key ? photo.src : null;
}

/** Their picture, or null until one can be drawn. Saved appearance edits
 * and new campaign identities invalidate a previous card for the same id. */
export function useDrawnFace(id: string, name: string, look: PersonLook): string | null {
  const key = useMemo(() => JSON.stringify(["person", id, name, look]), [id, name, look]);
  return useLocalPortrait(
    key,
    useCallback(() => draw(id, name, look), [id, name, look]),
  );
}

/** Already dressed by lifeCast or the mirror. Keep headgear, cyberware
 * and the player's own colouring. No portrait service or saved edits. */
export function useFittedFace(look?: Look): string | null {
  const key = useMemo(() => (look ? JSON.stringify(["fitting", look]) : undefined), [look]);
  const make = useCallback(async () => {
    if (!look || typeof WebGL2RenderingContext === "undefined") return null;
    return (await import("../../likeness/models/cards")).card(look);
  }, [look]);
  return useLocalPortrait(key, make);
}
