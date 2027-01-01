import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Download, ImageMinus, Trash2, X } from "lucide-react";
import { formatTimeOfDay } from "@/engine";
import {
  ALBUM_SIZE,
  discardPhoto,
  FRAME_STYLES,
  framePhoto,
  type FrameStyle,
  type PrintWall,
} from "@/engine/homeRoom";
import { frameLocations } from "./frameLocations";
import { occasionName } from "./eveningChoices";
import { shortName } from "./guestWords";
import type { HomeStage, Seen } from "./stage/stage";

const style: Record<FrameStyle, string> = {
  walnut: "Walnut",
  brass: "Brass",
  graphite: "Graphite",
};
export function PhotoAlbum({
  stage,
  seen,
  onClose,
}: {
  stage: HomeStage;
  seen: Seen;
  onClose: () => void;
}) {
  const box = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);
  const [removing, confirm] = useState(false);
  const album = seen.home.album ?? [];
  const current = Math.min(index, album.length - 1);
  const shot = album[current];
  useEffect(() => {
    const prior = document.activeElement;
    box.current?.focus({ preventScroll: true });
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      if (prior instanceof HTMLElement && prior.isConnected) prior.focus({ preventScroll: true });
    };
  }, [onClose]);
  useEffect(() => {
    if (!shot) onClose();
  }, [shot, onClose]);
  if (!shot) return null;
  const caption = shot.people.map((p) => shortName(p.name)).join(", ");
  const label = "Day " + shot.day + " · " + formatTimeOfDay(shot.minute);
  const go = (by: number) => {
    setIndex((current + by + album.length) % album.length);
    confirm(false);
  };
  function frame(finish: FrameStyle, side?: PrintWall) {
    if (!shot || seen.locked) return;
    const room = framePhoto(seen.home, shot.id, finish, side);
    if (side && !frameLocations(room).some((f) => f.photo.id === shot.id)) {
      stage.tell("That wall is full. Try the other wall.", true);
      return;
    }
    stage.become(room);
    if (side && side !== shot.wall)
      stage.tell(side === "back" ? "On the back wall." : "On the left wall.");
  }
  const mounted = shot.wall && frameLocations(seen.home).some((f) => f.photo.id === shot.id);
  return (
    <section className="hm-ready hm-album" aria-labelledby="hm-album" ref={box} tabIndex={-1}>
      <header>
        <div>
          <h2 id="hm-album">Photo album</h2>
          <p>
            {current + 1} of {album.length} · {ALBUM_SIZE - album.length} spaces left
          </p>
        </div>
        <button type="button" className="hm-icon" onClick={onClose} aria-label="Close">
          <X aria-hidden />
        </button>
      </header>
      <div className="hm-evening-body">
        <div className="hm-print" data-finish={shot.frame}>
          <img src={shot.jpeg} alt={"At home with " + caption} width="432" height="288" />
          {album.length > 1 && (
            <>
              <button type="button" aria-label="Previous photograph" onClick={() => go(-1)}>
                <ChevronLeft aria-hidden />
              </button>
              <button type="button" aria-label="Next photograph" onClick={() => go(1)}>
                <ChevronRight aria-hidden />
              </button>
            </>
          )}
        </div>
        <div className="hm-caption" aria-live="polite">
          <div>
            <strong>
              {shot.occasion ? occasionName[shot.occasion] + " · " : ""}
              {caption}
            </strong>
            <p>{label}</p>
          </div>
          <a
            href={shot.jpeg}
            download={"home-day-" + shot.day + ".jpg"}
            aria-label="Download this photo"
          >
            <Download aria-hidden />
          </a>
        </div>
        <fieldset>
          <legend>Frame</legend>
          <div className="hm-company">
            {FRAME_STYLES.map((f) => (
              <button
                type="button"
                key={f}
                aria-pressed={f === shot.frame}
                disabled={seen.locked}
                onClick={() => frame(f, shot.wall)}
              >
                <i data-finish={f} />
                {style[f]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>
            {mounted
              ? "Hanging on the wall"
              : shot.wall
                ? "Wall occupied · choose another"
                : "Hang this photo"}
          </legend>
          <div className="hm-pair">
            {(["back", "left"] as const).map((wall) => (
              <button
                key={wall}
                type="button"
                aria-pressed={shot.wall === wall}
                disabled={seen.locked}
                onClick={() => frame(shot.frame, wall)}
              >
                {shot.wall === wall && <Check aria-hidden />}
                {wall === "back" ? "Back wall" : "Left wall"}
              </button>
            ))}
            {shot.wall && (
              <button type="button" disabled={seen.locked} onClick={() => frame(shot.frame)}>
                <ImageMinus aria-hidden /> Take down
              </button>
            )}
            {!removing && (
              <button type="button" disabled={seen.locked} onClick={() => confirm(true)}>
                <Trash2 aria-hidden /> Remove
              </button>
            )}
          </div>
        </fieldset>
        {removing && (
          <fieldset>
            <legend>Remove this photo from your album?</legend>
            <div className="hm-pair">
              <button type="button" onClick={() => confirm(false)}>
                Keep photo
              </button>
              <button
                type="button"
                disabled={seen.locked}
                onClick={() => {
                  confirm(false);
                  stage.become(discardPhoto(seen.home, shot.id));
                }}
              >
                Remove photo
              </button>
            </div>
          </fieldset>
        )}
      </div>
    </section>
  );
}
