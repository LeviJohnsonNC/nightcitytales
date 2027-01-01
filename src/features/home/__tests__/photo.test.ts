import { describe, expect, it } from "vitest";
import {
  ALBUM_SIZE,
  keepPhoto,
  discardPhoto,
  readAlbum,
  readHome,
  moveIn,
  framePhoto,
  rehouse,
  HOME_PLANS,
  IMAGE_LIMIT,
  planOf,
  type HomeRoom,
  type Photo,
} from "@/engine/homeRoom";
import { frameLocations } from "../frameLocations";
import { noticesPicture } from "../stage/guests/exchanges";
import { printMesh } from "../stage/frames";
import { groupCamera } from "../stage/cameraRoll";
import { viewFrom, onScreen } from "../stage/view";
import { pictureKey } from "../homePicture";

const image: Photo = {
  id: "the-first",
  day: 3,
  minute: 1120,
  frame: "walnut",
  jpeg: "data:image/jpeg;base64,/9j/4AAQ",
  source: 12,
  people: [
    { key: "s", name: "Sal Ozturk" },
    { key: "y", name: "Yuri Pastrana" },
  ],
  occasion: "friends",
};
const fresh = moveIn();
const room = keepPhoto(fresh, image);
describe("the album moves with you", () => {
  it("persists small in-game JPEGs only and declines duplicates, malformed and oversized snapshots", () => {
    expect(readHome(JSON.parse(JSON.stringify(room)))?.album).toEqual([image]);
    expect(keepPhoto(room, { ...image, id: "different" })).toBe(room);
    expect(keepPhoto(room, { ...image, source: 22 })).toBe(room);
    const damaged = [
      null,
      {},
      ...["https://example.com", "data:image/svg+xml;base64,/9j/", "a".repeat(IMAGE_LIMIT)].map(
        (jpeg) => ({ ...image, jpeg }),
      ),
      { ...image, people: [null] },
    ];
    expect(readAlbum(damaged)).toBeUndefined();
    expect(readHome({ ...room, album: damaged })?.album).toBeUndefined();
    expect(
      readAlbum([{ ...image, wall: "somewhere", frame: "bad", caption: "untrusted" }]),
    ).toEqual([image]);
  });
  it("never silently replaces the oldest picture", () => {
    let home = room;
    for (let i = 0; i < ALBUM_SIZE + 2; i++)
      home = keepPhoto(home, { ...image, id: "photo-" + i, source: 20 + i });
    expect(home.album).toHaveLength(ALBUM_SIZE);
    expect(home.album?.at(-1)).toEqual(image);
    expect(discardPhoto(room, image.id)).toEqual(fresh);
  });
  it.each(Object.keys(HOME_PLANS))("hangs the right print on a free wall in %s", (plan) => {
    const placed = framePhoto(keepPhoto(moveIn(plan), image), image.id, "brass", "back");
    const [spot] = frameLocations(placed);
    expect(spot?.photo.id).toBe(image.id);
    expect(spot?.photo.frame).toBe("brass");
    const openings = planOf(plan).windows.filter((w) => w.side === "back");
    for (const w of openings)
      expect(spot!.along + 0.49 <= w.at || spot!.along - 0.49 >= w.at + w.wide).toBe(true);
    expect(rehouse(placed, "container", "elsewhere").album).toEqual([{ ...image, frame: "brass" }]);
    expect(printMesh("brass", { u: 0, v: 0, w: 0.1, h: 0.1 }).corners).toBeGreaterThan(0);
  });
  it("lets a visitor notice their own photo only if it is really on the wall", () => {
    expect(noticesPicture(room, "y")).toBeUndefined();
    const up = framePhoto(room, image.id, "brass", "left");
    const frame = frameLocations(up)[0]!;
    expect(noticesPicture(up, "y")).toMatchObject({
      at: { x: frame.x, y: frame.y },
      line: expect.stringContaining("us on the wall"),
    });
    expect(noticesPicture(up, "somebody-else")).toBeUndefined();
    expect(noticesPicture(framePhoto(up, image.id, "brass"), "y")).toBeUndefined();
  });
  it("redraws the Life thumbnail on framing without leaking bytes into the cache key", () => {
    const key = (room: HomeRoom) =>
      pictureKey("place", { room, hour: "day", outside: "stacks", arms: [] });
    const placed = framePhoto(room, image.id, "brass", "left");
    expect(key(room)).toEqual(key(fresh));
    expect(key(room)).not.toEqual(key(placed));
    expect(key(placed)).not.toContain(image.jpeg);
  });
  it("centers a real three by two crop around a whole group on portrait or landscape screens", () => {
    const people = [1, 2, 3, 4].map((i) => ({
      at: { x: i, y: i % 3 },
      feet: 0,
      head: 1.9,
      reclining: false,
    }));
    for (const screen of [
      { width: 380, height: 633 },
      { width: 1100, height: 640 },
    ]) {
      const view = viewFrom(0);
      const cam = groupCamera(view, screen, people);
      const width = Math.min(screen.width, 1.5 * screen.height);
      for (const { at, feet, head } of people)
        for (const z of [feet, head]) {
          const p = onScreen(view, cam, screen, [at.x, at.y, z]);
          expect(Math.abs(p.x - screen.width / 2)).toBeLessThan(width / 2);
          expect(Math.abs(p.y - screen.height / 2)).toBeLessThan(width / 3);
        }
    }
  });
});
