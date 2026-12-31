import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FrameBudget } from "../stage/frameBudget";
import type { BarFight } from "./case";
import { lengthOf, lineAt, type Moment } from "./score";
import type { Mix } from "./sound";
import { openClub } from "./stage";
import type { CloseUp } from "./actors";

export type Reel = Omit<Moment, "t" | "clock"> & { stopped: boolean };
type Line = ReturnType<typeof lineAt>;
type Props = {
  game: BarFight;
  closeUp?: CloseUp | undefined;
  reel: Reel;
  quiet: boolean;
  paused: boolean;
  audio: Mix;
  ready: (ok: boolean) => void;
  done: (frame?: HTMLCanvasElement) => void;
};

/** The pilot has its own canvas. Keep a single set of model textures
 * through all replays. Discard the context when handing over to combat. */
export function Projector({ game, closeUp, reel, quiet, paused, audio, ready, done }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [subtitle, setSubtitle] = useState<Line>(null);
  const settings = useRef({ reel, quiet, paused, audio, ready, done });
  useLayoutEffect(() => {
    settings.current = { reel, quiet, paused, audio, ready, done };
  });
  useEffect(() => {
    const host = ref.current!;
    const node = document.createElement("canvas");
    const gl = node.getContext("webgl2", {
      alpha: false,
      antialias: false,
      powerPreference: "high-performance",
    });
    if (!gl) {
      settings.current.ready(false);
      return;
    }
    host.appendChild(node);
    let stopped = false,
      id = 0;
    let previous: Reel | undefined,
      lastLine: Line = null;
    let local = 0,
      clock = 0,
      then = 0,
      finished = false,
      idle = 0;
    let lean = false;
    const budget = new FrameBudget();
    const fail = () => {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(id);
      settings.current.ready(false);
    };
    node.addEventListener("webglcontextlost", fail);
    const wait = setTimeout(fail, 20000);
    void Promise.resolve()
      .then(() => (stopped ? null : openClub(gl, game, closeUp)))
      .then((paint) => {
        if (stopped || !paint) return;
        clearTimeout(wait);
        const expose = (now: number) => {
          if (stopped) return;
          const s = settings.current,
            current = s.reel;
          const starting = current !== previous;
          const elapsed = then ? now - then : 0;
          then = now;
          if (document.hidden) {
            then = 0;
            id = requestAnimationFrame(expose);
            return;
          }
          const length = lengthOf[current.clip];
          if (starting) {
            local = current.title ? 11.41 : current.stopped ? length : 0;
            if (!current.stopped && current.clip === "enter") clock = 0;
            previous = current;
            finished = false;
          }
          const width = node.clientWidth,
            height = node.clientHeight;
          if (!s.quiet && !s.paused) lean = budget.sample(elapsed, width < 760);
          const scale = Math.min(
            window.devicePixelRatio || 1,
            2.5,
            Math.sqrt((lean ? 850000 : 1850000) / Math.max(1, width * height)),
            2048 / Math.max(1, width, height),
          );
          const w = Math.max(1, Math.round(scale * width)),
            h = Math.max(1, Math.round(scale * height));
          const resize = node.width !== w || node.height !== h;
          if (resize) {
            node.width = w;
            node.height = h;
          }
          // The title and choice holds can last minutes. Keep the room
          // alive at 30 Hz without reducing the speed of the performance.
          if (s.paused || s.quiet || starting) idle = 0;
          else idle += elapsed;
          if (starting || resize || (!s.paused && !s.quiet && (!current.stopped || idle >= 32))) {
            const step = Math.min(idle * 0.001, 0.1);
            idle = 0;
            const from = local;
            clock += step;
            if (!current.stopped) local = Math.min(length, local + step);
            const moment = { ...current, t: local, clock: s.quiet ? local : clock };
            paint(moment, lean);
            if (starting && gl.getError() !== gl.NO_ERROR) {
              fail();
              return;
            }
            if (!current.stopped && !s.quiet && !s.paused) s.audio.play(moment, from);
            const line = current.stopped ? null : lineAt(moment);
            if (line?.[1] !== lastLine?.[1]) setSubtitle((lastLine = line));
            if (!current.stopped && !finished && local >= length) {
              finished = true;
              s.done(current.clip === "draw" ? node : undefined);
            }
          }
          id = requestAnimationFrame(expose);
        };
        expose(performance.now());
        if (!stopped) settings.current.ready(true);
      })
      .catch((error: unknown) => {
        if (!stopped) console.warn("Totentanz is using a still", error);
        fail();
      });
    return () => {
      stopped = true;
      clearTimeout(wait);
      cancelAnimationFrame(id);
      node.removeEventListener("webglcontextlost", fail);
      node.remove();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [game, closeUp]);
  return (
    <>
      <div className="tz-screen" ref={ref} aria-hidden />
      <div className="tz-shade" aria-hidden />
      <div className="tz-caption" aria-live="polite">
        {!reel.stopped && subtitle && (
          <p key={subtitle[1]}>
            <b data-voice={subtitle[0]}>{subtitle[0]}</b>
            {subtitle[1]}
          </p>
        )}
      </div>
    </>
  );
}
