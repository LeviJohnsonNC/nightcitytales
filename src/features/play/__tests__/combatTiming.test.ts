import { expect, it, vi } from "vitest";
import { combatTiming } from "../combatTiming";

it("times committed exchanges only, including multiple saves and skipped playback", () => {
  const timing = combatTiming();
  const entries = (label: string) => performance.getEntriesByName("nct-combat-" + label);
  timing.start("Quick");
  timing.ready();
  expect(entries("total")).toHaveLength(0);
  timing.save();
  timing.paint();
  const first = entries("first-beat")[0]!;
  timing.save();
  timing.paint();
  timing.ready();
  timing.ready();
  expect(entries("first-beat")[0]).toBe(first);
  expect(entries("last-beat")[0]!.startTime).toBeGreaterThanOrEqual(first.startTime);
  expect(entries("total")).toHaveLength(1);
  expect(entries("save-to-ready")[0]?.startTime).toBe(entries("last-save")[0]?.startTime);
  timing.start("Instant");
  timing.save();
  timing.ready();
  expect(entries("first-beat")).toHaveLength(0);
  expect(entries("total")).toHaveLength(1);
  timing.start("Full");
  timing.cancel();
  timing.save();
  timing.ready();
  expect(entries("total")).toHaveLength(0);
});

it("measures Instant presentation separately while refresh still owns the controls", async () => {
  const timing = combatTiming();
  const entries = (label: string) => performance.getEntriesByName("nct-combat-" + label);
  timing.start("Instant");
  timing.save();
  expect(entries("last-save")[0]!.startTime).toBe(entries("saved")[0]!.startTime);
  let release!: () => void;
  const refresh = timing.refresh(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  );
  timing.presented();
  expect(entries("presentation-complete")).toHaveLength(1);
  expect(entries("presentation")).toHaveLength(0);
  expect(entries("first-beat")).toHaveLength(0);
  expect(entries("refresh-start")).toHaveLength(1);
  expect(entries("refresh-end")).toHaveLength(0);
  expect(entries("ready")).toHaveLength(0);
  release();
  await refresh;
  timing.ready();
  expect(entries("presentation")).toHaveLength(1);
  expect(entries("refresh-end")).toHaveLength(1);
  expect(entries("refresh")).toHaveLength(1);
  expect(entries("total")).toHaveLength(1);
});

it("publishes one presentation measure spanning the first save through the final saved batch", () => {
  const timing = combatTiming();
  const measure = vi.spyOn(performance, "measure");
  try {
    timing.start("Instant");
    timing.save();
    timing.presented();
    timing.save();
    timing.presented();
    timing.presented();
    timing.ready();
    timing.ready();
    expect(measure.mock.calls.filter(([name]) => name === "nct-combat-presentation")).toEqual([
      ["nct-combat-presentation", "nct-combat-saved", "nct-combat-presentation-complete"],
    ]);
    const entry = (label: string) => performance.getEntriesByName("nct-combat-" + label)[0]!;
    expect(entry("presentation-complete").startTime).toBeGreaterThanOrEqual(
      entry("last-save").startTime,
    );
    expect(entry("presentation").startTime + entry("presentation").duration).toBeCloseTo(
      entry("presentation-complete").startTime,
    );
  } finally {
    measure.mockRestore();
  }
});

it("preserves errors and does not leak a late refresh into another turn", async () => {
  const timing = combatTiming();
  timing.start("Full");
  timing.save();
  const old = timing.refresh(async () => {
    throw new Error("reload failed");
  });
  timing.start("Quick");
  await expect(old).rejects.toThrow("reload failed");
  expect(performance.getEntriesByName("nct-combat-refresh-end")).toHaveLength(0);
  timing.save();
  expect(await timing.refresh(async () => 42)).toBe(42);
});
