import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  drawOrbit,
  orbitFace,
  orbitIndex,
  orbitSteps,
  prepareOrbit,
  reduceDiceMotion,
  watchGlassPaint,
} from "./glass";

/** Inspecting a die has no connection to the throw or its outcome. */
export function GlassViewer({ face, close }: { face: number; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [side, setSide] = useState(face);
  const title = useId();
  const step = useRef<(dir: number) => void>(() => {});

  useEffect(() => {
    const modal = dialog.current!;
    const surface = canvas.current!;
    let pos = orbitIndex(face);
    let goal = pos;
    let frame = 0;
    let hold: {
      id: number;
      x: number;
      y: number;
      pos: number;
      delta: number;
      width: number;
    } | null = null;
    const paint = (p: number) => {
      pos = p;
      drawOrbit(surface, p);
      setSide(orbitFace(Math.round(p)));
    };
    const settle = (index: number) => {
      cancelAnimationFrame(frame);
      goal = index;
      const from = pos;
      const distance = index - from;
      const finish = () => {
        paint(index);
        prepareOrbit(index);
      };
      if (Math.abs(distance) < 0.008 || reduceDiceMotion()) return finish();
      const duration =
        (orbitSteps(Math.floor((from + index) / 2)) === 25 ? 410 : 285) *
        Math.max(0.42, Math.min(1, Math.abs(distance)));
      const start = performance.now();
      const watchPaint = watchGlassPaint(modal);
      const turn = (now: number) => {
        watchPaint(now);
        const u = Math.max(0, (now - start) / duration);
        if (u >= 1) return finish();
        paint(from + distance * u * u * (3 - 2 * u));
        frame = requestAnimationFrame(turn);
      };
      frame = requestAnimationFrame(turn);
    };
    step.current = (dir) => {
      if (!hold) settle(Math.round(Math.abs(goal - pos) > 1.2 ? pos : goal) + dir);
    };
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      cancelAnimationFrame(frame);
      surface.setPointerCapture(e.pointerId);
      hold = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        pos,
        delta: 0,
        width: surface.getBoundingClientRect().width * 0.48,
      };
    };
    const move = (e: PointerEvent) => {
      if (!hold || e.pointerId !== hold.id) return;
      const dx = hold.x - e.clientX,
        dy = hold.y - e.clientY;
      hold.delta = (Math.abs(dy) > 1.2 * Math.abs(dx) ? dy : dx) / hold.width;
      if (reduceDiceMotion()) return;
      const segment = Math.floor(pos);
      paint(hold.pos + hold.delta);
      if (Math.floor(pos) !== segment) prepareOrbit(Math.round(pos));
    };
    const release = (e: PointerEvent) => {
      if (!hold || e.pointerId !== hold.id) return;
      let target = Math.round(hold.pos + hold.delta);
      if (Math.abs(hold.delta) > 0.14 && target === Math.round(hold.pos))
        target += Math.sign(hold.delta);
      hold = null;
      settle(target);
    };
    surface.addEventListener("pointerdown", down);
    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerup", release);
    surface.addEventListener("lostpointercapture", release);
    surface.addEventListener("pointercancel", release);
    // Start without live blurs. On a software renderer the very first
    // filtered paint can stall input before a frame monitor gets to run.
    const opened = performance.now();
    modal.setAttribute("data-slow-paint", "");
    modal.showModal();
    settle(pos);
    let opening = requestAnimationFrame(() => {
      opening = requestAnimationFrame((now) => {
        if (now - opened < 100) modal.removeAttribute("data-slow-paint");
      });
    });
    return () => {
      cancelAnimationFrame(opening);
      cancelAnimationFrame(frame);
      surface.removeEventListener("pointerdown", down);
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerup", release);
      surface.removeEventListener("lostpointercapture", release);
      surface.removeEventListener("pointercancel", release);
      modal.close();
    };
  }, [face]);

  return createPortal(
    <dialog
      ref={dialog}
      className="glass-viewer"
      aria-labelledby={title}
      onClose={(event) => {
        if (!event.currentTarget.open) close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          step.current(e.key === "ArrowLeft" ? -1 : 1);
        }
        e.stopPropagation();
      }}
    >
      <div className="glass-gallery">
        <div className="glass-caption">
          <h2 id={title}>Glass d10</h2>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
            <X size={22} />
          </button>
        </div>
        <div className="glass-exhibit">
          <canvas aria-hidden ref={canvas} width={704} height={704} />
        </div>
        <div className="glass-turn">
          <button
            type="button"
            aria-label="Turn left"
            aria-keyshortcuts="ArrowLeft"
            onClick={() => step.current(-1)}
          >
            <ChevronLeft size={22} />
          </button>
          <div>
            <strong aria-live="polite">Face {side}</strong>
            <span>Drag to turn</span>
          </div>
          <button
            type="button"
            aria-label="Turn right"
            aria-keyshortcuts="ArrowRight"
            onClick={() => step.current(1)}
          >
            <ChevronRight size={22} />
          </button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
