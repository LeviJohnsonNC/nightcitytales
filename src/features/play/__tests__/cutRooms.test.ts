import { describe, expect, it } from "vitest";
import { composeLifeFight, type FightGround } from "@/engine";
import { cutRooms, roomsFootprint } from "../courtyard/cutRooms";
import { sceneryOrder } from "../courtyard/sceneryOrder";
import { cutawayWalls } from "../courtyard/cutawayGeometry";

const near = (at: FightGround["at"], key: string) => {
  const { arena } = composeLifeFight({
    id: "n",
    locationKey: key,
    name: "Somewhere",
    where: "",
    fight: {
      against: [{ id: "x", name: "A man", kind: "fists" }],
      others: [],
      crowd: "empty",
      wants: "beat",
      ground: { at, things: [] },
    },
  }).layout;
  return arena.environment!.structures.map((s) => ({ s, rooms: cutRooms(s, arena.extent), arena }));
};

describe("what is inside a building that is cut down to see past", () => {
  const all = (["alley", "street"] as const).flatMap((at) =>
    ["a1", "g2", "d1", "k2", "n1"].flatMap((key) => near(at, key)),
  );
  it("is rooms of an ordinary size, side by side, inside it", () => {
    expect(all.some(({ rooms }) => rooms.length > 3)).toBe(true);
    for (const { s, rooms } of all)
      for (const { rect: r } of rooms) {
        expect(r.x).toBeGreaterThanOrEqual(s.rect.x - 1e-6);
        expect(r.y).toBeGreaterThanOrEqual(s.rect.y - 1e-6);
        expect(r.x + r.width).toBeLessThanOrEqual(s.rect.x + s.rect.width + 1e-6);
        expect(r.y + r.height).toBeLessThanOrEqual(s.rect.y + s.rect.height + 1e-6);
        for (const other of rooms)
          if (other.rect !== r)
            expect(
              r.x + r.width <= other.rect.x + 1e-6 ||
                other.rect.x + other.rect.width <= r.x + 1e-6 ||
                r.y + r.height <= other.rect.y + 1e-6 ||
                other.rect.y + other.rect.height <= r.y + 1e-6,
            ).toBe(true);
      }
  });
  it("is the same every time, and somebody has a lamp on", () => {
    for (const { s, rooms, arena } of all) {
      expect(cutRooms(s, arena.extent)).toEqual(rooms);
      if (rooms.length > 2) expect(rooms.filter((r) => r.lit).length).toBeGreaterThan(0);
    }
  });
  it("is drawn over the walls behind it and under the ones in front", () => {
    for (const { s, arena } of all) {
      const walls = cutawayWalls(s, arena.environment!.entrances).map((w) => w.rect);
      const items = [roomsFootprint(s), ...walls].map((rect) => ({
        rect,
        groundY: rect.x + rect.width / 2 - (rect.y + rect.height / 2),
      }));
      const { ordered } = sceneryOrder(items);
      const at = ordered.indexOf(0);
      walls.forEach((w, i) => {
        const behind = w.x + w.width <= s.rect.x + 0.25 || w.y >= s.rect.y + s.rect.height - 0.25;
        const before = w.y + w.height <= s.rect.y + 0.25 || w.x >= s.rect.x + s.rect.width - 0.25;
        if (behind && !before) expect(ordered.indexOf(i + 1)).toBeLessThan(at);
        if (before && !behind) expect(ordered.indexOf(i + 1)).toBeGreaterThan(at);
      });
    }
  });
});
