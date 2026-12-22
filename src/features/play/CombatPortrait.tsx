import { useState } from "react";
import { UserRound } from "lucide-react";
import { findNpcNumbered, npcArtwork, npcImage } from "@/features/cast/npcDirectory";
import { keeperFace } from "@/features/life/shop/keeperArt";
import type { ShiftLook } from "./lastCallAppearance";
import { ShiftBadge } from "./ShiftCharacter";
import { dispatchGuards } from "./dispatchAppearance";

/** Known identities use their own artwork; unknown combatants keep a neutral silhouette. */
export function CombatPortrait({
  name,
  src,
  hostile = false,
  look,
}: {
  name: string;
  src?: string | null | undefined;
  hostile?: boolean;
  look?: ShiftLook | undefined;
}) {
  // Numbered guards resolve to the same generic dossier. Use each uniform's
  // insignia for the turn order and targeting while retaining supplied art.
  const npc = dispatchGuards.some((guard) => guard.id === look?.id) ? null : findNpcNumbered(name);
  const source = src === undefined ? (npc ? npcImage(npc) : keeperFace(name)) : src;
  // Only the directory's own portraits have a narrow twin; a caller-supplied
  // src is whatever they handed us and gets no srcSet invented for it.
  const set = src === undefined && npc ? npcArtwork(npc).srcSet : undefined;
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
