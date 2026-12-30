import { Expand } from "lucide-react";
import { useId, useState, type CSSProperties } from "react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatLifeClock, placeKeyOf, type GameClock } from "@/engine";
import { sceneArt, type SceneArt } from "./sceneArt";
import type { ItemMoment } from "./sceneMoment";
import type { ScenePortrait } from "./scenePortrait";
import { conversationShot } from "./faces/shot";
import { Performance } from "./faces/Performance";
import { RoomImage } from "./faces/RoomImage";
import "./life.css";
import "./faces/faces.css";

const focalPoints: Record<string, string> = { o3: "50% 49%", p4: "67% 38%" };

export function SceneHero({
  locationKey,
  clock,
  heading: Heading = "h1",
  illustrated = false,
  portrait,
  item,
  scene: selectedScene,
}: {
  locationKey: string | null;
  clock: GameClock;
  heading?: "h1" | "h2";
  illustrated?: boolean;
  portrait?: ScenePortrait | null;
  item?: ItemMoment | null;
  scene?: SceneArt;
}) {
  const titleId = useId();
  const base = sceneArt(locationKey);
  const selected = selectedScene ?? base;
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  let scene = selected;
  while (scene.artwork && failed.has(scene.artwork.src) && scene.fallback) {
    const fallback = scene.fallback;
    scene = {
      ...selected,
      artwork: fallback.artwork,
      alt: fallback.alt,
      focalPoint: fallback.focalPoint,
      fallback: fallback.fallback,
      viewCaption: fallback.artwork
        ? (fallback.viewCaption ?? "View of " + fallback.title)
        : undefined,
    };
  }
  const focusPortrait = portrait && !failed.has(portrait.artwork.src) ? portrait : null;
  const focusItem = item && !failed.has(item.artwork.src) ? item : null;
  const focus = focusItem ?? focusPortrait;
  const picture = focus?.artwork ?? scene.artwork;
  const art = picture && !failed.has(picture.src) ? picture : undefined;
  const shot =
    illustrated && focusPortrait && !focusItem && art
      ? conversationShot(focusPortrait, locationKey, clock, scene, base)
      : null;
  const room = !focus
    ? art
    : shot && scene.artwork && !failed.has(scene.artwork.src)
      ? scene.artwork
      : undefined;
  const sizes = illustrated ? "(min-width: 1024px) 58vw, 100vw" : "(min-width: 1024px) 69vw, 100vw";
  const onFail = (src: string) => setFailed((previous) => new Set([...previous, src]));
  const alt = focus?.name ?? scene.alt;
  const title = focus?.name ?? scene.title;
  // In an illustrated room the venue already appears above the title.
  // Keep the line below for the clock and any distinct fallback caption.
  const isRoom = !!scene.viewCaption || selected.title !== base.title;
  const caption =
    scene.viewCaption && art ? scene.viewCaption : illustrated && isRoom ? null : scene.subtitle;
  const imageTitle =
    !focus && scene.viewCaption?.startsWith("View of ") ? scene.viewCaption.slice(8) : title;
  return (
    <section
      aria-labelledby={titleId}
      className="life-hero"
      data-face={shot?.light}
      data-hour={shot?.hour}
      data-framing={shot?.framing}
      data-picture={!!art}
      data-portrait={!!focusPortrait}
      data-item={!!focusItem}
      data-room={isRoom}
    >
      {focus && art && (
        <img
          key={art.src}
          className={shot ? "faces-portrait" : undefined}
          style={
            shot?.centre === undefined
              ? undefined
              : ({ "--faces-centre": shot.centre } as CSSProperties)
          }
          src={art.src}
          srcSet={art.srcSet || undefined}
          sizes={sizes}
          fetchPriority="high"
          alt={alt}
          onLoad={(e) => {
            // Some browsers paint WebP in strips. Reveal the whole frame.
            e.currentTarget.dataset["painted"] = "true";
          }}
          onError={() => onFail(art.src)}
        />
      )}
      {room && (
        <RoomImage
          key={room.src}
          art={room}
          alt={scene.alt}
          sizes={sizes}
          position={
            scene.focalPoint
              ? scene.focalPoint.map((value) => `${value * 100}%`).join(" ")
              : focalPoints[placeKeyOf(locationKey) ?? ""]
          }
          behind={!!shot}
          onFail={onFail}
        />
      )}
      {shot?.take && <Performance key={shot.take} src={shot.take} />}
      <div className="life-location">
        {illustrated && (
          <p className="life-hero-kicker">{focus ? scene.title : scene.subtitle || "Night City"}</p>
        )}
        <Heading id={titleId}>
          {shot && title.includes("-")
            ? title.split(/(\S+-\S+)/).map((part, index) =>
                index % 2 ? (
                  <span className="faces-hyphenated" key={index}>
                    {part}
                  </span>
                ) : (
                  part
                ),
              )
            : title}
        </Heading>
        <p>
          {focus ? (
            <>
              {focus.role}
              <span className="life-portrait-clock">
                <span aria-hidden="true"> · </span>
                {formatLifeClock(clock)}
              </span>
            </>
          ) : (
            [caption, formatLifeClock(clock)].filter(Boolean).join(" · ")
          )}
        </p>
      </div>
      {art && (
        <Dialog>
          <DialogTrigger asChild>
            <button
              type="button"
              className="life-expand"
              aria-label={"Expand image of " + imageTitle}
            >
              <Expand size={18} />
            </button>
          </DialogTrigger>
          <DialogContent aria-describedby={undefined} className="life-viewer">
            <img src={art.src} alt={alt} />
            <DialogTitle>{imageTitle}</DialogTitle>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
