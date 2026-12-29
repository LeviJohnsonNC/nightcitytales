import { planFor } from "@/engine/homeRoom";
import { uploadedAsset } from "@/features/chargen/art";

/** The same room, from choosing an address through the first turn at home. */
export function roomPicture(kind: string): string | null {
  const door = planFor(kind);
  return door ? (uploadedAsset(`door-${door}`) ?? `/images/homes/${door}.webp`) : null;
}
