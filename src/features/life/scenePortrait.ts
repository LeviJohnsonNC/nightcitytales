import { flavorArt } from "@/features/cast/flavorArt";
import { npcArtwork } from "@/features/cast/npcDirectory";
import type { PlaceArtwork } from "@/features/atlas/placeDossiers";
import type { SceneFace } from "./sceneFaceModel";
import { keeperImage } from "./shop/keeperArt";

export type ScenePortrait = {
  name: string;
  role: string;
  artwork: PlaceArtwork;
};

export function portraitOfFace(face: SceneFace): ScenePortrait | null {
  if (face.kind === "person")
    return { name: face.npc.name, role: face.npc.role, artwork: npcArtwork(face.npc) };
  const art = flavorArt(face.subject, face.gender, face.face);
  return face.name && art ? { name: face.name, role: face.label, artwork: art } : null;
}

export function portraitOfKeeper(vendorId: string, name: string): ScenePortrait | null {
  const small = keeperImage(vendorId);
  if (!small) return null;
  const src = small.replace("-512.webp", ".webp");
  return { name, role: "Shopkeeper", artwork: { src, srcSet: `${small} 512w, ${src} 1024w` } };
}

/** An explicit attribution in the saved prose can foreground a person already
 * confirmed present. Ambiguous dialogue, mentions, and arrivals stay on the
 * place. This is a conservative presentation choice, never a GM ruling. */
export function speakingPortrait(
  candidates: readonly ScenePortrait[],
  player: string | null,
  reply: string,
): ScenePortrait | null {
  if (!player) return null;
  const speakers = candidates.filter(({ name }) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const named = new RegExp(`(?:^|[\\s“"‘])${escaped}(?:[\\s,.!?]|$)`, "iu");
    const attribution = new RegExp(
      `(?:^|[.!?]\\s+|[”"]\\s*,?\\s*)${escaped}\\s+(?:says|asks|replies|answers|responds|murmurs|whispers|calls out)\\b`,
      "iu",
    );
    return named.test(player) && attribution.test(reply) && /[\u201c"]/.test(reply);
  });
  return speakers.length === 1 ? speakers[0]! : null;
}
