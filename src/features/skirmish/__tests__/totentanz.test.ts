import { describe, expect, it, vi } from "vitest";
import { coverDestroyed, seededRng } from "@/engine";
import { act, startSkirmish } from "@/engine/skirmish";
import { stagePower } from "@/features/play/courtyard/clubLighting";
import { PLACE_LOOKS } from "@/features/play/courtyard/placeLook";
import { signaturesFor } from "@/features/play/courtyard/roomSignatures";
import type { SkirmishSound } from "../sound/skirmishSound";
import { thingName } from "../roomModel";
import { Director } from "../stage/director";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "music.mp3" } }));

describe("Totentanz", () => {
  it.each([
    ["club", "lighting rack"],
    ["tower", "server rack"],
  ] as const)("names the rack in %s", (setup, label) => {
    const state = startSkirmish(setup, seededRng(5), "solo");
    const rack = state.arena.environment!.props.find((p) => p.art === "server")!;
    expect(thingName(state, rack.coverId)).toBe(label);
  });

  it("keeps the sign on solid wall and can lose either optional image", () => {
    const { arena } = startSkirmish("club", seededRng(5), "solo");
    const image = {} as HTMLImageElement;
    const signs = (totentanz?: HTMLImageElement, windows?: HTMLImageElement) =>
      signaturesFor(arena, PLACE_LOOKS["d4"], (p) => p, 30, {
        ...(totentanz && { totentanz }),
        ...(windows && { windows }),
      });
    expect(signs()).toHaveLength(0);
    expect(signs(image)).toHaveLength(1);
    const both = signs(image, image);
    expect(both).toHaveLength(2);
    for (const { rect } of both) {
      const west = rect.width < rect.height;
      const start = west ? rect.y : rect.x;
      const end = start + (west ? rect.height : rect.width);
      const walls = arena.environment!.structures.filter((s) => s.style === "interior-wall");
      for (let at = start; at < end; at += 0.1) {
        const backed = walls.some(({ rect: r }) =>
          west
            ? Math.abs(r.x + r.width - rect.x) < 0.1 && r.y <= at && at <= r.y + r.height
            : Math.abs(r.y - rect.y) < 0.1 && r.x <= at && at <= r.x + r.width,
        );
        expect(backed).toBe(true);
      }
    }
  });

  it.each(["normal", "hurried", "calm"])(
    "cuts the rig on the actual break and lands the saved hit in %s playback",
    async (mode) => {
      const rng = seededRng(5);
      const initial = startSkirmish("club", rng, "solo");
      const moved = act(initial, { kind: "move", to: { col: 6, row: 6 } }, rng).state;
      const before = act(moved, { kind: "end" }, rng).state;
      const id = before.arena.environment!.props.find((p) => p.art === "server")!.coverId;
      const piece = before.arena.cover!.find((c) => c.id === id)!;
      const power = (s: typeof before) =>
        stagePower([id], new Set(coverDestroyed(piece, s.cover) ? [id] : []));
      const { state: after, events } = act(before, { kind: "wreck", coverId: id }, rng);
      const shock = events.find((e) => e.type === "spark")!;
      expect(shock.hurt).toHaveLength(1);
      const hit = shock.hurt[0]!;
      const sounds: string[] = [];
      const director = new Director(
        before,
        () => null,
        { play: (name: string) => sounds.push(name) } as unknown as SkirmishSound,
        () => mode === "calm",
      );
      director.hurried = mode === "hurried";
      expect(power(director.told)).toBe(true);
      let done = false;
      const playback = director.play(events, after).then(() => {
        done = true;
      });
      let now = performance.now();
      const changes = [true];
      for (let i = 0; i < 300 && !done; i++) {
        director.frame((now += 40), { width: 1200, height: 800 });
        const on = power(director.told);
        if (on !== changes.at(-1)) changes.push(on);
        if (sounds.includes("current")) expect(on).toBe(false);
        await Promise.resolve();
      }
      expect(done).toBe(true);
      await playback;
      expect(changes).toEqual([true, false]);
      expect(sounds.filter((s) => s === "current" || s === "tick")).toEqual(["tick", "current"]);
      expect(director.told.fighters[hit.id]!.hp).toBe(hit.hp);
      expect(director.told.cover).toEqual(after.cover);
      expect(power(after)).toBe(false);
    },
  );
});
