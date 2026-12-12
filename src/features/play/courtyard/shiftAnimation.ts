import type { ShiftLook } from "../lastCallAppearance";
import type { CharacterPose } from "./characterAnimation";

// The base hostile atlas uses rows 2 and 3 for all four directions. Reuse
// the otherwise unused first pair for the enforcer, and append the lookout.
// Rows 2 and 3 stay intact for all other combatants, including Backup.
export function shiftFrame(frame: number, look?: ShiftLook) {
  if (look?.id === "enforcer") return frame - 16;
  if (look?.id === "lookout") return frame + 16;
  return frame;
}

// The first six cells belong to ordinary bystanders. The crew's three
// resting poses each are followed by two rows per person for their stride.
export const RUN_START = 15;
export const RUN_FRAMES = 6;
export const STEP_MS = 85;

export function crewFrame(index: number, pose: CharacterPose, signaled: boolean, elapsed: number) {
  if (pose === "walk")
    return RUN_START + index * RUN_FRAMES + (Math.floor(elapsed / STEP_MS) % RUN_FRAMES);
  const prone = pose === "dead" || pose === "fall";
  return 6 + index * 3 + (prone ? 2 : signaled ? 0 : 1);
}
