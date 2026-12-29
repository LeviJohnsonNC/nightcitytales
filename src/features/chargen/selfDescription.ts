export type GenderRead = "female" | "male" | "non-binary" | "unspecified";

/** Gender read from saved pronouns. Never a guess: custom text is unspecified. */
export function genderFromPronouns(pronouns: string): GenderRead {
  const p = pronouns.trim().toLowerCase().replace(/\s+/g, "");
  if (p === "she/her") return "female";
  if (p === "he/him") return "male";
  if (p === "they/them") return "non-binary";
  return "unspecified";
}
