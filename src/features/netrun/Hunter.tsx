import { useEffect, useRef } from "react";

// A fan of articulated, lacquered blades behind the mask. Each tip trails
// its root a little more with each joint. All motion is local to the picture.
function paint(ctx: CanvasRenderingContext2D, time: number, ready: boolean) {
  ctx.clearRect(0, 0, 1200, 600);
  for (const side of [-1, 1]) {
    for (let tail = 0; tail < 4; tail++) {
      let x = 600,
        y = 389;
      const phase = time * (ready ? 3.1 : 1.9) + tail * 0.75 + side * 0.38;
      for (let i = 0; i < 13; i++) {
        const t = i / 12;
        const angle =
          -1.72 +
          tail * 0.51 +
          Math.sin(t * 3.8) * 0.76 +
          (0.08 + 0.38 * t) * Math.sin(phase - t * 3.9) -
          (ready ? 0.15 : 0);
        const length = tail === 0 ? 31 : 38;
        const width = Math.sin((t + 0.05) * 2.91) * 29;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(side, 1);
        ctx.rotate(angle);
        for (const half of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(-12, 0);
          ctx.lineTo(length * 0.62, half * width);
          ctx.lineTo(length + 17, half * width * 0.66);
          ctx.lineTo(length + 30, 0);
          ctx.closePath();
          ctx.fillStyle = half === 1 ? "#220913" : i % 2 ? "#9a1421" : "#6d101e";
          ctx.fill();
          ctx.strokeStyle = ready || i === 12 ? "#ffb23c" : "#ff3731";
          ctx.lineWidth = i > 8 ? 2 : 1;
          ctx.stroke();
        }
        ctx.restore();
        x += side * length * Math.cos(angle);
        y += length * Math.sin(angle);
      }
    }
  }
  for (let i = 0; i < 44; i++) {
    const p = (time * 0.26 + i * 0.216) % 1;
    ctx.fillStyle = i % 2 ? "#ff6a35" : "#ffca68";
    ctx.globalAlpha = Math.sin(p * Math.PI);
    ctx.fillRect(600 + Math.sin(i * 11) * (160 + p * 340), 515 - p * 415, 2, 2 + (i % 5));
  }
  ctx.globalAlpha = 1;
}

export function Hunter({
  ready,
  strike,
  hit,
  paused,
}: {
  ready: boolean;
  strike: number;
  hit: number;
  paused: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (paused) return;
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = -Infinity;
    function draw(t: number) {
      if (t - last >= 1000 / 30 || media.matches) {
        paint(ctx!, t / 1000, ready);
        last = t;
      }
      if (!media.matches) frame = requestAnimationFrame(draw);
    }
    function start() {
      cancelAnimationFrame(frame);
      draw(performance.now());
    }
    start();
    media.addEventListener("change", start);
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener("change", start);
    };
  }, [ready, paused]);
  return (
    <div className="nr-hunter" aria-hidden="true">
      <canvas width="1200" height="600" ref={canvas} />
      <div
        className={"nr-mask" + (strike ? " nr-strike" : hit ? " nr-recoil" : "")}
        key={strike || hit}
      >
        <img alt="" src="/images/netrun/hunter.webp" />
        <i />
        <i />
      </div>
    </div>
  );
}
