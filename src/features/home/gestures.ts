import { Handshake, Hand, HeartHandshake, Armchair, type LucideIcon } from "lucide-react";
import type { Cue } from "@/engine/homeRoom";
export const gestures: [Cue["kind"], string, LucideIcon][] = [
  ["handshake", "Shake hands", Handshake],
  ["bump", "Fist bump", Hand],
  ["hug", "Offer a hug", HeartHandshake],
  ["close", "Sit closer", Armchair],
  ["comfort", "Arm around them", HeartHandshake],
];
