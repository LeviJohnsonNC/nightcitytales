import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { length, prepare, start, type Lead, type Shot } from "./rehearsal";
import "./study.css";

const shots = {
  koa: {
    title: "Koa",
    detail: "Resting posture and wrist check",
    cues: [
      ["Rest", 0],
      ["Lift", 123],
      ["Cuff", 164],
      ["Release", 259],
      ["Glance", 411],
    ],
  },
  echo: {
    title: "Echo",
    detail: "Carry, raise and recovery",
    cues: [
      ["Carry", 0],
      ["Raise", 53],
      ["Aim", 79],
      ["Recoil", 93],
      ["Lower", 143],
    ],
  },
  ember: {
    title: "Ember",
    detail: "“Look me in the eye.”",
    cues: [
      ["Look up", 9],
      ["Challenge", 90],
      ["Hold", 148],
      ["Read", 172],
      ["Release", 237],
    ],
  },
} as const;

export default function Study({ lead }: { lead: Lead }) {
  const { title, detail, cues } = shots[lead];
  const duration = length[lead];
  const playingAt = useRef(0);
  const [shot, setShot] = useState<Shot>({ frame: 0, angle: start[lead], wide: false });
  const [playing, play] = useState(false);
  const [rate, setRate] = useState(1);
  const [view, setView] = useState<"Before" | "Both" | "After">("Both");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const original = useRef<HTMLDivElement>(null),
    pilot = useRef<HTMLDivElement>(null);
  const draw = useRef<((shot: Shot) => void) | null>(null);
  const fit = lead === "koa" ? 0.9 : lead === "echo" ? 1.24 : 1.42;
  const enabled = status === "ready";

  useEffect(() => {
    const hosts = [original.current!, pilot.current!];
    let closed = false;
    const failed = () => {
      if (!closed) {
        play(false);
        setStatus("error");
      }
    };
    const lean = window.innerWidth < 760;
    const width = Math.round(
      Math.min(
        lean ? 680 : 1152,
        Math.max(lean ? Math.min(480, window.innerWidth - 28) : 280, hosts[0]!.clientWidth) *
          Math.min(2, window.devicePixelRatio),
      ),
    );
    const canvas = (host: HTMLDivElement) => {
      const el = document.createElement("canvas");
      el.width = width;
      el.height = Math.round(width / fit);
      el.setAttribute("aria-hidden", "true");
      el.addEventListener("webglcontextlost", failed);
      host.append(el);
      return el;
    };
    const pair: [HTMLCanvasElement, HTMLCanvasElement] = [canvas(hosts[0]!), canvas(hosts[1]!)];
    const frame = requestAnimationFrame(() => {
      prepare(lead, pair, lean)
        .then((paint) => {
          if (closed) return;
          draw.current = paint;
          setStatus("ready");
        })
        .catch(failed);
    });
    return () => {
      closed = true;
      cancelAnimationFrame(frame);
      draw.current = null;
      for (const el of pair) {
        el.removeEventListener("webglcontextlost", failed);
        el.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
        el.remove();
      }
    };
  }, [lead, fit]);

  useEffect(() => {
    if (!enabled) return;
    try {
      draw.current?.(shot);
    } catch {
      play(false);
      setStatus("error");
    }
  }, [enabled, shot]);

  useEffect(() => {
    if (!playing) return;
    const when = performance.now(),
      base = playingAt.current;
    let previous = -1,
      id = 0;
    const tick = (now: number) => {
      // Draw both views at most 30 times a second. A single missed
      // callback must not slow the clip or lose time at 50 Hz.
      const elapsed = Math.max(0, now - when);
      const sample = Math.floor(elapsed * 0.03);
      if (sample !== previous) {
        previous = sample;
        const frame = Math.floor(base + sample * 2 * rate) % duration;
        playingAt.current = frame;
        setShot((prev) => (prev.frame === frame ? prev : { ...prev, frame }));
      }
      id = requestAnimationFrame(tick);
    };
    const background = () => {
      if (document.hidden) play(false);
    };
    document.addEventListener("visibilitychange", background);
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("visibilitychange", background);
    };
  }, [duration, playing, rate]);

  const seek = (time: number) => {
    play(false);
    const frame = Math.min(duration - 1, Math.max(0, time));
    playingAt.current = frame;
    setShot((prev) => ({ ...prev, frame }));
  };
  return (
    <main className="take-study">
      <div className="take-inner" style={{ maxWidth: lead === "koa" ? 904 : 1112 }}>
        <header>
          <div>
            <p className="take-kicker">
              Night City Tales <span>/</span> Performance study
            </p>
            <h1>{title}</h1>
            <p>{detail}</p>
          </div>
          <nav aria-label="Characters">
            {(["koa", "echo", "ember"] as const).map((id) => (
              <a
                key={id}
                href={`?performance=${id}`}
                aria-current={id === lead ? "page" : undefined}
              >
                {shots[id].title}
              </a>
            ))}
          </nav>
        </header>
        <div className="take-switch" role="group" aria-label="Comparison view">
          {(["Before", "Both", "After"] as const).map((label) => (
            <button key={label} aria-pressed={view === label} onClick={() => setView(label)}>
              {label}
            </button>
          ))}
        </div>
        <section aria-label="Same camera and clock" className="take-pair" data-view={view}>
          {(["Before", "After"] as const).map((label, i) => (
            <figure key={label} hidden={view !== "Both" && view !== label}>
              <figcaption>{label}</figcaption>
              <div
                className="take-canvas"
                style={{ aspectRatio: fit }}
                ref={i ? pilot : original}
              />
            </figure>
          ))}
          {!enabled && (
            <div role="status">
              {status === "loading" ? (
                "Preparing both takes…"
              ) : (
                <>
                  The 3D view is unavailable.{" "}
                  <button onClick={() => location.reload()}>Try again</button>
                </>
              )}
            </div>
          )}
        </section>
        <fieldset disabled={!enabled} aria-label="Playback controls">
          <div className="take-transport">
            <button
              className="take-play"
              aria-label={playing ? "Pause" : "Play"}
              onClick={() => play(!playing)}
            >
              {playing ? (
                <Pause size={18} fill="currentColor" />
              ) : (
                <Play size={18} fill="currentColor" />
              )}
            </button>
            <button aria-label="Previous frame" onClick={() => seek(shot.frame - 1)}>
              <ChevronLeft size={18} />
            </button>
            <button aria-label="Next frame" onClick={() => seek(shot.frame + 1)}>
              <ChevronRight size={18} />
            </button>
            <output>{(shot.frame / 60).toFixed(2)} s</output>
            <input
              type="range"
              aria-label="Playback position"
              min={0}
              max={duration - 1}
              value={shot.frame}
              onChange={(e) => seek(e.currentTarget.valueAsNumber)}
            />
            {[0.5, 1].map((speed) => (
              <button key={speed} aria-pressed={speed === rate} onClick={() => setRate(speed)}>
                {speed}×
              </button>
            ))}
          </div>
          <div className="take-cues">
            {cues.map(([label, frame]) => (
              <button key={label} aria-pressed={shot.frame === frame} onClick={() => seek(frame)}>
                {label}
              </button>
            ))}
          </div>
          {lead !== "ember" && (
            <div className="take-lens">
              <label>
                Angle <output>{shot.angle}°</output>
                <input
                  aria-label="Camera angle"
                  type="range"
                  min={-180}
                  max={180}
                  value={shot.angle}
                  onChange={(e) => setShot({ ...shot, angle: e.currentTarget.valueAsNumber })}
                />
              </label>
              <button
                aria-pressed={shot.wide}
                onClick={() => setShot({ ...shot, wide: !shot.wide })}
              >
                Full body
              </button>
              <button onClick={() => setShot({ ...shot, angle: start[lead], wide: false })}>
                Reset view
              </button>
            </div>
          )}
        </fieldset>
        {lead === "ember" && (
          <nav aria-label="Play the full scene" className="take-scene">
            <a href="?standoff=totentanz">Original scene</a>
            <a href="?standoff=totentanz&performance=ember">New performance</a>
          </nav>
        )}
      </div>
    </main>
  );
}
