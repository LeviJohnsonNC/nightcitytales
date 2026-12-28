/** What somebody who comes round looks like, when they are not in a fight. */
import type { Caller } from "@/engine/homeRoom";
import type { PersonLook } from "@/engine";
import { regular, matchesCast } from "@/features/life/faces/identity";
import { keeperImage, keeperFace } from "@/features/life/shop/keeperArt";
import { sceneArt } from "@/features/chargen/art";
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
    // 'who' also determines visiting tastes. Only change the drawing.
    // The Home demo uses the full name for its keys.
    const cast =
      known && of.role !== "met" && (of.key === of.name || matchesCast(of.key, of.name, known))
        ? known
        : null;
    const person = regular(of.key, of.name);
    const picture =
      person && sceneArt(`life.person.${person.at}.${person.id}.primary`, of.name).src;
    const keeper = of.role === "met" && keeperImage(of.key);
    const face =
      picture?.replace(".webp", "-512.webp") ??
      (keeper && keeper === keeperFace(of.name) ? keeper : cast ? npcImage(cast) : null);
    return {
      ...of,
      who: known?.id ?? of.key,
      face,
      dweller: {
        look: personAppearance({ key: cast?.id ?? of.key, name: of.name, look }, taken),
        manner: "runner",
        ...(of.role === "ripperdoc"
          ? { habit: "medtech" as const }
          : of.role === "fixer"
            ? { habit: "fixer" as const }
            : {}),
      },
    };
  });
}
