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
