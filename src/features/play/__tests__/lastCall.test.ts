import { describe, it, expect } from "vitest";
import {
  LAST_CALL_SITES,
  LAST_CALL_CREW,
  lastCallId,
  lastCallMission,
  composeEvacuation,
  onSquare,
  readSceneManifest,
  evacuationPath,
  signalIntent,
  signalRefusal,
  missionPayout,
  WAREHOUSE_MANIFEST,
  type Signal,
} from "@/engine";
import { wireOfferFor } from "@/features/life/hookOffer";
import { scenicTheme } from "../courtyard/scenicPresentation";

describe.each(LAST_CALL_SITES)("Last Call · $name", (site) => {
  it("posts the same authored Job and quoted fee through the ordinary wire until offered", () => {
    const seed = 6 + LAST_CALL_SITES.indexOf(site) * 8;
    const offer = (n: number, available: boolean) =>
      wireOfferFor(n, null, {}, undefined, true, available);
    expect(offer(seed, true).missionId).toBe(lastCallId(site));
    expect(missionPayout(lastCallMission(site))).toMatchObject({ upfront: 0, onCompletion: 1000 });
    expect(offer(seed, false).missionId).not.toBe(lastCallId(site));
    expect(offer(4, true).missionId).toBe(WAREHOUSE_MANIFEST.id);
  });
  it("freezes two distinct reachable pickups, three people and a real relay on the scenic floor", () => {
    for (const seed of ["marquee", "closing", "dawn"]) {
      const scene = composeEvacuation(seed, "north_heywood", site);
      const arena = scene.layout.arena;
      const context = scene.context!;
      const layout = context.evacuation!;
      expect(scenicTheme(arena)).toBe("composed");
      expect(arena.environment!.recipe).toBe(site.recipe);
      expect(layout.exits.map((e) => e.label)).toEqual(site.exits);
      const [first, second] = layout.exits;
      expect(first!.squares.some((p) => onSquare(second!.squares, p))).toBe(false);
      const people = scene.actors.filter((a) => a.side === "neutral");
      expect(people.map((a) => a.name).sort()).toEqual(LAST_CALL_CREW.map((c) => c.name).sort());
      expect(
        new Set(
          [arena.playerStart, ...scene.actors.map((a) => a.position)].map((p) => p.x + "," + p.y),
        ).size,
      ).toBe(6);
      expect(
        readSceneManifest(JSON.parse(JSON.stringify({ version: 1, scene }))).context?.evacuation,
      ).toEqual(layout);
      for (const person of people) {
        const from = person.position;
        const route = (signal: Signal, occupied: (typeof from)[] = []) =>
          evacuationPath({
            arena,
            layout,
            signal,
            from,
            occupied,
            cover: {},
            hostiles: [],
            allowance: 5,
          });
        const a = route("primary")!,
          b = route("secondary")!,
          split = route("split")!;
        expect(a.label).toBe(site.exits[0]);
        expect(b.label).toBe(site.exits[1]);
        expect(split.cost).toBe(Math.min(a.cost, b.cost));
        expect(split.cost).toBeGreaterThan(0);
        expect(split.path[0]).toEqual(from);
        expect(split.path.at(-1)).toEqual(split.stop);
        expect(route("primary", first!.squares)).toBeNull();
        expect(route("split", first!.squares)?.label).toBe(site.exits[1]);
        expect(route("split", [...first!.squares, ...second!.squares])).toBeNull();
      }
      expect(signalIntent(layout, "I send the crew to " + site.exits[1] + ".")).toBe("secondary");
      expect(signalIntent(layout, "split the crew")).toBe("split");
      expect(signalIntent(layout, "send the crew to nowhere")).toBeNull();
      expect(signalRefusal(layout, arena.playerStart, undefined, "split", true, true)).toMatch(
        /Reach/,
      );
      expect(signalRefusal(layout, layout.controls[0]!, undefined, "split", true, true)).toBeNull();
      first!.squares[0] = arena.playerStart;
      expect(() => readSceneManifest({ version: 1, scene })).toThrow(/evacuation/);
    }
  });
});
