/**
 * The character, as a game shows them: a portrait, a name, and bars that
 * change colour as they empty. Presentation only — every number arrives from
 * the campaign's vitals, and the bands are a look (`hudModel.ts`), not a rule.
 */
import { ArtSlot } from "@/features/chargen/ArtSlot";
import { PortraitLightbox } from "@/features/chargen/PortraitLightbox";
import { portraitArt, portraitById } from "@/features/chargen/art";
import { usePortraitUrl } from "@/features/chargen/usePortraitUrl";
import { cn } from "@/lib/utils";
import { useChangeFlash } from "./useChange";
import { barTone, fillFraction, woundBadge, type BarTone } from "./hudModel";

const FILL: Record<BarTone, string> = {
  ok: "bg-foreground/35",
  warn: "bg-amber-500",
  danger: "bg-destructive",
};

const TEXT: Record<BarTone, string> = {
  ok: "text-foreground",
  warn: "text-amber-500",
  danger: "text-destructive",
};

/** A bar with its figure: HP, Humanity. Pulses once it is in the red. */
export function VitalBar({
  label,
  current,
  max,
  tone,
}: {
  label: string;
  current: number;
  max: number;
  /** Force a colour; otherwise it follows how full the bar is. */
  tone?: BarTone;
}) {
  const fraction = fillFraction(current, max);
  const t = tone ?? barTone(fraction);
  const flash = useChangeFlash(current);
  return (
    <div
      className={cn(
        "-mx-1 px-1 transition-colors duration-500 motion-reduce:transition-none",
        flash === "down" && "bg-destructive/25",
        flash === "up" && "bg-success/20",
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-text-dim">
          {label}
        </span>
        <span className={cn("num font-mono text-sm font-bold", TEXT[t])}>
          {current}
          <span className="text-text-dim">/{max}</span>
        </span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={current}
        className="mt-1 h-0.5 overflow-hidden bg-hairline/70"
      >
        <div
          className={cn(
            "h-full transition-[width] duration-500 ease-out motion-reduce:transition-none",
            FILL[t],
            t === "danger" && "animate-pulse motion-reduce:animate-none",
          )}
          style={{ width: `${Math.round(fraction * 100)}%` }}
        />
      </div>
    </div>
  );
}

function LuckReadout({ left, max }: { left: number; max: number }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="font-mono text-xs text-muted-foreground">Luck</span>
      <span className="num font-mono text-sm">
        {left}/{max}
      </span>
    </div>
  );
}

export function CharacterCard({
  name,
  handle,
  role,
  portraitPath,
  portraitId,
  hp,
  humanity,
  luck,
  wound,
  injury,
  cash,
}: {
  name: string;
  handle?: string | null;
  role: string;
  portraitPath?: string | null;
  portraitId?: string | null;
  hp: { current: number; max: number };
  humanity: { current: number; max: number };
  luck: { left: number; max: number };
  wound: string | null | undefined;
  /** What a fight left them with until a ripperdoc sees to it. */
  injury?: string | undefined;
  /** The job offer pairs cash with Luck; Humanity is in the expanded status. */
  cash?: string | undefined;
}) {
  const generated = usePortraitUrl(portraitPath ?? null);
  const preset = portraitId ? portraitById(portraitId) : undefined;
  const badge = woundBadge(wound);
  return (
    <section
      className={cn(
        "life-character",
        barTone(fillFraction(hp.current, hp.max)) === "danger" &&
          "shadow-[inset_0_0_28px_-6px_var(--color-destructive)]",
      )}
    >
      <div className="flex gap-3 p-3">
        {/* The size lives out here: with no picture on file the lightbox renders its
            children bare, and a portrait slot that sizes itself fills the card. */}
        <div className="h-16 w-14 shrink-0">
          <PortraitLightbox
            src={generated ?? (preset ? portraitArt(preset).src : null)}
            alt={`${name} portrait`}
            subtitle={handle ? `"${handle}"` : undefined}
            className="h-full w-full"
          >
            <div className="relative h-full w-full overflow-hidden border border-hairline bg-ground">
              {generated ? (
                <img
                  src={generated}
                  alt={`${name} portrait`}
                  className="h-full w-full object-cover object-top"
                />
              ) : preset ? (
                <ArtSlot art={portraitArt(preset)} label={name} />
              ) : (
                <span
                  aria-hidden
                  className="flex h-full items-center justify-center bg-[radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--color-neon-purple)_24%,transparent),transparent_70%)] text-3xl font-bold text-text-dim"
                >
                  {name.trim().charAt(0).toUpperCase()}
                </span>
              )}
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 shadow-[inset_0_0_14px_rgba(0,0,0,0.6)]"
              />
            </div>
          </PortraitLightbox>
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold leading-tight">{name}</h2>
          <p className="truncate text-xs text-muted-foreground">
            {handle ? `"${handle}" · ` : ""}
            <span className="capitalize">{role}</span>
          </p>
          {badge && (
            <span
              className={cn(
                "mt-1.5 inline-block border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em]",
                badge.tone === "danger"
                  ? "border-destructive text-destructive"
                  : "border-amber-500 text-amber-500",
              )}
            >
              {badge.label}
            </span>
          )}
          {injury && (
            <span className="mt-1.5 inline-block border border-destructive px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-destructive [&:nth-of-type(2)]:ml-1.5">
              {injury}
            </span>
          )}
        </div>
      </div>
      <div className="space-y-2.5 border-t border-hairline px-3 py-3">
        <VitalBar label="HP" current={hp.current} max={hp.max} />
        {cash !== undefined ? (
          <dl className="life-reserves">
            <div>
              <dt>Cash</dt>
              <dd>{cash}</dd>
            </div>
            <div>
              <dt>Luck</dt>
              <dd>
                {luck.left}/{luck.max}
              </dd>
            </div>
          </dl>
        ) : (
          <>
            <VitalBar label="Humanity" current={humanity.current} max={humanity.max} />
            {luck.max > 0 && <LuckReadout left={luck.left} max={luck.max} />}
          </>
        )}
      </div>
    </section>
  );
}
