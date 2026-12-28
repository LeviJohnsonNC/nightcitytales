/**
 * The pictures the scenes are played on.
 *
 * Painted ones go by file name in src/assets/creator (docs/character-creation-art.md):
 * `moment-<role>.webp` and its loop `moment-<role>.mp4`, and `way-<role>-<way>`. A slot
 * nobody has painted yet shows something the game already owns, never an empty box.
 */
import { uploadedAsset } from "@/features/chargen/art";
import { fixerVoice } from "@/features/chargen/interview";
import { wayArtName } from "@/features/chargen/SkillWays";
import { findNpc } from "@/features/cast/npcDirectory";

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

export type FixerPictures = { sitting: string | null; take: string | null; venue: string | null };
export function fixerPictures(name: string | null | undefined): FixerPictures {
  const id = name ? findNpc({ name })?.id : undefined;
  const venue = fixerVoice(name)?.venue;
  return {
    sitting: id ? uploadedAsset(`meet-${id}`) : null,
    take: id && TAKES[id] ? `/images/faces-of-night-city/${TAKES[id]}.webm` : null,
    venue: venue ? uploadedAsset(venue) : null,
  };
}
export const THE_ROOM = () => uploadedAsset("scene-meet");

/** The Role paintings were composed for a wide banner; these hold on to the heads. */
const FACES: Record<string, string> = {
  rockerboy: "50% 15%",
  solo: "50% 15%",
  lawman: "50% 15%",
  fixer: "50% 15%",
  nomad: "50% 15%",
};
export function rolePicture(role: string): Picture & { film: string | null } {
  const painted = uploadedAsset(`moment-${role}.webp`);
  return {
    film: film(`moment-${role}.mp4`),
    ...(painted && !film(`moment-${role}.webp`)
      ? { src: painted }
      : {
          src: `/images/roles/${role}.webp`,
          small: `/images/roles/${role}-800.webp`,
          focus: FACES[role] ?? "50% 30%",
        }),
  };
}

/** Somewhere each way would be found working, until each has its own painting. */
const HAUNTS: Record<string, Record<string, string>> = {
  rockerboy: { headliner: "smash-cut", street_poet: "the-chapel-steps", riot: "metalstorm" },
  solo: { gunslinger: "the-weighbridge", bodyguard: "the-ledger", blade: "the-verge" },
  netrunner: { ghost: "zone-station", archivist: "night-city-university", tinkerer: "bitsnbolts" },
  tech: { bench_genius: "the-tool-crib", gearhead: "woodchippers-garage", breaker: "1st-night-city-bank" },
  medtech: { trauma_surgeon: "the-annex", field_medic: "picket-line-clinic", diagnostician: "the-quiet-room" },
  media: { investigator: "worldsat-offices", face: "la-lune-blue", stringer: "old-combat-zone" },
  exec: { dealmaker: "lermitage", operator: "ziggurat-offices", shark: "the-aurelian-suite" },
  lawman: { detective: "hall-of-justice", enforcer: "redline", tracker: "the-underground" },
  fixer: { broker: "ganymede-street-market", street_fixer: "the-paper-lantern", forger: "dragons-tooth-pawn" },
  nomad: { road_warrior: "chrome-cross", scout: "the-long-camp", trader: "the-swap" },
};
export function wayPicture(role: string, way: string): Picture {
  const painted = uploadedAsset(wayArtName(role, way));
  if (painted) return { src: painted };
  const place = HAUNTS[role]?.[way] ?? "the-glen";
  return { src: `/images/places/${place}.webp`, small: `/images/places/${place}-640.webp` };
}

export const outfitStill = (outfit: string, frame: "straight" | "curved"): string =>
  `/images/creator/${outfit.replaceAll("_", "-")}-${frame}.webp`;
