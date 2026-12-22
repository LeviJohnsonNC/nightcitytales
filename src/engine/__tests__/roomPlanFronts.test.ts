import { describe, expect, it } from "vitest";
import { ROOM_PLANS } from "../roomPlans";
import { composeRoomPlan } from "../sceneComposer";
import { rectInside } from "../sceneEnvironment";

const FRONTED = new Set(["cooler", "vending", "tv", "wardrobe", "bookcase", "shelf", "locker"]);

describe("furniture with a front", () => {
  it("never stands with its face to the wall", () => {
    let seen = 0;
    for (const plan of ROOM_PLANS)
      for (const seed of [0, 1, 2]) {
        const arena = composeRoomPlan(plan, seed).layout.arena;
        const env = arena.environment!;
        for (const prop of env.props) {
          if (!FRONTED.has(prop.art)) continue;
          const r = arena.cover!.find((c) => c.id === prop.coverId)!.rect;
          const room = env.zones.find((z) => z.kind !== "doorway" && rectInside(r, z.rect))!.rect;
          const clear = prop.rotation === 90 ? room.x + room.width - (r.x + r.width) : r.y - room.y;
          expect(clear, `${plan} ${seed}: ${prop.coverId}`).toBeGreaterThanOrEqual(2);
          seen++;
        }
      }
    expect(seen).toBeGreaterThan(100);
  });
});
