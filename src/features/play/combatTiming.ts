import type { PlaybackPace } from "./combatPlayback";

// Browser User Timing only. No content, IDs, network, timers or writes.
// Publication is the first point at which a committed snapshot is visible
// to the presentation layer. A turn may publish several saved batches.
export function combatTiming() {
  let active = false;
  let generation = 0;
  let refreshing = 0;
  let saved = false;
  let presented = false;
  let firstBeat = false;
  let pace: PlaybackPace = "Quick";
  const phases = [
    "input",
    "saved",
    "last-save",
    "first-beat",
    "last-beat",
    "presentation-complete",
    "refresh-start",
    "refresh-end",
    "ready",
  ];
  const name = (label: string) => "nct-combat-" + label;
  function mark(label: string, startTime = performance.now()) {
    performance.clearMarks(name(label));
    performance.mark(name(label), { startTime, detail: { pace } });
  }
  return {
    start(value: PlaybackPace) {
      active = false;
      generation++;
      refreshing = 0;
      if (typeof performance?.mark !== "function") return;
      try {
        for (const phase of phases) performance.clearMarks(name(phase));
        for (const label of ["input-to-save", "save-to-ready", "presentation", "refresh", "total"])
          performance.clearMeasures(name(label));
        pace = value;
        saved = false;
        firstBeat = false;
        mark("input");
        active = true;
      } catch {
        /* Diagnostics must never block a turn. */
      }
    },
    save() {
      if (!active) return;
      try {
        // One publication has one timestamp. Two reads here can otherwise
        // make presentation longer than save-to-ready for a single save.
        const at = performance.now();
        if (!saved) mark("saved", at);
        saved = true;
        presented = false;
        mark("last-save", at);
      } catch {
        active = false;
      }
    },
    paint() {
      if (!active || !saved) return;
      try {
        if (!firstBeat) mark("first-beat");
        firstBeat = true;
        mark("last-beat");
      } catch {
        active = false;
      }
    },
    presented() {
      if (!active || !saved || presented) return;
      try {
        mark("presentation-complete");
        presented = true;
      } catch {
        /* External tools can clear marks mid-turn. */
      }
    },
    async refresh<T>(load: () => Promise<T>): Promise<T> {
      if (!active || !saved) return load();
      const turn = generation;
      if (refreshing++ === 0) {
        try {
          mark("refresh-start");
        } catch {
          /* Keep loading. */
        }
      }
      try {
        return await load();
      } finally {
        if (active && turn === generation && --refreshing === 0) {
          try {
            mark("refresh-end");
            performance.clearMeasures(name("refresh"));
            performance.measure(name("refresh"), name("refresh-start"), name("refresh-end"));
          } catch {
            /* Preserve the original result or error. */
          }
        }
      }
    },
    ready() {
      if (!active || !saved) return;
      active = false;
      try {
        mark("ready");
        // Instant can present several saved batches in one input. Clearing
        // an earlier measure doesn't retract it from PerformanceObserver.
        // Publish once, ending at layout even when refresh finished later.
        if (presented)
          performance.measure(name("presentation"), name("saved"), name("presentation-complete"));
        performance.measure(name("input-to-save"), name("input"), name("saved"));
        performance.measure(name("save-to-ready"), name("last-save"), name("ready"));
        performance.measure(name("total"), name("input"), name("ready"));
      } catch {
        /* Missing or externally cleared marks are harmless. */
      }
    },
    cancel() {
      active = false;
    },
  };
}
