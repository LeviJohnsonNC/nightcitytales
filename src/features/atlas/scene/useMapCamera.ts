import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { anchor, cameraView, clamp, constrain, fly, type Camera, type Frame } from "./camera";
import { projectionPose } from "./projection";
import { frameTarget, SKYLINE, type Focus } from "./framing";

export function useMapCamera(
  focus: Focus,
  from: string,
  flat: boolean,
  animate: boolean,
  playing: boolean,
  entrance: number | "combat" | undefined,
) {
  const surface = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const frame = useMemo(() => ({ ...size, flat }), [size, flat]);
  const [camera, commit] = useState(SKYLINE);
  const current = useRef<Camera>(SKYLINE);
  const request = useRef(0);
  const first = useRef(true);
  const [loaded, setLoaded] = useState(false);
  const show = useCallback((cam: Camera) => {
    current.current = cam;
    commit(cam);
  }, []);
  const move = useCallback(
    (cam: Camera) => {
      cancelAnimationFrame(request.current);
      show(constrain(cam));
    },
    [show],
  );

  useLayoutEffect(() => {
    const host = surface.current!;
    const resize = () =>
      setSize((prior) => {
        const { clientWidth: width, clientHeight: height } = host;
        return width === prior.width && height === prior.height ? prior : { width, height };
      });
    const observer = new ResizeObserver(resize);
    resize();
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  const last = useRef<{ frame: Frame; focus: Focus; from: string; animate: boolean } | null>(null);
  useLayoutEffect(() => {
    if (playing || !frame.width || !frame.height) return;
    const opening = first.current && animate && !frame.flat && entrance !== undefined;
    if (opening && !loaded) {
      const origin =
        entrance === "combat"
          ? { ...frameTarget({ kind: "here" }, frame, from), el: 69, dist: 2.9 }
          : { ...projectionPose(frame), az: entrance };
      move(origin);
      return;
    }
    const prior = last.current;
    last.current = { frame, focus, from, animate };
    // Changing motion preferences must not recenter a manual orbit.
    if (prior?.frame === frame && prior.focus === focus && prior.from === from) return;
    const target = frameTarget(focus, frame, from);
    const start = current.current;
    first.current = false;
    if (!opening && (!animate || prior?.frame !== frame)) {
      move(target);
      return;
    }
    const now = performance.now();
    const duration = opening
      ? entrance === "combat"
        ? 730
        : 1030
      : clamp(460 + Math.hypot(target.x - start.x, target.z - start.z) * 48, 460, 910);
    const tick = (time: number) => {
      const progress = (time - now) / duration;
      const next = fly(start, target, progress);
      if (opening && progress < 1) {
        // Log zoom leaves time to read the last few blocks from the tabletop.
        const f = progress * progress * (3 - 2 * progress);
        next.dist = start.dist * (target.dist / start.dist) ** f;
      }
      show(next);
      if (progress < 1) request.current = requestAnimationFrame(tick);
    };
    request.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request.current);
  }, [focus, frame, from, animate, move, show, playing, loaded, entrance]);

  const zoom = useCallback(
    (ratio: number, x = frame.width / 2, y = frame.height / 2) => {
      const was = current.current,
        point = cameraView(was, frame).ground(x, y);
      move(anchor(constrain({ ...was, dist: was.dist * ratio }), frame, point, x, y));
    },
    [frame, move],
  );
  const orbit = useCallback(
    (az: number, el = 0) => {
      const cam = current.current;
      move({ ...cam, az: cam.az + az, el: cam.el + el });
    },
    [move],
  );

  useLayoutEffect(() => {
    const host = surface.current!;
    if (playing || !frame.width || !frame.height) return;
    const position = (event: MouseEvent) => {
      const rect = host.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    const pointers = new Map<number, { x: number; y: number }>();
    const sample = () => {
      const [a, b] = [...pointers.values()];
      if (!a) return;
      if (!b) return { ...a, span: 0, angle: 0 };
      return {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        span: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
      };
    };
    let origin: ReturnType<typeof sample>,
      turning = false,
      drag = false;
    // Reserve double-tap for bare ground. A pin still responds immediately,
    // and a pinch, cancelled touch or pan can never count as either tap.
    type Tap = { x: number; y: number; at: number; device: string };
    let lastTap: Tap | undefined;
    let touchDown: Tap | undefined;
    let second = false;
    let start = current.current;
    function begin() {
      origin = sample();
      start = current.current;
      cancelAnimationFrame(request.current);
    }
    function down(e: PointerEvent) {
      if (pointers.size >= 2 || e.button === 1) return;
      const pt = position(e);
      const interactive = (e.target as Element).closest("button");
      pointers.set(e.pointerId, pt);
      touchDown = undefined;
      second = false;
      if (pointers.size === 1) {
        drag = false;
        turning = !flat && (e.button === 2 || e.shiftKey);
        if (!interactive && e.button === 0 && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
          touchDown = { ...pt, at: e.timeStamp, device: e.pointerType };
          second =
            !!lastTap &&
            lastTap.device === e.pointerType &&
            e.timeStamp - lastTap.at < 325 &&
            Math.hypot(pt.x - lastTap.x, pt.y - lastTap.y) <= (e.pointerType === "mouse" ? 8 : 22);
        }
      } else drag = true;
      lastTap = undefined;
      begin();
      // Let a tap land on its real button. Take capture only after movement
      // or when starting from the background.
      if (!interactive) host.setPointerCapture(e.pointerId);
    }
    function slide(e: PointerEvent) {
      if (!origin || !pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, position(e));
      const dest = sample()!;
      const dx = dest.x - origin.x,
        dy = dest.y - origin.y;
      if (!drag && Math.hypot(dx, dy) < 5) return;
      drag = true;
      host.setPointerCapture(e.pointerId);
      if (turning && !dest.span) {
        move({ ...start, az: start.az - dx * 0.32, el: start.el + dy * 0.21 });
        return;
      }
      const point = cameraView(start, frame).ground(origin.x, origin.y);
      if (second && touchDown?.device === "touch") {
        // Drag on the second tap for one-handed zoom, anchored at the thumb.
        const dist = start.dist * Math.exp(clamp(-dy * 0.009, -2.4, 2.4));
        move(anchor(constrain({ ...start, dist }), frame, point, origin.x, origin.y));
        return;
      }
      const turn = dest.span && !flat ? dest.angle - origin.angle : 0;
      const dist = dest.span ? (start.dist * origin.span) / dest.span : start.dist;
      move(
        anchor(constrain({ ...start, az: start.az + turn, dist }), frame, point, dest.x, dest.y),
      );
    }
    function up(event: PointerEvent) {
      if (!pointers.delete(event.pointerId)) return;
      if (
        event.type === "pointerup" &&
        touchDown &&
        !drag &&
        event.timeStamp - touchDown.at < 290
      ) {
        if (second) zoom(0.56, touchDown.x, touchDown.y);
        else lastTap = { ...touchDown, at: event.timeStamp };
      }
      touchDown = undefined;
      second = false;
      if (pointers.size) begin();
      else origin = undefined;
    }
    function click(e: MouseEvent) {
      if (drag && e.detail !== 0) {
        e.preventDefault();
        e.stopPropagation();
      }
      drag = false;
    }
    function wheel(e: WheelEvent) {
      e.preventDefault();
      lastTap = undefined;
      const { x, y } = position(e);
      const step = e.deltaMode === 0 ? 1 : 18;
      zoom(Math.exp(clamp(e.deltaY * step * 0.0019, -0.6, 0.6)), x, y);
    }
    function key(e: KeyboardEvent) {
      if (e.target !== host || e.ctrlKey || e.altKey || e.metaKey) return;
      lastTap = undefined;
      const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
      const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
      if (e.key === "+" || e.key === "=") zoom(0.74);
      else if (e.key === "-") zoom(1.35);
      else if (e.key === "Home") move(frameTarget({ kind: "here" }, frame, from));
      else if (dx || dy) {
        if (e.shiftKey && !flat) orbit(dx * 15, dy * 10);
        else {
          const cam = current.current;
          const point = cameraView(cam, frame).ground(frame.width / 2, frame.height / 2);
          move(anchor(cam, frame, point, frame.width / 2 - dx * 72, frame.height / 2 - dy * 72));
        }
      } else return;
      e.preventDefault();
    }
    host.addEventListener("pointerdown", down);
    host.addEventListener("pointermove", slide);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    host.addEventListener("click", click, true);
    host.addEventListener("wheel", wheel, { passive: false });
    host.addEventListener("keydown", key);
    return () => {
      host.removeEventListener("pointerdown", down);
      host.removeEventListener("pointermove", slide);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      host.removeEventListener("click", click, true);
      host.removeEventListener("wheel", wheel);
      host.removeEventListener("keydown", key);
    };
  }, [frame, from, move, orbit, zoom, flat, playing]);
  return {
    surface,
    onReady: () => setLoaded(true),
    frame,
    camera,
    view: frame.width && frame.height ? cameraView(camera, frame) : null,
    zoom,
    orbit,
  };
}
