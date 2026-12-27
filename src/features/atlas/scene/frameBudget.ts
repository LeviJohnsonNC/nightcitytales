import type { Quality } from "../mapSettings";
import type { Frame } from "./camera";

type Level = "high" | "full" | "balanced" | "saver" | "still";
const budgets: Record<Level, number> = {
  high: 3_700_000,
  full: 2_600_000,
  balanced: 1_350_000,
  saver: 700_000,
  still: 520_000,
};
const lower: Record<Level, Level> = {
  high: "full",
  full: "balanced",
  balanced: "saver",
  saver: "still",
  still: "still",
};

/** Time the presented frames, not individual GL calls (which only enqueue work).
 * Step down on sustained load. Never freeze a player input or a timed trip. */
export function frameBudget(quality: Quality, compact: boolean) {
  const initial = quality === "auto" ? (compact ? "balanced" : "full") : quality;
  let level: Level = initial;
  let slow = 0,
    fast = 0,
    restored = false;
  return {
    quality,
    compact,
    interval(driving: boolean) {
      if (level === "saver" || level === "still") return 39;
      return driving ? 15 : 31;
    },
    ambient: () => level !== "still",
    sample(interval: number) {
      if (interval > (level === "high" ? 82 : level === "saver" ? 79 : 57)) {
        fast = 0;
        if (++slow >= 6) {
          level = lower[level];
          slow = 0;
        }
      } else {
        slow = Math.max(0, slow - 1);
        // One recovery attempt per view avoids quality oscillation.
        fast = interval > 0 && interval < 39 ? fast + 1 : 0;
        if (
          quality === "auto" &&
          level === "balanced" &&
          initial === "full" &&
          fast >= 120 &&
          !restored
        ) {
          level = "full";
          restored = true;
        }
      }
    },
    target({ width, height }: Frame) {
      const scale = Math.min(
        Math.sqrt(budgets[level] / (width * height)),
        level === "high" ? 2.25 : width < 640 ? 2 : 1.65,
        4096 / Math.max(width, height),
      );
      return {
        level,
        width: Math.max(1, Math.round(width * scale)),
        height: Math.max(1, Math.round(height * scale)),
        mirrors: level === "full" || level === "high",
        details: level !== "saver" && level !== "still",
      };
    },
  };
}
