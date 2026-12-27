import { describe, expect, it } from "vitest";
import { groundScene, type OutdoorHour } from "@/engine";
import { firstHome, buy, squareUp } from "@/engine/homeRoom";
import { lampsIn } from "@/features/home/stage/lamps";
import { cast, television } from "@/features/home/stage/television";
import { backFaces } from "@/features/play/courtyard/backWalls";
import { exposedSpans } from "@/features/play/courtyard/frontage";
import { reel } from "../billboard";
import { channels } from "../catalog";

describe("public signs", () => {
  const panels = (key: string, hour: OutdoorHour) => {
    const arena = groundScene(key, { at: "here", weather: "rain", things: [] }, hour).layout.arena;
    return backFaces(arena).flatMap((f) =>
      (f.screens ?? [])
        .filter((p) =>
          exposedSpans(f.structure, f.edge, arena.environment!.structures).some(
            ([a, b]) => a <= p.s - p.w / 2 && b >= p.s + p.w / 2,
          ),
        )
        .map((p) => ({ tall: p.h > p.w, show: reel(p.n, p.h > p.w, hour === "day")(0).show })),
    );
  };
  it("hangs both shapes in real outdoor scenes with a different mix after dark", () => {
    expect(panels("o3", "day")).toContainEqual({ tall: false, show: "vellum" });
    expect(panels("o3", "night")).toContainEqual({ tall: false, show: "ratwire" });
    expect(panels("g11", "day")).toContainEqual({ tall: true, show: "vellum" });
    expect(panels("g11", "night")).toContainEqual({ tall: true, show: "sleepwalk" });
    expect(panels("g11", "night")).toContainEqual({ tall: false, show: "vellum" });
  });
  it("defaces the hand and makes no cut to a news story or rapid sequence", () => {
    for (const tall of [true, false])
      for (const daytime of [true, false]) {
        const scene = reel(6145, tall, daytime);
        const cuts = [];
        let last = scene(0).show;
        let since = 0;
        for (let t = 0; t < 59000; t += 100) {
          const { show } = scene(t);
          if (show === last) continue;
          expect(t - since).toBeGreaterThanOrEqual(6800);
          if (last === "vellum") expect(show).toBe("ratwire");
          cuts.push(show);
          last = show;
          since = t;
        }
        expect([...new Set(cuts)].sort()).toEqual([
          "ident",
          "ratwire",
          "sleepwalk",
          "sunspit",
          "vellum",
        ]);
      }
  });
});

describe("the apartment sets", () => {
  it("tints only the powered TV lamp within its authored reach and power", () => {
    const room = { ...firstHome("studio", "p4", []), eurobucks: 9000 };
    const out = buy(room, squareUp(room, { good: "wallscreen", x: 4.5, y: 6, turn: 0 }));
    if (!out.ok) throw Error(out.reason);
    const sets = out.home.items.filter((it) => it.on && television(it.good));
    expect(sets).toHaveLength(1);
    expect(television("arcade")).toBe(false);
    const lamps = lampsIn(out.home);
    const original = structuredClone(lamps);
    const next = cast(lamps, sets, channels.vellum.glow);
    expect(next).toHaveLength(lamps.length);
    const i = next.findIndex((lamp) => lamp.item === sets[0]!.id);
    expect(i).toBeGreaterThanOrEqual(0);
    const lamp = next[i]!;
    expect(lamp.color[0]).toBeGreaterThan(lamp.color[2]);
    expect(Math.max(...lamp.color)).toBeLessThanOrEqual(Math.max(...lamps[i]!.color));
    expect(next.map((l, n) => (n === i ? { ...l, color: lamps[i]!.color } : l))).toEqual(original);
    expect(lamps).toEqual(original);
    expect(cast(lamps, sets, null)).toBe(lamps);
  });
});
