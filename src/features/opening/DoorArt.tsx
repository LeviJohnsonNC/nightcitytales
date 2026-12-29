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
import { illustration, type IllustratedDoor } from "./doorPicture";
import { useNightPicture } from "./nightPictures";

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

export function DoorArt({ door, role }: { door: IllustratedDoor; role?: string | null }) {
  const { src, portrait } = illustration(door);
  const { holder, fallback } = useNightPicture<HTMLSpanElement>(door.choice, src);
  const Icon = (door.choice === "role_action" && role && ROLES[role]) || FALLBACK[door.choice];
  return (
    <span ref={holder} className="night-icon" data-portrait={portrait || undefined} aria-hidden>
      {fallback && <Icon strokeWidth={1.5} />}
    </span>
  );
}
