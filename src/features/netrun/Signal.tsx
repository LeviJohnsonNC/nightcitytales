import { useEffect, useRef, useState } from "react";
import {
  Expand,
  LockKeyhole,
  LockKeyholeOpen,
  Radio,
  Eye,
  DoorOpen,
  DoorClosed,
} from "lucide-react";
import { jobAt, type Run } from "@/engine/netrun/afterHours";
import { sceneArt } from "@/features/life/sceneArt";
import { PanelWindow } from "./Deck";

function Camera({ open, run }: { open: boolean; run: Run }) {
  return (
    <span className="nr-camera" data-open={open}>
      <img
        src={
          run.live
            ? (sceneArt(run.live.file.placeKey).artwork?.src ?? "/images/netrun/node.webp")
            : "/images/life-jobs-v1/h4-service.webp"
        }
        alt=""
      />
      <span className="nr-panel">
        <i />
        <i />
      </span>
      <span className="nr-cam-tag">
        <Radio /> {run.live?.file.room ?? "Stockroom"}
      </span>
    </span>
  );
}

export function Feed({ run }: { run: Run }) {
  const job = jobAt(run);
  const device = run.live?.kind === "stadium" ? "Gate" : "Door";
  const [zoom, setZoom] = useState(false);
  return (
    <>
      <button
        className="nr-feed"
        onClick={() => setZoom(true)}
        aria-label={
          (run.live ? "Expand site feed. " + device + " " : "Expand shop feed. Door ") +
          (job.door ? "open" : "locked")
        }
      >
        <Camera run={run} open={job.door} />
        <span className={job.door ? "nr-good" : ""}>
          {job.door ? <DoorOpen /> : <DoorClosed />}
          {device} {job.door ? "open" : "locked"}
          <Expand />
        </span>
        <span className={job.alarm ? "nr-danger" : ""}>
          <Eye />
          Guards {job.alarm ? "uneasy" : "quiet"}
        </span>
      </button>
      {zoom && (
        <PanelWindow title={run.live?.file.room ?? "Shop feed"} close={() => setZoom(false)}>
          <Camera run={run} open={job.door} />
          <p>
            {job.door
              ? device + " open. The guards still have a line of sight."
              : device + " locked. Reach the control node to open it."}{" "}
            {job.mood}
          </p>
        </PanelWindow>
      )}
    </>
  );
}

// Two counter-rotating cages in perspective around the physical relay.
function draw(ctx: CanvasRenderingContext2D, t: number, open: boolean) {
  ctx.clearRect(0, 0, 640, 640);
  ctx.save();
  ctx.translate(320, 320);
  ctx.globalCompositeOperation = "lighter";
  for (const direction of [-1, 1]) {
    const angle = t * direction + 0.5;
    const r = direction > 0 ? 183 : open ? 275 : 231;
    const color = direction > 0 ? "#42ffea" : open ? "#42baff" : "#ff4bba";
    ctx.strokeStyle = ctx.shadowColor = color;
    ctx.shadowBlur = 9;
    ctx.lineWidth = 2;
    const ring = Array.from({ length: 6 }, (_, i) => {
      const a = angle + (i * Math.PI) / 3;
      const z = Math.cos(a);
      const scale = r / (1 + z * 0.23);
      return [Math.sin(a) * scale, z * scale * 0.36, z] as const;
    });
    ring.forEach(([x, y, z], i) => {
      const [nx, ny] = ring[(i + 1) % ring.length]!;
      for (const pole of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, r * pole);
        ctx.lineTo(x, y);
        ctx.lineTo(nx, ny);
        ctx.closePath();
        ctx.globalAlpha = z > 0 ? 0.16 : 0.64;
        ctx.stroke();
        ctx.fillStyle = color + "12";
        ctx.fill();
      }
      ctx.fillStyle = "#efffff";
      ctx.fillRect(x - 4, y - 4, 8, 8);
    });
    ctx.globalAlpha = 0.84;
    ctx.setLineDash([3, 9, 3, 9, 80, 20]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 18, angle, angle + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function Relay({ run, paused }: { run: Run; paused: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const open = jobAt(run).door;
  useEffect(() => {
    if (paused) return;
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let id = 0,
      previous = -Infinity;
    const animate = (ms: number) => {
      if (ms - previous > 32) {
        draw(ctx, ms * 0.00055, open);
        previous = ms;
      }
      if (!motion.matches) id = requestAnimationFrame(animate);
    };
    const start = () => {
      cancelAnimationFrame(id);
      animate(performance.now());
    };
    start();
    motion.addEventListener("change", start);
    return () => {
      motion.removeEventListener("change", start);
      cancelAnimationFrame(id);
    };
  }, [open, paused]);
  return (
    <div
      aria-hidden="true"
      className="nr-relay"
      data-state={open ? "open" : run.controlled ? "owned" : "locked"}
    >
      <canvas width="640" height="640" ref={canvas} />
      {open ? <LockKeyholeOpen /> : <LockKeyhole />}
    </div>
  );
}

export function Fracture() {
  return (
    <div className="nr-fracture" aria-hidden="true">
      {Array.from({ length: 24 }, (_, i) => {
        const point = (a: number) => 50 + 100 * Math.cos(a) + "% " + (50 + 100 * Math.sin(a)) + "%";
        const a = (i * Math.PI) / 12;
        return (
          <i
            key={i}
            style={{
              clipPath: "polygon(50% 50%," + point(a) + "," + point(a + Math.PI / 12) + ")",
              transform:
                "translate(" +
                Math.cos(a) * 140 +
                "%," +
                Math.sin(a) * 120 +
                "%) rotate(" +
                i * 11 +
                "deg)",
            }}
          />
        );
      })}
      <strong>ICE shattered</strong>
    </div>
  );
}
