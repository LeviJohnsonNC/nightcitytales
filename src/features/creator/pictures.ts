/**
 * The pictures the scenes are played on.
 *
 * Painted ones go by file name in src/assets/creator (docs/character-creation-art.md):
 * `moment-<role>.webp` and its loop `moment-<role>.mp4`, and `way-<role>-<way>`. A slot
 * nobody has painted yet shows something the game already owns, never an empty box.
 */
import { placeDossier } from "@/features/atlas/placeDossiers";
import { uploadedAsset } from "@/features/chargen/art";
import { fixerVoice } from "@/features/chargen/interview";
import type { BadNight, Origin, Payer, Supplier, Want } from "@/engine";
import { findNpc, npcArtwork } from "@/features/cast/npcDirectory";
import { itemPictures } from "@/features/life/shop/itemArt";
import { keeperImage, keeperSlug } from "@/features/life/shop/keeperArt";
import { WAYS } from "./ways";

export type Picture = {
  src: string;
  /** The narrow file, for a phone. */
  small?: string;
  /** Where the crop holds on, as CSS object-position. */
  focus?: string;
};

/** A file that has to be the kind it says: the lookup is by name and would settle for the still. */
const film = (name: string): string | null => {
  const url = uploadedAsset(name);
  return url && /\.(mp4|webm)(\?|$)/.test(url) ? url : null;
};

const TAKES: Record<string, string> = {
  "dinh-bao-tran": "dinh",
  "ilsa-braun": "ilsa",
  "kit-mwangi": "kit",
  "marcus-tally-oyelaran": "tally",
  "rosalind-achebe": "rosalind",
  "yuri-pastrana": "yuri",
};

export type FixerPictures = {
  sitting: string | null;
  /** Them, moving, round and round (tools/creator/fixers.mjs), and the same of just the face. */
  take: string | null;
  face: string | null;
  venue: string | null;
};
export function fixerPictures(name: string | null | undefined): FixerPictures {
  const id = name ? findNpc(name)?.id : undefined;
  const venue = fixerVoice(name)?.venue;
  return {
    sitting: id ? uploadedAsset(`meet-${id}`) : null,
    take: id && TAKES[id] ? `/images/creator/fixer-${TAKES[id]}.webm` : null,
    face: id && TAKES[id] ? `/images/creator/fixer-${TAKES[id]}-face.webm` : null,
    venue: venue ? uploadedAsset(venue) : null,
  };
}
export const THE_ROOM = () => uploadedAsset("scene-meet");

/** The Role paintings are wide, with whoever it is on the right. */
const THEM = "94% 30%";
export function rolePicture(role: string): Picture & { film: string | null } {
  const painted = uploadedAsset(`moment-${role}.webp`);
  return {
    film: film(`moment-${role}.mp4`),
    ...(painted && !film(`moment-${role}.webp`)
      ? { src: painted }
      : {
          src: `/images/roles/${role}.webp`,
          small: `/images/roles/${role}-800.webp`,
          focus: THEM,
        }),
  };
}

/** Each way at work. Until it has a painting, somewhere it would be found. */
export function wayPicture(role: string, way: string): Picture {
  const painted = uploadedAsset(`way-${role}-${way.replaceAll("_", "-")}`);
  if (painted) return { src: painted };
  const place = WAYS[role]?.[way]?.at ?? "the-glen";
  return placePicture(place);
}

export const outfitStill = (outfit: string, frame: "straight" | "curved"): string =>
  `/images/creator/${outfit.replaceAll("_", "-")}-${frame}.webp`;

/** A painting made for the creator, or somewhere in the city it would have been taken. */
function placed(slot: string, place: string): Picture {
  const painted = uploadedAsset(slot);
  return painted ? { src: painted } : placePicture(place);
}
export const originPicture = ({ id, place }: Origin): Picture =>
  placed(`origin-${id.replaceAll("_", "-")}`, place);
export const wantPicture = ({ id, place }: Want): Picture => placed(`want-${id}`, place);
export const nightPicture = (night: BadNight, beat: number): Picture =>
  placed(`night-${night.id}-${beat + 1}`, night.places[beat]!);

/** The two ways to come by their numbers. */
export const numbersPicture = (by: "points" | "dice"): Picture => ({
  src: uploadedAsset(`numbers-${by}`) ?? uploadedAsset(NUMBERS[by])!,
});
const NUMBERS = { points: "chapter-work", dice: "chapter-self" };

/** The room with the chair in it, and what is on over it. */
export const clinicPicture = (): Picture & { film: string | null } => ({
  src: uploadedAsset("chair-clinic") ?? uploadedAsset("scene-chrome")!,
  film: film("chair-clinic.mp4"),
});
/** What is behind each kind of door. */
const DOORS: Record<string, string> = {
  cube_hotel: "cube",
  cargo_container: "container",
  studio_apartment: "studio",
  corporate_conapt: "corporate",
};
export const doorPicture = (kind: string): Picture => ({
  src: uploadedAsset(`door-${DOORS[kind]}`) ?? `/images/homes/${DOORS[kind]}.webp`,
});
/** Somewhere by its key in the atlas. Until it has a painting, the kind of place it is. */
export function addressPicture({ placeKey, kind }: { placeKey: string; kind: string }): Picture {
  const slug = placeDossier(placeKey)?.image;
  return slug ? placePicture(slug) : doorPicture(kind);
}
export const placePicture = (place: string): Picture => ({
  src: `/images/places/${place}.webp`,
  small: `/images/places/${place}-640.webp`,
});

/** A separate sitting for the creator. A new contact can still use their picture from the city. */
export type PinPortrait = { src: string; srcSet?: string };
function pinPortrait(id: string, fullWidth = 1024): PinPortrait | null {
  const src = uploadedAsset(`pin-${id}`);
  if (!src) return null;
  const small = uploadedAsset(`pin-${id}-512`);
  return small ? { src, srcSet: `${small} 512w, ${src} ${fullWidth}w` } : { src };
}

export function personFace(name: string): PinPortrait {
  const npc = findNpc(name)!;
  return pinPortrait(npc.id) ?? npcArtwork(npc);
}
export function payerFace(payer: Payer): PinPortrait {
  if (!payer.face) return personFace(payer.name);
  return pinPortrait(payer.id) ?? { src: `/images/flavor/${payer.face}-face.webp` };
}
export function supplierFace({ id, shop }: Supplier): PinPortrait {
  if (shop) {
    // A square has to cover the entire height of its strip in the read-back.
    const portrait = pinPortrait(keeperSlug(id), 1254);
    if (portrait) return portrait;
  }
  return { src: (shop && keeperImage(id)) || itemPictures("gear", id, false)[0]!.url };
}
