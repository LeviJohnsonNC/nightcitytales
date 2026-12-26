/** What somebody who comes round looks like, when they are not in a fight. */
import type { Caller } from "@/engine/homeRoom";
import type { PersonLook } from "@/engine";
import { findNpc, npcImage } from "@/features/cast/npcDirectory";
import { nobodyYet, personAppearance } from "@/features/play/people/appearance";
import type { Friend } from "./stage/guests/guests";

/** All of them dressed together, so that no two strangers turn up as each other. */
export function dressed(
  all: readonly (Omit<Caller, "who"> & { look?: PersonLook | undefined })[],
): Friend[] {
  const taken = nobodyYet();
  return all.map(({ look, ...of }) => {
    const known = findNpc(of.name);
    return {
      ...of,
      who: known?.id ?? of.key,
      face: known ? npcImage(known) : null,
      dweller: {
        look: personAppearance({ key: known?.id ?? of.key, name: of.name, look }, taken),
        manner: "runner",
      },
    };
  });
}
