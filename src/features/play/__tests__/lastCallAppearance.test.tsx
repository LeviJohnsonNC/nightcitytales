import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { composeEvacuation, LAST_CALL_SITES } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { CombatPortrait } from "../CombatPortrait";
import { ShiftDiagram } from "../ShiftCharacter";
import { layoutMarkers, markerFor, markerSize } from "../actorMarkers";
import { animationCell, poseFor } from "../courtyard/characterAnimation";
import { crewFrame, shiftFrame, STEP_MS } from "../courtyard/shiftAnimation";
import { crewColors } from "../crewAppearance";
import { shiftLook, enforcer, lookout, shiftCrew } from "../lastCallAppearance";

const hostile = { side: "hostile", isPlayer: false } as const;

it.each(LAST_CALL_SITES)("binds all six looks to saved identities in $name", (site) => {
  const live = sceneReviewEncounter(composeEvacuation("closing", "north_heywood", site));
  const looks = live.state.order.map((id) =>
    shiftLook(!!live.sceneContext?.evacuation, live.state.combatants[id]!, live.data[id]!.key),
  );
  expect(new Set(looks.map((look) => look?.id))).toEqual(
    new Set(["runner", "enforcer", "lookout", "ren", "kit", "val"]),
  );
  for (const look of looks) {
    const portrait = renderToStaticMarkup(<CombatPortrait name="Unknown" look={look} />);
    const figure = renderToStaticMarkup(<ShiftDiagram look={look!} />);
    expect(portrait).toContain(`data-shift="${look!.id}"`);
    expect(figure).toContain(`data-shift="${look!.id}"`);
    for (const [, path] of look!.head) {
      expect(portrait).toContain(path);
      expect(figure).toContain(path);
    }
  }
});

it("keeps uploaded portraits and refuses similar keys outside the saved scene or side", () => {
  expect(shiftLook(false, hostile, "raider_one")).toBeUndefined();
  expect(shiftLook(true, { ...hostile, side: "friendly" }, "raider_two")).toBeUndefined();
  expect(shiftLook(true, hostile, "shift_val")).toBeUndefined();
  expect(shiftLook(true, { ...hostile, side: "neutral" }, "worker_two")).toBeUndefined();
  expect(shiftLook(true, hostile, "raider_one")).toBe(enforcer);
  expect(shiftLook(true, hostile, "raider_two")).toBe(lookout);
  const runner = shiftLook(true, { isPlayer: true, side: "friendly" }, "player");
  const portrait = renderToStaticMarkup(
    <CombatPortrait name="Player" look={runner} src="/portrait.webp" />,
  );
  expect(portrait).toContain("/portrait.webp");
  expect(portrait).not.toContain("data-shift");
});

it("keeps facing and pose on separate atlas rows for each opponent and the original sheet", () => {
  const all = new Set<number>();
  for (const look of [undefined, enforcer, lookout]) {
    for (const facing of ["nw", "sw", "ne", "se"] as const) {
      for (const pose of ["aim", "fire", "hurt", "fall", "dead", "walk"] as const) {
        for (const elapsed of [0, 150, 300, 450]) {
          const cell = animationCell(facing, pose, elapsed, true);
          const frame = shiftFrame(cell.frame, look);
          expect(frame % 8).toBe(cell.frame % 8);
          expect(frame).toBeGreaterThanOrEqual(0);
          expect(frame).toBeLessThan(48);
          if (!look) expect(frame).toBe(cell.frame);
          all.add(frame);
        }
      }
    }
  }
  expect(all.size).toBe(48);
});

it("runs the crew only on their saved move and leaves skip, reduced motion and resting states intact", () => {
  const live = sceneReviewEncounter(
    composeEvacuation("closing", "north_heywood", LAST_CALL_SITES[0]!),
  );
  const actor = live.state.combatants["shift_kit"]!;
  const walk = {
    actor,
    elapsed: 100,
    movementDuration: 1000,
    reducedMotion: false,
    frame: {
      sequence: 1,
      actorId: actor.id,
      kind: "move" as const,
      live,
      text: "Move",
      path: [
        { x: 1, y: 1 },
        { x: 1, y: 3 },
      ],
    },
  };
  const frames = new Set<number>();
  shiftCrew.forEach((look, index) => {
    expect(look.color).toBe(crewColors[index]);
    expect(crewFrame(index, "aim", false, 0)).toBe(7 + index * 3);
    expect(crewFrame(index, "dead", true, 0)).toBe(8 + index * 3);
    for (let phase = 0; phase < 6; phase++) {
      const elapsed = phase * STEP_MS;
      const frame = crewFrame(index, "walk", true, elapsed);
      expect(frame).toBeGreaterThanOrEqual(15);
      expect(frame).toBeLessThan(33);
      frames.add(frame);
    }
  });
  expect(frames.size).toBe(18);
  expect(poseFor(walk)).toBe("walk");
  for (const state of [
    { ...walk, reducedMotion: true },
    { ...walk, elapsed: 1000 },
    { ...walk, frame: { ...walk.frame, animate: false } },
    { ...walk, frame: { ...walk.frame, actorId: "player" } },
  ])
    expect(crewFrame(1, poseFor(state), true, 100)).toBe(9);
});

it("uses the open space between the caption and camera without putting HP bars on faces", () => {
  const marker = markerFor(
    { ...hostile, id: "a", name: "Enforcer", hpMax: 20, hp: 20, defeated: false },
    { locked: null, hovered: null, focused: null, pointed: null },
    "",
  );
  const placed = layoutMarkers(
    [
      { id: "a", marker, x: 500, y: 40 },
      { id: "b", marker, x: 850, y: 40 },
    ],
    { width: 1100, height: 400 },
    [],
    [
      { left: 20, right: 160, top: 16, bottom: 65 },
      { left: 750, right: 1080, top: 16, bottom: 55 },
    ],
  );
  expect(placed.get("a")?.dy).toBe(0);
  expect(placed.get("b")!.y - markerSize(marker).height).toBeGreaterThan(55);
});
