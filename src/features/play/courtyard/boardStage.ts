/** Somebody else running the board.
 *
 * Ordinarily the board works out for itself where everybody stands and how, from the saved
 * fight and one beat of playback. A stage takes that over: each frame it says where people
 * are, how they are drawn, what is still standing and where the camera is, and it can draw
 * on the floor and over everybody's heads. The room, its light, the sorting and the way a
 * thing in front of somebody fades stay the board's. */
import type Phaser from "phaser";
import type { CoverDamage, Point } from "@/engine";
import type { Figure } from "../people/peopleAtlas";
import type { PoseName } from "../people/peopleSheet";
import type { Facing } from "./characterAnimation";

export type StagePerson = {
  /** Which of the figures the board was given (`StageCast`). */
  figure: string;
  /** Where their feet are, in metres. */
  at: Point;
  facing: Facing;
  pose: PoseName;
  /** Knocked or leaning this far off their feet, in metres of screen. */
  shift?: Point;
  angle?: number;
  alpha?: number;
  /** Lit white, for the instant they are hit. */
  flash?: boolean;
  /** An afterimage: light where they were, instead of them. */
  echo?: boolean;
  /** Out cold: no shadow thrown by the lamps. */
  lying?: boolean;
};
export type StageFrame = {
  people: Record<string, StagePerson>;
  cover: CoverDamage;
  /** The middle of the picture, in the board's own units, and how close. */
  camera: { x: number; y: number; zoom: number };
};
export type StageBoard = {
  scene: Phaser.Scene;
  /** Where the floor's own drawing goes, and what is drawn over everybody. */
  depth: { floor: number; over: number };
  /** Whether a prop is drawn at night, so that a flash can light the room. */
  dark: boolean;
};
export type Stage = {
  begin: (board: StageBoard) => void;
  frame: (now: number, size: { width: number; height: number }) => StageFrame;
};
/** Everybody's drawings, by the name a frame calls them. */
export type StageCast = Map<string, Figure>;
