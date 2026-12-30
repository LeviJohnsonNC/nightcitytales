/** One card, the same picture and name wherever it turns up. */
import {
  Bandage,
  Bomb,
  Bug,
  ChevronsDown,
  CircleSlash,
  Crosshair,
  Eraser,
  EyeOff,
  Ghost,
  HeartHandshake,
  ListChecks,
  Megaphone,
  MessageCircle,
  PackageOpen,
  PhoneCall,
  Shield,
  Siren,
  Sword,
  Swords,
  Syringe,
  Users,
  Wrench,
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
  heads_up: { icon: Megaphone, hue: 335 },
  one_more_word: { icon: MessageCircle, hue: 275 },
  slip_away: { icon: EyeOff, hue: 165 },
  one_after_another: { icon: Swords, hue: 2 },
  count_them_off: { icon: ListChecks, hue: 48 },
  it_spreads: { icon: Bug, hue: 130 },
  wipe_the_tape: { icon: Eraser, hue: 200 },
  ugly_thing: { icon: Siren, hue: 18 },
  for_parts: { icon: Wrench, hue: 42 },
  from_over_here: { icon: Syringe, hue: 105 },
  stitches: { icon: Bandage, hue: 345 },
  heads_down: { icon: ChevronsDown, hue: 210 },
  in_the_way: { icon: Shield, hue: 30 },
  stand_clear: { icon: CircleSlash, hue: 60 },
  your_turn: { icon: Users, hue: 315 },
  hear_me_out: { icon: HeartHandshake, hue: 285 },
  who_was_that: { icon: Ghost, hue: 180 },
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
