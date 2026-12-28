import { expect, it, vi } from "vitest";
import { LAST_CALL_SITES } from "@/engine";
import { composeEvacuation } from "@/engine/__tests__/oldEvacuationScene";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import type { PlaybackFrame } from "../combatPlayback";
import { movementOverlay } from "../combatBoard/useMovementOverlay";
import { composedUnitMetrics } from "../courtyard/courtyardPresentation";
import { figureTints } from "../courtyard/nightLighting";
import { crewIndex, crewColors } from "../crewAppearance";

const scene = composeEvacuation(
  "closing",
  "north_heywood",
  LAST_CALL_SITES.find((site) => site.recipe === "garage")!,
);
const live = sceneReviewEncounter(scene);
const path = [
  { x: 3, y: 3 },
  { x: 7, y: 5 },
  { x: 7, y: 11 },
];
const frame: PlaybackFrame = {
  kind: "move",
  live,
  actorId: "player",
  sequence: 1,
  text: "Movement",
  path,
};
it("keeps the unit, its marker and route cutout at the same rendered foot across a corner", () => {
  const movement = movementOverlay(frame)!;
  const unit = vi.fn(),
    marker = vi.fn(),
    cutout = vi.fn();
  const node = (setAttribute: typeof unit) => ({ setAttribute }) as unknown as SVGGElement;
  movement.unit(node(unit));
  const start = movement.project(path[0]!);
  expect(unit).toHaveBeenLastCalledWith("transform", `translate(${start.x},${start.y})`);
  movement.marker(node(marker));
  movement.cutout(node(cutout));
  for (const position of [...path, { x: 10, y: 9 }]) {
    const p = movement.project(position);
    movement.draw(p);
    for (const set of [marker, unit, cutout])
      expect(set).toHaveBeenLastCalledWith("transform", `translate(${p.x},${p.y})`);
  }
  movement.unit(null);
  movement.marker(null);
  movement.cutout(null);
  vi.clearAllMocks();
  movement.draw(start);
  for (const set of [marker, unit, cutout]) expect(set).not.toHaveBeenCalled();
});
it("leaves skipped, reduced, still and empty frames at the saved position", () => {
  expect(movementOverlay({ ...frame, animate: false })).toBeNull();
  expect(movementOverlay({ ...frame, path: [] })).toBeNull();
  expect(movementOverlay({ ...frame, kind: "turn" })).toBeNull();
  expect(movementOverlay(null)).toBeNull();
});
it("caps the distant figure adjustment, returning to physical scale when focused", () => {
  const arena = scene.layout.arena;
  const metric = composedUnitMetrics(arena);
  expect(composedUnitMetrics(arena, 2)).toEqual(metric);
  expect(composedUnitMetrics(arena, 1).top).toBeCloseTo(43);
  expect(composedUnitMetrics(arena, 0.25).top).toBeCloseTo(metric.top * 1.65);
});
it("lights the jacket from the opposite side of the cast shadow and leaves the feet darker", () => {
  const shade = (x: number) => figureTints([0.3, 0.3, 0.3], undefined, 0xffffff, x);
  const [left, right, boot] = shade(0.4);
  expect(left).toBeGreaterThan(right);
  expect(boot).toBeLessThan(left);
  expect(shade(-0.4)[1]).toBe(left);
  expect(shade(0)[0]).toBe(shade(0)[1]);
});
it("maps every crew jacket to one radio colour, leaving ordinary workers alone", () => {
  const colors = scene.actors
    .filter((a) => a.side === "neutral")
    .map((a) => crewColors[crewIndex(a.id)]);
  expect(new Set(colors)).toEqual(new Set(crewColors));
  expect(crewIndex("worker_two")).toBe(-1);
});
