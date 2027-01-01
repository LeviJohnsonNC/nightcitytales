import { readPersonLook, type PersonLook } from "@/engine/personLook";
import { hashed, STORIES } from "@/engine/stories";

/** These are the game's own character cards, rendered by tools/scenes/job-faces.mjs.
 * Only exact matches get a file. A different wearer or appearance uses the
 * local portrait renderer, even if the person has the same name. */
export const jobFaceKey = (id: string, name: string, look: PersonLook) =>
  JSON.stringify(["person", id, name, look]);

// The art filenames were made from the original object order. The database
// can return the same look with different key ordering. Index the decoded
// form too, keeping every appearance field and both identity checks.
const fixed = new Map<string, string>();
for (const { people } of STORIES) {
  for (const { id, name, look } of people) {
    const original = jobFaceKey(id, name, look);
    fixed.set(original, original);
    const saved = readPersonLook(look);
    if (saved) fixed.set(jobFaceKey(id, name, saved), original);
  }
}

export function jobFace(key: string) {
  const file = fixed.get(key);
  return file ? `/images/people/stories/${hashed(file).toString(36)}.webp` : null;
}
