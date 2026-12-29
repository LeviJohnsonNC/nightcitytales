import { useState } from "react";
import {
  BriefcaseBusiness,
  House,
  Phone,
  AudioLines,
  Footprints,
  Mic,
  Radio,
  Wrench,
  HeartPulse,
  CarFront,
  Users,
  MessagesSquare,
  Handshake,
} from "lucide-react";
import type { OpeningDoor } from "@/engine";
import { findNpc, npcArtwork } from "@/features/cast/npcDirectory";
import { uploadedAsset } from "@/features/chargen/art";
import { itemPictures } from "@/features/life/shop/itemArt";

const FALLBACK = {
  take_work: BriefcaseBusiness,
  see_someone: Phone,
  just_living: House,
  role_action: AudioLines,
};
const ROLES: Record<string, typeof AudioLines> = {
  rockerboy: Mic,
  solo: Footprints,
  netrunner: Radio,
  tech: Wrench,
  medtech: HeartPulse,
  exec: Users,
  lawman: MessagesSquare,
  fixer: Handshake,
  nomad: CarFront,
};

/** Use the same sitting as the creator, or the contact's city portrait.
 * Only genuine objects get product pictures. A verb can stand on its own. */
export function DoorArt({
  door,
  role,
}: {
  door: Pick<OpeningDoor, "choice" | "gear" | "good"> & { person?: { name: string } };
  role?: string | null;
}) {
  const npc = door.person && findNpc(door.person.name);
  const src = npc
    ? (uploadedAsset(`pin-${npc.id}-512`) ?? uploadedAsset(`pin-${npc.id}`) ?? npcArtwork(npc).src)
    : door.good
      ? itemPictures("home", door.good)[0]?.url
      : door.gear
        ? itemPictures("gear", door.gear)[0]?.url
        : null;
  const [failed, setFailed] = useState<string | null>(null);
  const Icon = (door.choice === "role_action" && role && ROLES[role]) || FALLBACK[door.choice];
  return (
    <span className="night-icon" aria-hidden>
      {src && src !== failed ? (
        <img alt="" src={src} data-portrait={!!npc || undefined} onError={() => setFailed(src)} />
      ) : (
        <Icon strokeWidth={1.5} />
      )}
    </span>
  );
}
