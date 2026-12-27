import * as Dialog from "@radix-ui/react-dialog";
import { Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
} from "react";
import { channels } from "./catalog";
import { Inspect } from "./Cutting";
import { dayLabel, type Edition, type Programme } from "./feed";
import { Picture, Receiver } from "./receiver";
import "./broadcast.css";

/** The Agent only mounts the glass while watching. At home the stage
 * lends the close-up its clock, including a paused or manually tuned frame. */
export function Broadcast({
  edition,
  children,
  stage,
}: {
  edition: Edition;
  children: ReactElement | null;
  stage?: { broadcast: Receiver | null };
}) {
  const { receiver, token } = useMemo(
    () => ({ receiver: new Receiver(edition), token: Symbol() }),
    [edition],
  );
  // Keep just an identity for the paused room, never its previous edition.
  const [openedOn, setOpenedOn] = useState<symbol | null>(null);
  const open = openedOn !== null;
  const active = !!stage || open;
  useLayoutEffect(() => {
    if (!active) return;
    if (stage) stage.broadcast = receiver;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const respect = () => {
      if (motion.matches) receiver.still();
    };
    respect();
    const suspend = () => receiver.suspend();
    motion.addEventListener("change", respect);
    document.addEventListener("visibilitychange", suspend);
    return () => {
      motion.removeEventListener("change", respect);
      document.removeEventListener("visibilitychange", suspend);
      if (stage?.broadcast === receiver) stage.broadcast = null;
    };
  }, [receiver, stage, active]);
  if (!children) return null;
  return (
    <Dialog.Root open={open} onOpenChange={(next) => setOpenedOn(next ? token : null)}>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay
          className="nc-shade"
          data-replaced={(!!stage && openedOn !== token) || undefined}
        />
        <Viewer receiver={receiver} />
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Viewer({ receiver }: { receiver: Receiver }) {
  const { index, paused } = useSyncExternalStore(receiver.subscribe, receiver.read, receiver.read);
  const { edition, current } = receiver;
  const channel = channels[current.show];
  const toggle = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useLayoutEffect(() => {
    receiver.watching = true;
    receiver.suspend();
    let frame = 0;
    let picture: Picture | undefined;
    const noPicture = () => {
      picture?.release();
      picture = undefined;
      setFailed(true);
      receiver.pause(true);
    };
    const paint = () => {
      if (document.hidden || !picture) return;
      try {
        picture.draw(receiver, 24);
      } catch {
        noPicture();
        return;
      }
      if (!receiver.read().paused) wake();
    };
    const draw = (now: number) => {
      frame = 0;
      if (document.hidden || !picture) return;
      receiver.advance(now);
      paint();
    };
    const wake = () => {
      if (!frame && picture && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const visibility = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      wake();
    };
    try {
      const ctx = canvas.current?.getContext("2d", { alpha: false });
      if (ctx) {
        picture = new Picture(ctx, false, wake);
        setFailed(false);
        paint();
      } else noPicture();
    } catch {
      noPicture();
    }
    // Change the glass in the same turn as the on-screen text.
    const off = receiver.subscribe(paint);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      off();
      document.removeEventListener("visibilitychange", visibility);
      cancelAnimationFrame(frame);
      picture?.release();
      receiver.watching = false;
      receiver.suspend();
    };
  }, [receiver]);

  return (
    <Dialog.Content
      className="nc-viewer"
      aria-describedby={undefined}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        const first = toggle.current;
        (first?.disabled ? first.parentElement?.querySelector("button") : first)?.focus({
          preventScroll: true,
        });
      }}
      onKeyDown={(event) => {
        if (
          (event.target as HTMLElement).closest("[role=dialog]") !== event.currentTarget ||
          event.altKey ||
          event.metaKey ||
          event.ctrlKey
        )
          return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          receiver.select(index + (event.key === "ArrowLeft" ? -1 : 1));
        }
      }}
    >
      <header>
        <Dialog.Title>
          Night City <em>Broadcast</em>
        </Dialog.Title>
        <i aria-hidden />
        <Dialog.Close type="button" aria-label="Close broadcast">
          <X aria-hidden />
        </Dialog.Close>
      </header>
      <div className="nc-glass" data-show={current.show} data-failed={failed || undefined}>
        <canvas ref={canvas} width={1280} height={720} aria-hidden />
        {current.show === "desk" ? (
          <Desk programme={current} />
        ) : (
          <p className="nc-caption">
            <span className="sr-only">{channel.description} </span>
            {channel.caption}
          </p>
        )}
      </div>
      <div className="nc-controls">
        <div className="nc-transport">
          <button
            type="button"
            aria-keyshortcuts="ArrowLeft"
            aria-label="Previous programme"
            onClick={() => receiver.select(index - 1)}
          >
            <SkipBack aria-hidden />
          </button>
          <button
            type="button"
            ref={toggle}
            disabled={failed}
            aria-label={
              failed ? "Manual tuning only" : paused ? "Play broadcast" : "Pause broadcast"
            }
            onClick={() => receiver.pause(!paused)}
          >
            {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
          </button>
          <button
            type="button"
            aria-keyshortcuts="ArrowRight"
            aria-label="Next programme"
            onClick={() => receiver.select(index + 1)}
          >
            <SkipForward aria-hidden />
          </button>
        </div>
        <div className="nc-tuned" aria-live="polite" aria-atomic="true">
          <span>{channel.kind}</span>
          <strong>{channel.station}</strong>
        </div>
        {current.show === "desk" && (
          <Inspect
            key={current.item.key}
            edition={edition}
            itemKey={current.item.key}
            onInspect={() => receiver.pause(true)}
          />
        )}
      </div>
      <div className="nc-presets" role="group" aria-label="Programme guide">
        {edition.lineup.map(({ show }, i) => (
          <button
            key={show}
            type="button"
            aria-pressed={i === index}
            onClick={() => receiver.select(i)}
          >
            <span aria-hidden>0{i + 1}</span>
            {show === "desk"
              ? "City desk"
              : show === "traffic"
                ? "Traffic"
                : channels[show].station}
          </button>
        ))}
      </div>
    </Dialog.Content>
  );
}

function Desk({ programme }: { programme: Extract<Programme, { show: "desk" }> }) {
  const { item, archive } = programme;
  return (
    <article className="nc-desk">
      <div className="nc-copy" data-long={item.headline.length > 63 || undefined}>
        <strong>{item.kicker}</strong>
        <h3>{item.headline}</h3>
        {item.deck && <p>{item.deck}</p>}
      </div>
      <footer>
        <b>{archive ? "Archive" : "In print"}</b>
        <span>{dayLabel(item.day)}</span>
        {item.placeName && <span>{item.placeName}</span>}
      </footer>
    </article>
  );
}
