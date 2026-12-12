import { useEffect, useState } from "react";

/** Opt-in diagnostics for the public reviewer. All data stays on this page.
 * Marks are relative to navigation. Durations describe overlapping stages. */
function timingLine() {
  const attempts = performance.getEntriesByName("courtyard-start");
  const start = attempts.at(-1)?.startTime;
  if (start === undefined) return "Waiting for board";
  const current = (name: string) => {
    const entry = performance.getEntriesByName(name).at(-1);
    return entry && entry.startTime >= start ? entry : undefined;
  };
  const ms = (n?: number) => (n === undefined ? "…" : Math.round(n) + " ms");
  const display = current("courtyard-start-to-display");
  const canvas = document.querySelector<HTMLCanvasElement>(".courtyard-canvas canvas");
  return [
    "From navigation",
    "diagram " + ms(current("courtyard-diagram")?.startTime),
    "art " + ms(display && start + display.duration),
    "Build " + attempts.length,
    "assets " + ms(current("courtyard-assets")?.duration),
    "atlases " + ms(current("courtyard-atlases")?.duration),
    "environment " + ms(current("courtyard-environment")?.duration),
    "reflections " + ms(current("ground-reflection-render")?.duration),
    "total " + ms(display?.duration),
    innerWidth + " × " + innerHeight + " @ " + devicePixelRatio,
    canvas && "canvas " + canvas.width + " × " + canvas.height,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function SceneTimings() {
  const [line, setLine] = useState("");
  useEffect(() => {
    const refresh = () => setLine(timingLine());
    refresh();
    const observer = new PerformanceObserver(refresh);
    observer.observe({ entryTypes: ["mark", "measure"] });
    window.addEventListener("resize", refresh);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", refresh);
    };
  }, []);
  return (
    <p className="scene-review-summary" aria-label="Scene timings">
      {line}
    </p>
  );
}
