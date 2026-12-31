import { useEffect, useRef, useState } from "react";
import type { Likeness } from "@/engine/likeness";
import { anatomy } from "./anatomy";
import type { Size, View } from "./projection";
import { createPainter, type Painter } from "./renderer";

export function ScanCanvas({ look, view, size }: { look: Likeness; view: View; size: Size }) {
  const pane = useRef<HTMLDivElement>(null);
  const painter = useRef<Painter | null>(null);
  const [status, setStatus] = useState("Loading scan…");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const target = pane.current!;
    target.append(canvas);
    const lost = () => setStatus("Scan interrupted.");
    canvas.addEventListener("webglcontextlost", lost);
    anatomy(look)
      .then((model) => {
        if (!live) return;
        painter.current = createPainter(canvas, model);
        setStatus("");
      })
      .catch(() => {
        if (live) setStatus("Scan unavailable.");
      });
    return () => {
      live = false;
      canvas.removeEventListener("webglcontextlost", lost);
      painter.current?.dispose();
      painter.current = null;
      canvas.remove();
    };
  }, [look, attempt]);
  useEffect(() => {
    const canvas = pane.current?.querySelector("canvas");
    if (!canvas || !painter.current || status) return;
    const ratio = Math.min(window.devicePixelRatio, 2, 1500 / Math.max(size.width, size.height));
    const width = Math.max(1, Math.round(size.width * ratio)),
      height = Math.max(1, Math.round(size.height * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    painter.current.draw(view);
  }, [view, size, status]);
  return (
    <>
      <div className="cs-canvas" ref={pane} />
      {status && (
        <div className="cs-scan-status" role="status">
          {status}
          {status !== "Loading scan…" && (
            <button
              type="button"
              onClick={() => {
                setStatus("Loading scan…");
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
