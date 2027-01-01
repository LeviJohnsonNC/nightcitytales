/** The face beside a name in Life comes from the same person who would join a fight. */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Look } from "../../skirmish/skirmishCast";
import type { PersonLook } from "@/engine/personLook";
import { jobFace, jobFaceKey } from "./jobFace";

const drawn = new Map<string, Promise<string | null>>();

/** One after another: the parts are big until they are cut down. */
let queue: Promise<unknown> = Promise.resolve();

export async function drawPerson(
  key: string,
  name: string,
  look: PersonLook,
): Promise<string | null> {
  const { personAppearance } = await import("./appearance");
  const subject = personAppearance({ key, name, look });
  if (typeof WebGL2RenderingContext !== "undefined") {
    try {
      const { card } = await import("../../likeness/models/cards");
      return await card(subject);
    } catch {
      // Use the existing painted layers if the local 3D portrait fails.
    }
  }
  const [{ paintFigure }, { bustOf }] = await Promise.all([
    import("./peopleAtlas"),
    import("./faces"),
  ]);
  return bustOf(await paintFigure(subject, ["idle"]));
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
export function useDrawnFace(
  id: string,
  name: string,
  look: PersonLook,
  enabled = true,
): string | null {
  const key = useMemo(() => jobFaceKey(id, name, look), [id, name, look]);
  const file = enabled ? jobFace(key) : null;
  const local = useLocalPortrait(
    enabled && !file ? key : undefined,
    useCallback(() => drawPerson(id, name, look), [id, name, look]),
  );
  return file ?? local;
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
