/** The picture on each button that belongs to one character. */
import {
  AudioWaveform,
  Banknote,
  Bot,
  Car,
  ChevronsUp,
  Cpu,
  Grab,
  Package,
  Siren,
  Swords,
  Syringe,
  Users,
  Video,
  Wind,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { CharacterId, ChromeId } from "@/engine/skirmish";

export const CHROME_ICON: Record<ChromeId, LucideIcon> = {
  sandevistan: Zap,
  wolvers: Swords,
  boosters: ChevronsUp,
  cyberarm: Grab,
  reflex: Wind,
};
export const ROLE_ICON: Record<CharacterId, LucideIcon> = {
  solo: Users,
  netrunner: Cpu,
  tech: Bot,
  medtech: Syringe,
  rockerboy: AudioWaveform,
  media: Video,
  exec: Banknote,
  lawman: Siren,
  fixer: Package,
  nomad: Car,
};
