import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Likeness } from "@/engine/likeness";
import { anatomy } from "./anatomy";
import type { Size, View } from "./projection";
import { createPainter, type Painter } from "./renderer";

type Surface = { canvas: HTMLCanvasElement; painter: Painter };
type Props = { look: Likeness; view: View; size: Size; techhair: boolean };

export function ScanCanvas({ look, view, size, techhair }: Props) {
  const pane = useRef<HTMLDivElement>(null);
  const [surface, ready] = useState<Surface>();
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    let surface: Surface | undefined;
    function dispose() {
      if (!surface) return;
      const { canvas, painter } = surface;
      canvas.removeEventListener("webglcontextlost", recover);
      painter.dispose();
      canvas.remove();
      surface = undefined;
    }
    function recover() {
      dispose();
      retry((n) => n + 1);
    }
    anatomy(look)
      .then((model) => {
        if (!live) return;
        surface = createPainter(model, attempt === 0);
        surface.canvas.setAttribute("aria-hidden", "true");
        surface.canvas.addEventListener("webglcontextlost", recover);
        pane.current!.append(surface.canvas);
        ready(surface);
      })
      .catch(() => {
        if (live) setError(true);
      });
    return () => {
      live = false;
      dispose();
    };
  }, [look, attempt]);
  // Draw on demand, in the same frame as the DOM hotspots. During a drag
  // the software path uses fewer pixels, then resolves the still frame.
  useLayoutEffect(() => {
    if (!surface || !surface.canvas.isConnected) return;
    const { canvas, painter } = surface;
    function draw(limit: number) {
      const ratio = Math.min(devicePixelRatio, 2, limit / Math.max(size.width, size.height));
      const width = Math.max(1, Math.round(size.width * ratio));
      const height = Math.max(1, Math.round(size.height * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      painter.draw(view, techhair);
    }
    if (!painter.software) return draw(1500);
    draw(440);
    const timer = window.setTimeout(() => draw(980), 125);
    return () => clearTimeout(timer);
  }, [view, size, surface, techhair]);
  return (
    <>
      <div className="cs-canvas" ref={pane} />
      {(!surface || error) && (
        <div className="cs-scan-status" role="status">
          {error ? "Scan unavailable." : "Loading scan…"}
          {error && (
            <button
              type="button"
              onClick={() => {
                setError(false);
                retry((n) => n + 1);
              }}
            >
              Retry scan
            </button>
          )}
        </div>
      )}
    </>
  );
}
