import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { RotateCcw, RotateCw } from "lucide-react";
import { outfitOf } from "@/engine";
import { useChargenStore } from "@/features/chargen/store";
import { previewSize } from "@/features/likeness/previewSurface";
import { faceNow, outfitNow } from "./answers";
import { figureOfNow } from "./figureLook";
import { outfitStill } from "./pictures";
import { theStage, type StageState } from "./stage";
import { chromeNow, weigh } from "./street";

/** The camera leaves air over a standing figure, so its picture is taller than its place. */
const HEADROOM = 1.24;
/** Any shape of screen, inside the pixels the preview allows itself. */
function fullLength(width: number, height: number) {
  const scale = Math.min(
    Math.max(1.22, devicePixelRatio),
    Math.sqrt((1024 * 1152) / Math.max(1, width * height)),
  );
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
  };
}

export function useStageState(): StageState {
  const stage = theStage();
  return useSyncExternalStore(
    (notify) => stage?.watch(notify) ?? (() => {}),
    () => stage?.state ?? "down",
  );
}

/** Them, standing there. Drag to turn; clothes and hair change on them as they are picked. */
export function Figure({ close }: { close: boolean }) {
  const state = useChargenStore();
  const pane = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; id: number } | null>(null);
  const status = useStageState();
  const outfit = outfitNow(state);
  const [wearing, setWearing] = useState(outfit);
  const look = figureOfNow(state);
  const key = JSON.stringify(look);

  useEffect(() => {
    const stage = theStage();
    const node = pane.current!;
    if (!stage || status === "down") return;
    node.prepend(stage.canvas);
    const fit = () => {
      const { width, height } = close
        ? previewSize(node.clientWidth, node.clientHeight, devicePixelRatio, true)
        : fullLength(node.clientWidth, node.clientHeight * HEADROOM);
      stage.size(width, height);
    };
    stage.zoom(close);
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(node);
    return () => resize.disconnect();
  }, [close, status]);

  useEffect(() => {
    void theStage()?.dress(JSON.parse(key));
  }, [key]);

  const cold = chromeNow(state).length > 0 && weigh(state).cold;
  useEffect(() => theStage()?.chill(cold), [cold]);

  useEffect(() => {
    theStage()?.canvas.setAttribute("aria-label", `You, in ${outfitOf(outfit)?.name}`);
    if (outfit === wearing) return;
    setWearing(outfit);
    theStage()?.twirl();
  }, [outfit, wearing]);

  // It stands still while something covers it, and once nobody is here to look.
  useEffect(() => {
    const stage = theStage();
    if (!stage) return;
    const covered = () => stage.rest(document.body.hasAttribute("data-scroll-locked"));
    covered();
    const watch = new MutationObserver(covered);
    watch.observe(document.body, { attributes: true, attributeFilter: ["data-scroll-locked"] });
    return () => {
      watch.disconnect();
      stage.rest(true);
      stage.canvas.remove();
    };
  }, []);

  const turn = (by: number) => theStage()?.turn(by);
  return (
    <div className="figure" data-state={status} data-close={close || undefined}>
      <div
        ref={pane}
        className="figure-pane"
        onPointerDown={(e) => {
          if (status !== "up") return;
          drag.current = { x: e.clientX, id: e.pointerId };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const from = drag.current;
          if (!from || from.id !== e.pointerId) return;
          turn((e.clientX - from.x) * 0.7);
          drag.current = { x: e.clientX, id: e.pointerId };
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {status !== "up" && (
          <img
            className="figure-still"
            src={outfitStill(outfit, faceNow(state).frame)}
            alt={status === "down" ? `${outfitOf(outfit)?.name}, on somebody your build` : ""}
          />
        )}
      </div>
      {status === "up" && (
        <div className="figure-turn">
          <button type="button" aria-label="Turn left" onClick={() => turn(-45)}>
            <RotateCw aria-hidden />
          </button>
          <button type="button" aria-label="Turn right" onClick={() => turn(45)}>
            <RotateCcw aria-hidden />
          </button>
        </div>
      )}
      {status === "warming" && (
        <p className="figure-note" role="status">
          Standing up…
        </p>
      )}
    </div>
  );
}
