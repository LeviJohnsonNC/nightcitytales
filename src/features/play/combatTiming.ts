import type { PlaybackPace } from "./combatPlayback";

// Browser User Timing only. No content, IDs, network, timers or writes.
// Publication is the first point at which a committed snapshot is visible
// to the presentation layer. A turn may publish several saved batches.
export function combatTiming() {
  let active = false;
  let saved = false;
  let firstBeat = false;
  let pace: PlaybackPace = "Quick";
  const phases = ["input", "saved", "last-save", "first-beat", "last-beat", "ready"];
  const name = (label: string) => "nct-combat-" + label;
  function mark(label: string) {
    performance.clearMarks(name(label));
    performance.mark(name(label), { detail: { pace } });
  }
  return {
    start(value: PlaybackPace) {
      active = false;
      if (typeof performance?.mark !== "function") return;
      try {
        for (const phase of phases) performance.clearMarks(name(phase));
        for (const label of ["input-to-save", "save-to-ready", "total"])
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
        if (!saved) mark("saved");
        saved = true;
        mark("last-save");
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
    ready() {
      if (!active || !saved) return;
      active = false;
      try {
        mark("ready");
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
