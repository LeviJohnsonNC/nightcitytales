import { uploadedAsset } from "@/features/chargen/art";

/** The same room, from choosing an address through the first turn at home. */
const DOORS: Record<string, string> = {
  cube_hotel: "cube",
  cargo_container: "container",
  studio_apartment: "studio",
  corporate_conapt: "corporate",
};

export function roomPicture(kind: string): string | null {
  const door = DOORS[kind];
  return door ? (uploadedAsset(`door-${door}`) ?? `/images/homes/${door}.webp`) : null;
}
