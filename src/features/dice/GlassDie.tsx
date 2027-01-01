import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { onSkip, staggerDelay } from "./cascade";
import { buzz, playGlass, prepareDiceSound } from "./fx";
import {
  drawThrow,
  EXTRA_MS,
  prepareThrow,
  reduceDiceMotion,
  showFace,
  THROW_MS,
  watchGlassPaint,
} from "./glass";
import { GlassViewer } from "./GlassViewer";
import "./glass.css";

type Props = {
  sides: number;
  value: number | null;
  extra?: number | null | undefined;
  subtract?: boolean | undefined;
  animate?: boolean | undefined;
  onSettled?: (() => void) | undefined;
  /** The combat director controls the moment of impact. */
  spinning?: boolean;
  inspect?: boolean;
  warm?: boolean;
  small?: boolean;
  silent?: boolean;
  cascade?: boolean;
  delay?: number;
  energy?: number;
};

/** One timeline for both dice. It never owns randomness, odds or saving. */
export function GlassDie({
  sides,
  value,
  extra,
  subtract,
  animate,
  onSettled,
  inspect = false,
  warm = false,
  small = false,
  spinning = false,
  silent = false,
  cascade = false,
  delay = 0,
  energy = 1,
}: Props) {
  const ground = useRef<HTMLSpanElement>(null);
  const first = useRef<HTMLCanvasElement>(null);
  const second = useRef<HTMLCanvasElement>(null);
  const done = useRef(onSettled);
  const [view, setView] = useState<number | null>(null);
  const sound = useRef(silent);
  const mute = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    done.current = onSettled;
    sound.current = silent;
    if (silent) mute.current?.();
  }, [onSettled, silent]);

  useLayoutEffect(() => {
    const stage = ground.current!;
    const main = first.current!;
    const other = second.current;
    const reduced = reduceDiceMotion();
    stage.removeAttribute("data-slow-paint");
    if (spinning && !reduced) {
      // Only the unnumbered lift and mid-air tumble until the director
      // supplies a face. Combat can speed up, pause or skip the whole beat.
      prepareThrow(sides);
      const start = performance.now();
      const watchPaint = watchGlassPaint(stage);
      let frame = 0;
      const tumble = (now: number) => {
        watchPaint(now);
        const t = Math.max(0, now - start) / THROW_MS;
        drawThrow(main, sides, 9, t % 0.61, true, stage);
        frame = requestAnimationFrame(tumble);
      };
      tumble(start);
      return () => cancelAnimationFrame(frame);
    }
    if (warm || animate) {
      prepareThrow(sides, animate ? (value ?? undefined) : undefined, small);
      if (!sound.current) prepareDiceSound(reduced, !!extra || (warm && sides === 10));
    }
    if (!animate || !value) {
      drawThrow(main, sides, value ?? 0, 1, small, stage);
      if (other && extra) showFace(other, sides, extra);
      return;
    }
    if (other && extra) prepareThrow(sides, extra, small);
    let finished = false;
    let frame = 0;
    let timer = 0;
    let baseLanded = false;
    let stop: (() => void) | undefined;
    const silence = () => stop?.();
    mute.current = silence;
    const duration = THROW_MS + (extra ? EXTRA_MS : 0);
    const paint = (elapsed: number) => {
      if (!baseLanded) drawThrow(main, sides, value, Math.min(1, elapsed / THROW_MS), small, stage);
      if (other && extra && elapsed >= THROW_MS) {
        other.parentElement!.hidden = false;
        drawThrow(other, sides, extra, Math.min(1, (elapsed - THROW_MS) / EXTRA_MS), small);
      }
      baseLanded = elapsed >= THROW_MS;
    };
    const cancel = () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      silence();
    };
    const land = (skip: boolean) => {
      if (finished) return;
      if (skip) cancel();
      finished = true;
      stage.removeAttribute("data-slow-paint");
      paint(duration);
      if (!sound.current && !skip) {
        if (reduced) playGlass("land");
        else buzz(extra ? [22, 28, 35] : 16);
      }
      done.current?.();
    };
    const begin = () => {
      if (reduced || document.hidden) return land(false);
      const start = performance.now();
      const watchPaint = watchGlassPaint(stage);
      const tick = (now: number) => {
        const elapsed = Math.max(0, now - start);
        if (elapsed >= duration) return land(false);
        if (reduceDiceMotion()) return land(true);
        watchPaint(now);
        paint(elapsed);
        frame = requestAnimationFrame(tick);
      };
      if (!sound.current) stop = playGlass(extra ? "critical" : "throw", energy);
      frame = requestAnimationFrame(tick);
      // Hidden tabs may suspend requestAnimationFrame halfway through a check.
      timer = window.setTimeout(() => land(false), duration + 120);
    };
    paint(0);
    const skip = onSkip(() => land(true));
    // Also defer a zero-delay start through Strict Mode's setup/cleanup pass.
    timer = window.setTimeout(
      begin,
      reduced ? 0 : delay + (cascade ? staggerDelay(performance.now()) : 0),
    );
    return () => {
      skip();
      if (!finished) cancel();
      else {
        window.clearTimeout(timer);
        cancelAnimationFrame(frame);
      }
    };
  }, [sides, value, extra, animate, warm, small, spinning, cascade, delay, energy]);

  // WebKit can leave focus on the previous control after a tap. Give
  // the native viewer the right die to return to when it closes.
  const inspectFace = (face: number) => (event: MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.focus({ preventScroll: true });
    setView(face);
  };
  const Tag = inspect ? "button" : "span";
  return (
    <span className="glass-die" ref={ground} data-rolling={animate || undefined}>
      <Tag
        className="glass-primary"
        {...(inspect
          ? {
              type: "button" as const,
              disabled: !!animate,
              "aria-label":
                value && !animate ? `Inspect glass die showing ${value}` : "Inspect glass die",
              "aria-haspopup": "dialog" as const,
              onClick: inspectFace(value || 9),
              title: "Inspect die",
            }
          : {})}
      >
        <canvas
          className="glass-face"
          ref={first}
          aria-hidden
          width={small ? 164 : 352}
          height={small ? 164 : 352}
        />
      </Tag>
      {!!extra && (
        <Tag
          className="glass-extra"
          hidden={!!animate}
          {...(inspect
            ? {
                type: "button" as const,
                disabled: !!animate,
                "aria-label": animate ? "Second die" : `Inspect second die showing ${extra}`,
                "aria-haspopup": "dialog" as const,
                onClick: inspectFace(extra),
              }
            : {})}
        >
          <span aria-hidden>{subtract ? "−" : "+"}</span>
          <canvas ref={second} aria-hidden width={220} height={220} />
        </Tag>
      )}
      {view !== null && <GlassViewer face={view} close={() => setView(null)} />}
    </span>
  );
}
