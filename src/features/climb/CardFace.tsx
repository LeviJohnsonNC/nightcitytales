/** One card, the same picture and name wherever it turns up. */
import {
  Bomb,
  Crosshair,
  EyeOff,
  HeartPulse,
  MessageCircle,
  PackageOpen,
  PhoneCall,
  Sword,
  type LucideIcon,
} from "lucide-react";
import type { CardId, GrowthCard } from "@/engine";
import "./climb.css";

const PICTURE: Record<CardId, { icon: LucideIcon; hue: number }> = {
  within_reach: { icon: PackageOpen, hue: 38 },
  made_calls: { icon: PhoneCall, hue: 190 },
  still_looking: { icon: Crosshair, hue: 355 },
  next: { icon: Sword, hue: 12 },
  easy_throw: { icon: Bomb, hue: 24 },
  heads_up: { icon: HeartPulse, hue: 335 },
  one_more_word: { icon: MessageCircle, hue: 275 },
  look_again: { icon: EyeOff, hue: 165 },
};
const hueOf = (id: CardId) => ({ "--card-hue": PICTURE[id].hue }) as React.CSSProperties;

export function CardMark({ id }: { id: CardId }) {
  const Icon = PICTURE[id].icon;
  return (
    <span className="card-mark" style={hueOf(id)} aria-hidden>
      <Icon />
    </span>
  );
}

export function CardFace({
  card,
  why,
  small = false,
  children,
}: {
  card: GrowthCard;
  why?: string;
  small?: boolean;
  children?: React.ReactNode;
}) {
  const Icon = PICTURE[card.id].icon;
  return (
    <article className="card-face" data-small={small || undefined} style={hueOf(card.id)}>
      <div className="card-art" aria-hidden>
        <Icon />
      </div>
      <div className="card-says">
        {why && <p className="card-why">{why}</p>}
        <h4>{card.name}</h4>
        <p>{card.does}</p>
        {children}
      </div>
    </article>
  );
}
