import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Frame, type View, type Point } from "./camera";
import type { Quality } from "../mapSettings";
import { frameBudget } from "./frameBudget";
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
  driving?: boolean;
  quality: Quality;
};
type Props = Scene & { onFailure: () => void; hologram?: boolean; onReady?: () => void };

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
      elapsed = 0;
    let budget: ReturnType<typeof frameBudget> | undefined;
    let dirty = true,
      first = true;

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
      const {
        view,
        frame,
        minute,
        district,
        address,
        animate,
        quality,
        driving = false,
      } = next.current;
      const compact = Math.min(frame.width, frame.height) < 540;
      if (!budget || budget.quality !== quality || budget.compact !== compact)
        budget = frameBudget(quality, compact);
      const moving = animate && (budget.ambient() || driving);
      if (!dirty && !moving) return;
      if (!dirty && now - previous < budget.interval(driving)) {
        schedule();
        return;
      }
      const interval = now - previous;
      if (moving && previous > 0) budget.sample(interval);
      const delta = moving ? Math.min(64, interval) : 0;
      elapsed += delta;
      previous = now;
      dirty = false;
      const target = budget.target(frame);
      if (el.dataset["detail"] !== target.level) el.dataset["detail"] = target.level;
      try {
        engine.draw(typeof view === "function" ? view(delta) : view, {
          ...target,
          minute,
          district,
          address,
          time: elapsed / 1000,
        });
      } catch {
        failed();
        return;
      }
      if (first) {
        first = false;
        setReady(true);
        next.current.onReady?.();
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
        engine = createRenderer(el, model, next.current.hologram, refresh);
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
