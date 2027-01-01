import {
  Armchair,
  BookOpen,
  Coffee,
  Leaf,
  MessageCircle,
  Moon,
  Music,
  ShowerHead,
  Soup,
  Tv,
} from "lucide-react";
import type { RoutineKind } from "@/engine/homeRoom";

const icons = {
  coffee: Coffee,
  dinner: Soup,
  talk: MessageCircle,
  sit: Armchair,
  watch: Tv,
  dance: Music,
  shower: ShowerHead,
  water: Leaf,
  read: BookOpen,
  doze: Moon,
};

export function RoutineIcon({ kind }: { kind: RoutineKind }) {
  const Icon = icons[kind];
  return <Icon size={18} aria-hidden />;
}
