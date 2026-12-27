import { stableKey } from "@/engine/mission";

// The character directory uses illustration IDs. The campaign uses
// generateCast's key, including the underscore in the middle of Bräun.
export function matchesCast(
  key: string | null | undefined,
  name: string,
  entry: { name: string; id: string },
) {
  return name === entry.name && (key === entry.id || key === stableKey(entry.name));
}

// Public names and roles only. Authored venue profiles stay on the server.
export const venuePeople = [
  { at: "t10", id: "olin", name: "Olin Soto", role: "Bartender" },
  { at: "t10", id: "merle", name: "Merle Cade", role: "Bouncer" },
  { at: "t10", id: "winnie", name: "Winnie Jet", role: "Muses skater" },
  { at: "t10", id: "zuzu", name: "Zuzu Max", role: "Muses blocker" },
  { at: "g6", id: "gio", name: "Gio Katz", role: "Bartender" },
  { at: "g6", id: "tavi", name: "Tavi Yoo", role: "Dance tech" },
  { at: "g6", id: "lenora", name: "Lenora Winn", role: "Off-duty Exec" },
  { at: "t9", id: "inez", name: "Inez Solano", role: "Bodega cook" },
  { at: "t9", id: "harlan", name: "Harlan Poe", role: "Bike courier" },
  { at: "t9", id: "ayu", name: "Ayu Lin", role: "Palms gardener" },
] as const;

/** Guests and bystanders carry an ID and the amount of the name heard
 * so far. A name on its own cannot choose an authored person's clothes. */
export function regular(key: string, name: string) {
  const person = venuePeople.find((p) => p.id === key);
  if (!person) return null;
  const full = person.name.toLowerCase();
  return full === name.toLowerCase() || full.split(" ")[0] === name.toLowerCase() ? person : null;
}
