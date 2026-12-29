import {
  BicepsFlexed,
  Brain,
  Ear,
  Eye,
  Fingerprint,
  Footprints,
  HeartPulse,
  type LucideIcon,
} from "lucide-react";
import { partOf, type BodyPart } from "@/engine";
import { itemArt } from "@/features/chargen/art";
import { ItemThumb } from "@/features/life/shop/ItemThumb";

export const PART_ICONS: Record<BodyPart, LucideIcon> = {
  mind: Brain,
  eyes: Eye,
  ears: Ear,
  skin: Fingerprint,
  arms: BicepsFlexed,
  inside: HeartPulse,
  legs: Footprints,
};

const painted = (itemId: string) => !!itemArt(`cyberware.${itemId}`, itemId).src;

/** What chrome is drawn as: its own picture, or the part it goes in, which several can share. */
export const drawnAs = (itemId: string): string => (painted(itemId) ? itemId : partOf(itemId));

/** A picture of a thing. Chrome nobody has painted yet is drawn as the part of you it goes in. */
export function Thing({
  kind,
  itemId,
  className = "",
}: {
  kind: string;
  itemId: string;
  className?: string;
}) {
  if (kind !== "cyberware" || painted(itemId))
    return <ItemThumb kind={kind} itemId={itemId} className={className} />;
  const Icon = PART_ICONS[partOf(itemId)];
  return (
    <span className={`thing-part ${className}`}>
      <Icon aria-hidden />
    </span>
  );
}
