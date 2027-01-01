import type { PersonLook } from "@/engine/personLook";
import { hashed, STORIES } from "@/engine/stories";

/** These are the game's own character cards, rendered by tools/scenes/job-faces.mjs.
 * Only exact matches get a file. A different wearer or appearance uses the
 * local portrait renderer, even if the person has the same name. */
export const jobFaceKey = (id: string, name: string, look: PersonLook) =>
  JSON.stringify(["person", id, name, look]);

const fixed = new Set(
  STORIES.flatMap((s) => s.people.map((p) => jobFaceKey(p.id, p.name, p.look))),
);

export function jobFace(key: string) {
  return fixed.has(key) ? `/images/people/stories/${hashed(key).toString(36)}.webp` : null;
}
