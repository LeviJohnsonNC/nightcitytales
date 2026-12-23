import { useState } from "react";
import { UserRound } from "lucide-react";
import { findNpcNumbered, npcArtwork, npcImage } from "@/features/cast/npcDirectory";
import { keeperFace } from "@/features/life/shop/keeperArt";
import type { ShiftLook } from "./lastCallAppearance";
import { ShiftBadge } from "./ShiftCharacter";
import { dispatchGuards } from "./dispatchAppearance";
import { isStaged } from "./people/appearance";
import { useFace } from "./people/faces";

/** Known identities use their own artwork; unknown combatants keep a neutral silhouette. */
export function CombatPortrait({
  name,
  src,
  hostile = false,
  look,
  of,
}: {
  name: string;
  src?: string | null | undefined;
  hostile?: boolean;
  look?: ShiftLook | undefined;
  /** Whose place on the board this is, so that they have the face they have there. */
  of?: string | undefined;
}) {
  // Numbered guards resolve to the same generic dossier. Use each uniform's
  // insignia for the turn order and targeting while retaining supplied art.
  const npc = dispatchGuards.some((guard) => guard.id === look?.id) ? null : findNpcNumbered(name);
  const source = src === undefined ? (npc ? npcImage(npc) : keeperFace(name)) : src;
  // Only the directory's own portraits have a narrow twin; a caller-supplied
  // src is whatever they handed us and gets no srcSet invented for it.
  const set = src === undefined && npc ? npcArtwork(npc).srcSet : undefined;
  // Somebody a job was written around has a badge of their own, on the board as well.
  const face = useFace(of);
  const drawn = isStaged(look?.id) ? null : face;
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <span className={`combat-portrait ${hostile ? "is-hostile" : ""}`} aria-hidden="true">
      {source && failed !== source ? (
        <img
          src={source}
          {...(set ? { srcSet: set, sizes: "64px" } : {})}
          alt=""
          onError={() => setFailed(source)}
        />
      ) : drawn ? (
        <img src={drawn} alt="" data-face />
      ) : look ? (
        <ShiftBadge look={look} />
      ) : (
        <>
          <UserRound />
          <span>
            {name
              .replace(/^(The|An?) /, "")
              .slice(0, 2)
              .toUpperCase()}
          </span>
        </>
      )}
    </span>
  );
}
