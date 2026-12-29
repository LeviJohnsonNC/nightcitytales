/**
 * The fixer interview: who is asking, and what they say in each scene.
 *
 * Character creation is told as a meet. The player picks which of the fixers
 * dealt for them they are here to see (engine `fixerCandidates`), that fixer
 * asks, and then turns up in the campaign as the character's fixer, because the
 * pick rides the cast plan into `generateCast`.
 *
 * Every line is written by hand, in each fixer's own voice, from their bio.
 * Presentation copy only: no rules values, no numbers. A test holds every
 * fixer to a line for every scene and every Role.
 */
import data from "@/data/cast/fixer-interview.json";

export type FixerVoice = {
  /** Where the meet happens. */
  where: string;
  /** The uploaded backdrop of that place, by file name (docs/art-style.md). */
  venue: string;
  /** Their reaction to the Role in front of them. */
  roles: Record<string, string>;
  sitdown: Sitdown;
};

/** `{handle}` and `{role}` stand for what the player answered. */
export type Sitdown = {
  /** Why you would pick them, short enough for a card on a phone. */
  hook: string;
  hello: string;
  who: string;
  /** Once they have been given a name to call you. */
  named: string;
  /** Before they have turned to a Role. */
  role: string;
  way: string;
  look: string;
  /** Looking at the first picture. */
  photo: string;
  from: string;
  people: string;
  want: string;
  numbers: string;
  skills: string;
  night: string;
  /** Looking at the picture from the morning after. */
  morning: string;
  /** Before they read it all back, and once they have: off to their ripperdoc. */
  read: string;
  end: string;
  carry: string;
  /** Looking at the picture for the file. */
  filed: string;
  home: string;
  file: string;
};

const VOICES = (data as unknown as { fixers: Record<string, FixerVoice> }).fixers;

/** Every fixer with a voice. */
export const INTERVIEW_FIXERS: string[] = Object.keys(VOICES);

export function fixerVoice(name: string | null | undefined): FixerVoice | null {
  return name ? (VOICES[name] ?? null) : null;
}

/** The fixer's surname or handle, for tight spaces: "Tally", "Achebe", "Kit". */
export function fixerShortName(name: string): string {
  const quoted = /"([^"]+)"/.exec(name);
  if (quoted) return quoted[1]!;
  const parts = name.trim().split(/\s+/);
  return parts[0] ?? name;
}
