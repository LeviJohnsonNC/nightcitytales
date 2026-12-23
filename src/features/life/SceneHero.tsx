import { Expand } from "lucide-react";
import { useId, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatLifeClock, placeKeyOf, type GameClock } from "@/engine";
import { sceneArt } from "./sceneArt";
import type { ScenePortrait } from "./scenePortrait";
import "./life.css";

const focalPoints: Record<string, string> = { o3: "50% 49%", p4: "67% 38%" };

export function SceneHero({
  locationKey,
  clock,
  heading: Heading = "h1",
  illustrated = false,
  portrait,
}: {
  locationKey: string | null;
  clock: GameClock;
  heading?: "h1" | "h2";
  illustrated?: boolean;
  portrait?: ScenePortrait | null;
}) {
  const titleId = useId();
  const scene = sceneArt(locationKey);
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const focus = portrait && !failed.has(portrait.artwork.src) ? portrait : null;
  const picture = focus?.artwork ?? scene.artwork;
  const art = picture && !failed.has(picture.src) ? picture : undefined;
  const alt = focus?.name ?? scene.alt;
  const title = focus?.name ?? scene.title;
  return (
    <section
      aria-labelledby={titleId}
      className="life-hero"
      data-picture={!!art}
      data-portrait={!!focus}
    >
      {art && (
        <img
          key={art.src}
          src={art.src}
          srcSet={art.srcSet}
          sizes={
            illustrated ? "(min-width: 1024px) 58vw, 100vw" : "(min-width: 1024px) 69vw, 100vw"
          }
          fetchPriority="high"
          alt={alt}
          onError={() => setFailed((previous) => new Set([...previous, art.src]))}
          style={focus ? undefined : { objectPosition: focalPoints[placeKeyOf(locationKey) ?? ""] }}
        />
      )}
      <div className="life-location">
        {illustrated && (
          <p className="life-hero-kicker">{focus ? scene.title : scene.subtitle || "Night City"}</p>
        )}
        <Heading id={titleId}>{title}</Heading>
        <p>
          {focus ? (
            <>
              {focus.role}
              <span className="life-portrait-clock"> · {formatLifeClock(clock)}</span>
            </>
          ) : (
            [scene.subtitle, formatLifeClock(clock)].filter(Boolean).join(" · ")
          )}
        </p>
      </div>
      {art && (
        <Dialog>
          <DialogTrigger asChild>
            <button type="button" className="life-expand" aria-label={"Expand image of " + title}>
              <Expand size={18} />
            </button>
          </DialogTrigger>
          <DialogContent aria-describedby={undefined} className="life-viewer">
            <img src={art.src} alt={alt} />
            <DialogTitle>{title}</DialogTitle>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
