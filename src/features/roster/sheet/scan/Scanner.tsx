import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, Minimize, Minus, Plus, Rotate3D } from "lucide-react";
import type { Likeness } from "@/engine/likeness";
import { ImplantOverlay } from "./ImplantOverlay";
import { ScanCanvas } from "./ScanCanvas";
import {
  inspection,
  interpolate,
  labelsFor,
  projection,
  wideCamera,
  type Camera,
  type Marker,
} from "./projection";

export function Scanner({
  markers,
  look,
  select,
  selected,
  cartridge,
  expanded,
  expand,
  focal,
}: {
  markers: Marker[];
  look: Likeness;
  select: (id: string) => void;
  selected: string | undefined;
  cartridge: boolean;
  expanded: boolean;
  expand: () => void;
  focal: { id: string } | null;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 400, height: 600 });
  const [camera, move] = useState(() => wideCamera(markers));
  const latest = useRef(camera);
  const drag = useRef<{ id: number; x: number; y: number; from: Camera } | null>(null);
  const tween = useRef(0);
  const focus = markers.find((m) => m.id === selected);
  const view = projection(size, camera);
  const labels = labelsFor(markers, selected, view, size);
  useEffect(() => {
    const el = viewport.current!;
    const observer = new ResizeObserver(() => {
      setSize({ width: el.clientWidth || 1, height: el.clientHeight || 1 });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const update = useCallback((next: Camera) => {
    latest.current = next;
    move(next);
  }, []);
  const flyTo = useCallback(
    (to: Camera) => {
      cancelAnimationFrame(tween.current);
      const from = latest.current;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return update(to);
      const start = performance.now();
      function frame(now: number) {
        const t = Math.min(1, Math.max(0, (now - start) / 540));
        update(interpolate(from, to, t * t * (3 - 2 * t)));
        if (t < 1) tween.current = requestAnimationFrame(frame);
      }
      tween.current = requestAnimationFrame(frame);
    },
    [update],
  );
  useEffect(() => {
    const target = markers.find((m) => m.id === focal?.id);
    if (target) flyTo(inspection(target.site));
    return () => cancelAnimationFrame(tween.current);
  }, [focal, markers, flyTo]);

  function rotate(amount: number) {
    cancelAnimationFrame(tween.current);
    update({ ...camera, yaw: camera.yaw + amount });
  }
  function zoom(inward: boolean) {
    const span = Math.max(200, Math.min(1950, camera.span * (inward ? 0.7 : 1 / 0.7)));
    if (span >= wideCamera(markers).span)
      return flyTo({
        ...camera,
        span,
        target: span >= 1650 ? [0, 885, 0] : wideCamera(markers).target,
      });
    flyTo({ ...camera, span, target: focus?.site.at ?? camera.target });
  }
  const home = wideCamera(markers);
  const inspecting = camera.span < home.span - 1;
  const reset = () => flyTo(home);
  return (
    <section className="cs-scanner" aria-label="Anatomical scan">
      <div
        className="cs-viewport"
        ref={viewport}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary || (e.target as HTMLElement).closest("button")) return;
          cancelAnimationFrame(tween.current);
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: camera };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const [x, y, z] = d.from.target;
          const offset = (e.clientY - d.y) / view.scale;
          update({
            ...d.from,
            yaw: d.from.yaw + ((e.clientX - d.x) * 5) / size.width,
            target: [x, Math.max(0, Math.min(1730, y + offset)), z],
          });
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <ScanCanvas look={look} view={view} size={size} />
        <svg className="cs-traces" aria-hidden width={size.width} height={size.height}>
          {focus && <ImplantOverlay marker={focus} view={view} cartridge={cartridge} />}
          {labels.map((l) => {
            const end = l.left ? size.width * 0.17 : size.width * 0.83;
            const bend =
              end + (l.left ? 1 : -1) * Math.min(size.width * 0.1, Math.abs(end - l.x) * 0.4);
            return (
              <path
                key={l.id}
                d={`M${l.x} ${l.y} L${bend} ${l.labelY} H${end}`}
                stroke={l.id === selected ? "var(--pink)" : "var(--ice)"}
                fill="none"
                strokeWidth={l.id === selected ? 2.5 : 1.5}
              />
            );
          })}
        </svg>
        <div className="cs-sweep" key={selected} />
        {labels.map((l) => (
          <div className="cs-marker" key={l.id} data-active={l.id === selected}>
            <button
              type="button"
              tabIndex={-1}
              className="cs-pin"
              aria-label={`Locate ${l.name}`}
              style={{ left: l.x, top: l.y }}
              onClick={() => select(l.id)}
            />
            <button
              type="button"
              className="cs-tag"
              data-left={l.left}
              style={{ top: l.labelY }}
              aria-pressed={l.id === selected}
              onClick={() => select(l.id)}
            >
              {l.name}
            </button>
          </div>
        ))}
      </div>
      <div className="cs-scan-tools">
        <button
          type="button"
          aria-label="Rotate left"
          title="Rotate left"
          onClick={() => rotate(-0.42)}
        >
          <ChevronLeft />
        </button>
        <button type="button" aria-label="Reset scan" title="Reset scan" onClick={reset}>
          <Rotate3D />
          <span>{inspecting ? "Reset view" : "Drag to rotate"}</span>
        </button>
        <button
          type="button"
          aria-label="Rotate right"
          title="Rotate right"
          onClick={() => rotate(0.42)}
        >
          <ChevronRight />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          disabled={camera.span >= 1950}
          onClick={() => zoom(false)}
        >
          <Minus />
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in"
          disabled={camera.span <= 200}
          onClick={() => zoom(true)}
        >
          <Plus />
        </button>
        <button
          type="button"
          aria-label={expanded ? "Collapse scan" : "Expand scan"}
          onClick={expand}
        >
          {expanded ? <Minimize /> : <Expand />}
        </button>
      </div>
    </section>
  );
}
