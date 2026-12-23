import { flavorArt } from "@/features/cast/flavorArt";
import { isPerson, NPC_DIRECTORY, npcArtwork } from "@/features/cast/npcDirectory";
import type { PlaceArtwork } from "@/features/atlas/placeDossiers";
import type { SceneFace } from "./sceneFaceModel";
import { acquaintanceOf } from "@/features/campaign/people";
import type { CampaignNpc } from "@/lib/backend";
import { artOfContact, keeperOfContact } from "./alsoHere";
import { keeperImage } from "./shop/keeperArt";
import { pilotContact } from "./scenePilot";

export type ScenePortrait = {
  name: string;
  role: string;
  artwork: PlaceArtwork;
};

export function portraitOfFace(face: SceneFace, allowUnnamed = false): ScenePortrait | null {
  if (face.kind === "person")
    return { name: face.npc.name, role: face.npc.role, artwork: npcArtwork(face.npc) };
  const art = flavorArt(face.subject, face.gender, face.face);
  return art && (face.name || allowUnnamed)
    ? { name: face.name ?? face.label, role: face.name ? face.label : "Here", artwork: art }
    : null;
}

export function portraitOfKeeper(vendorId: string, name: string): ScenePortrait | null {
  const small = keeperImage(vendorId);
  if (!small) return null;
  const src = small.replace("-512.webp", ".webp");
  return { name, role: "Shopkeeper", artwork: { src, srcSet: `${small} 512w, ${src} 1024w` } };
}

export function portraitOfCastName(name: string): ScenePortrait | null {
  const npc = NPC_DIRECTORY.find((entry) => entry.name === name);
  return npc && isPerson(npc) ? { name: npc.name, role: npc.role, artwork: npcArtwork(npc) } : null;
}

export function portraitOfContact(
  campaignId: string,
  contact: CampaignNpc,
  day = 1,
): ScenePortrait | null {
  if (contact.status === "dead") return null;
  const illustrated = pilotContact(contact, day);
  if (illustrated) return illustrated;
  const met = acquaintanceOf(contact);
  const art = artOfContact(campaignId, contact);
  if (art) return { name: contact.name, role: met?.is ?? "Contact", artwork: art };
  const keeper = keeperOfContact(contact);
  if (keeper && met) return portraitOfKeeper(met.was.who, contact.name);
  if (met) return null;
  const npc = NPC_DIRECTORY.find(
    (entry) => entry.id === contact.npc_id || entry.name === contact.name,
  );
  return npc && isPerson(npc) ? { name: npc.name, role: npc.role, artwork: npcArtwork(npc) } : null;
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
