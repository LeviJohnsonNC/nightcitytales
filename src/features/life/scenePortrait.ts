import { flavorArt, type FlavorArtwork } from "@/features/cast/flavorArt";
import { isPerson, NPC_DIRECTORY, npcArtwork } from "@/features/cast/npcDirectory";
import type { PlaceArtwork } from "@/features/atlas/placeDossiers";
import type { SceneFace } from "./sceneFaceModel";
import { acquaintanceOf, isStranger } from "@/features/campaign/people";
import type { CampaignNpc } from "@/lib/backend";
import { artOfContact, keeperOfContact } from "./alsoHere";
import { keeperImage, keeperSlug } from "./shop/keeperArt";
import { matchesCast } from "./faces/identity";
import { pilotContact } from "./scenePilot";
import { sceneArt as catalogArt } from "@/features/chargen/art";

export type ScenePortrait = {
  name: string;
  role: string;
  artwork: PlaceArtwork;
  /** Only an identity confirmed by the standing cast, never a name-only contact match. */
  castId?: string;
};

/** Existing identities keep their canonical portrait on the first day of
 * each three-day cycle, then use the two reference-matched framings. */
function laterPortrait(key: string, name: string, day: number): PlaceArtwork | null {
  const variant = ((Math.max(1, day) - 1) % 3) + 1;
  if (variant === 1) return null;
  const art = catalogArt(`${key}.${variant}`, name);
  return art.src ? { src: art.src, srcSet: art.srcSet ?? "" } : null;
}

/** Only the already resolved canonical walk-on identity can select an alternate.
 * The face picker, saved portrait id and contact thumbnail remain stable. */
function walkOnPortrait(art: FlavorArtwork, day: number): PlaceArtwork {
  if (day % 2 !== 0) return art;
  const alternate = catalogArt(`life.walkon.${art.id}.2`, art.alt);
  return alternate.src ? { src: alternate.src, srcSet: alternate.srcSet ?? "" } : art;
}

export function portraitOfFace(
  face: SceneFace,
  allowUnnamed = false,
  day = 1,
  local?: { key: string; name: string } | null,
): ScenePortrait | null {
  if (face.kind === "story") return null;
  if (face.kind === "person")
    return {
      // Legacy prose can identify a directory face by name alone.
      ...(local && matchesCast(local.key, local.name, face.npc) && { castId: face.npc.id }),
      name: face.npc.name,
      role: face.npc.role,
      artwork:
        laterPortrait(`life.cast.${face.npc.id}`, face.npc.name, day) ?? npcArtwork(face.npc),
    };
  const art = flavorArt(face.subject, face.gender, face.face);
  return art && (face.name || allowUnnamed)
    ? {
        name: face.name ?? face.label,
        role: face.name ? face.label : "Here",
        artwork: walkOnPortrait(art, day),
      }
    : null;
}

export function portraitOfKeeper(vendorId: string, name: string, day = 1): ScenePortrait | null {
  const small = keeperImage(vendorId);
  if (!small) return null;
  const src = small.replace("-512.webp", ".webp");
  return {
    name,
    role: "Shopkeeper",
    artwork: laterPortrait(`life.keeper.${keeperSlug(vendorId)}`, name, day) ?? {
      src,
      srcSet: `${small} 512w, ${src} 1024w`,
    },
  };
}

export function portraitOfCastName(name: string, day = 1, key?: string): ScenePortrait | null {
  const npc = NPC_DIRECTORY.find((entry) => entry.name === name);
  return npc && isPerson(npc)
    ? {
        ...(matchesCast(key, name, npc) && { castId: npc.id }),
        name: npc.name,
        role: npc.role,
        artwork: laterPortrait(`life.cast.${npc.id}`, npc.name, day) ?? npcArtwork(npc),
      }
    : null;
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
  if (art)
    return { name: contact.name, role: met?.is ?? "Contact", artwork: walkOnPortrait(art, day) };
  const keeper = keeperOfContact(contact);
  if (keeper && met) return portraitOfKeeper(met.was.who, contact.name, day);
  if (isStranger(contact)) return null;
  const npc = NPC_DIRECTORY.find(
    (entry) => entry.id === contact.npc_id || entry.name === contact.name,
  );
  return npc && isPerson(npc)
    ? {
        ...(matchesCast(contact.npc_id, contact.name, npc) && { castId: npc.id }),
        name: npc.name,
        role: npc.role,
        artwork: laterPortrait(`life.cast.${npc.id}`, npc.name, day) ?? npcArtwork(npc),
      }
    : null;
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
