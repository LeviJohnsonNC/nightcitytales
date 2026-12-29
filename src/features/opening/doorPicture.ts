import type { OpeningDoor } from "@/engine";
import { findNpc, npcArtwork } from "@/features/cast/npcDirectory";
import { uploadedAsset } from "@/features/chargen/art";
import { itemPictures } from "@/features/life/shop/itemArt";
import { warmPicture } from "./nightPictures";

/** Use the same sitting as the creator, or the contact's city portrait.
 * Only genuine objects get product pictures. A verb can stand on its own. */
export type IllustratedDoor = Pick<OpeningDoor, "choice" | "gear" | "good"> & {
  person?: { name: string };
};
export function illustration(door: IllustratedDoor) {
  const npc = door.person && findNpc(door.person.name);
  const src = npc
    ? (uploadedAsset(`pin-${npc.id}-512`) ?? uploadedAsset(`pin-${npc.id}`) ?? npcArtwork(npc).src)
    : door.good
      ? itemPictures("home", door.good)[0]?.url
      : door.gear
        ? itemPictures("gear", door.gear)[0]?.url
        : null;
  return { src, portrait: !!npc };
}

export function warmDoors(doors: readonly OpeningDoor[]) {
  for (const door of doors) {
    const { src } = illustration(door);
    if (src) warmPicture(door.choice, src);
  }
}
