import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Frame, type View, type Point } from "./camera";
import { loadRelief } from "./relief";
import type { createRenderer } from "./renderer";

type Scene = {
  frame: Frame;
  // A projected model can turn on the same clock as its shader and pins.
  view: View | ((deltaMs: number) => View);
  minute: number;
  district: string | undefined;
  address: Point | undefined;
  animate: boolean;
};
type Props = Scene & { onFailure: () => void; hologram?: boolean };

/** Camera changes require one frame even when animation is paused. Ambient
 * frames never set React state or move DOM pins. Don't render behind a hidden
 * tab or keep a context alive after the dialog closes. */
export function ReliefLayer(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const next = useRef(props);
  const [ready, setReady] = useState(false);
  const invalidate = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    next.current = props;
    invalidate.current?.();
  }, [props]);

  useEffect(() => {
    const el = canvas.current!;
    const controller = new AbortController();
    let engine: ReturnType<typeof createRenderer> | undefined;
    let ticket = 0,
      previous = 0,
      elapsed = 0,
      budget = 2_600_000,
      slow = 0;
    let dirty = true,
      first = true,
      ambient = true;

    const failed = () => {
      if (!controller.signal.aborted) next.current.onFailure();
    };
    function schedule() {
      if (engine && !ticket && !document.hidden && !controller.signal.aborted)
        ticket = requestAnimationFrame(render);
    }
    function refresh() {
      dirty = true;
      schedule();
    }
    function render(now: number) {
      ticket = 0;
      if (!engine || document.hidden) return;
      const { view, frame, minute, district, address, animate } = next.current;
      const moving = animate && ambient;
      if (!dirty && !moving) return;
      if (!dirty && now - previous < 32) {
        schedule();
        return;
      }
      // Sustained slow presentation gets fewer pixels and one geometry pass.
      // With a software rasterizer stop scheduling background frames altogether.
      const interval = now - previous;
      if (moving && previous > 0 && interval > 70) {
        if (++slow >= 5) {
          if (budget === 700_000) ambient = false;
          budget = 700_000;
          slow = 0;
        }
      } else slow = Math.max(0, slow - 1);
      const delta = moving ? Math.min(64, interval) : 0;
      elapsed += delta;
      previous = now;
      dirty = false;
      const { width, height } = frame;
      const scale = Math.min(
        Math.sqrt(budget / (width * height)),
        width < 640 ? 2 : 1.65,
        4096 / Math.max(width, height),
      );
      try {
        engine.draw(typeof view === "function" ? view(delta) : view, {
          width: Math.max(1, Math.round(width * scale)),
          height: Math.max(1, Math.round(height * scale)),
          minute,
          district,
          address,
          time: elapsed / 1000,
          mirrors: budget > 700_000,
        });
      } catch {
        failed();
        return;
      }
      if (first) {
        first = false;
        setReady(true);
      }
      if (moving) schedule();
    }
    const visibility = () => {
      cancelAnimationFrame(ticket);
      ticket = previous = 0;
      refresh();
    };
    invalidate.current = refresh;
    el.addEventListener("webglcontextlost", failed);
    document.addEventListener("visibilitychange", visibility);
    Promise.all([import("./renderer"), loadRelief(controller.signal)])
      .then(([{ createRenderer }, model]) => {
        if (controller.signal.aborted) return;
        engine = createRenderer(el, model, next.current.hologram);
        schedule();
      })
      .catch(failed);
    return () => {
      controller.abort();
      invalidate.current = null;
      cancelAnimationFrame(ticket);
      document.removeEventListener("visibilitychange", visibility);
      el.removeEventListener("webglcontextlost", failed);
      engine?.destroy();
    };
  }, []);

  return (
    <>
      <canvas ref={canvas} aria-hidden className="nc-relief" data-ready={ready} />
      {!ready && (
        <span role="status" className="nc-loading">
          Loading city…
        </span>
      )}
    </>
  );
}
