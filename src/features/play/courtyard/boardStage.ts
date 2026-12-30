/** What runs the board.
 *
 * Each frame a stage says where people are, what is still standing and where the camera is,
 * and it can draw on the floor and over everybody's heads. It brings its own pictures of
 * people too, drawn afresh for every frame on a canvas of its own (`StageFrame.sheet`). The
 * room, its light, the sorting and the way a thing in front of somebody fades stay the
 * board's. */
import type { SoleContact } from "../people/lightReach";
import type Phaser from "phaser";
import type { CoverDamage, Point } from "@/engine";

/** Where on the sheet somebody is, and where in that their feet are, in pixels. */
export type StagePatch = {
  x: number;
  y: number;
  width: number;
  height: number;
  footX: number;
  footY: number;
  /** Drawn this much smaller than the rest of the sheet, where nobody would see. */
  fine?: number;
};
export type StagePerson = {
  /** Where their feet are, in metres. */
  at: Point;
  /** Nothing at all while they are out of the picture. */
  patch: StagePatch | null;
  alpha?: number;
  /** An afterimage: light where they were, instead of them. */
  echo?: boolean;
  /** Out cold: no shadow thrown by the lamps. */
  lying?: boolean;
  /** Something of theirs on the floor beside them, by whose it is: it sorts as they do. */
  of?: string;
  /** How far off the floor the lowest of them is, in metres. */
  up?: number;
  soles?: readonly SoleContact[];
  /** Their shadow on the floor, drawn as they are, and how dark it is. */
  shade?: { patch: StagePatch; alpha: number };
};
export type StageFrame = {
  /** Ease secondary lighting when a fight consistently misses its frame budget. */
  lean?: boolean;
  /** Lower only the backing canvas resolution. The camera and HUD use CSS pixels. */
  compact?: boolean;
  /** Presentation clock and gain for rain, light sweeps and haze during action. */
  airTime?: number;
  airLevel?: number;
  burst?: import("./flashBounce").Burst | null;
  /** The performer the close camera is following. Ease any foreground
   * obstruction while they are being watched. */
  subject?: string;
  people: Record<string, StagePerson>;
  cover: CoverDamage;
  /** The middle of the picture, in the board's own units, how close, and how far tipped. */
  camera: { x: number; y: number; zoom: number; roll?: number };
  /** A fresh sheet to upload, or null while holding an idle pose or in a close-up. */
  sheet: HTMLCanvasElement | null;
  /** How many of that particular sheet's pixels are a metre of height. */
  metre: number;
};
/** The light somebody stands in, as shares of red, green and blue: at the feet, at the head. */
export type StageLight = {
  source?: { way: readonly [number, number, number]; color: readonly [number, number, number] };
  low: readonly [number, number, number];
  high: readonly [number, number, number];
};
export type StageBoard = {
  scene: Phaser.Scene;
  /** Optional broken highlights for flashes on a glossy floor. */
  glints?: string;
  /** Where the floor's own drawing goes, and what is drawn over everybody. */
  depth: { floor: number; over: number };
  light: (at: Point) => StageLight;
  /** Height of the shadow cast by cover in a passing flash. */
  shadowHeight?: (from: Point & { z: number }, at: Point) => number;
  /** Which way shadows fall there, in metres across the floor for each metre up, and how
   * dark. Nothing where no lamp is strong enough to throw one. */
  shadow: (at: Point) => { x: number; y: number; alpha: number } | null;
  /** Where in the order things are drawn in something on the floor there belongs: in front of
   * whatever is behind it or under it, and behind the rest. */
  depthAt: (at: Point) => number;
  /** The picture of something standing about, by the id of the cover it is, for whatever
   * comes off it. */
  pictureOf: (coverId: string) => Phaser.GameObjects.Image | null;
};
export type Stage = {
  begin: (board: StageBoard) => void;
  resetClock?: () => void;
  /** `ratio` is how many real pixels of the screen there are to one of `size`. */
  frame: (now: number, size: { width: number; height: number }, ratio: number) => StageFrame;
};
