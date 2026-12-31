import { expect, it } from "vitest";
import { HOME_OUTFIT, moveIn } from "@/engine/homeRoom";
import { pictureKey, type RoomPicture } from "../homePicture";

it("refreshes the apartment photo for the actual room and light, even at the same address", () => {
  const room = moveIn("container");
  const input: RoomPicture = { room, hour: "day", outside: "stacks", arms: [] };
  const key = (change: Partial<RoomPicture> = {}) =>
    pictureKey("container@x", { ...input, ...change });
  expect(key({ room: { ...room, eurobucks: 5, wardrobe: HOME_OUTFIT } })).toBe(key());
  expect(key({ hour: "night" })).not.toBe(key());
  expect(key({ outside: "sprawl" })).not.toBe(key());
  expect(key({ room: { ...room, items: room.items.slice(1) } })).not.toBe(key());
  expect(key({ room: { ...room, floors: room.floors.map(() => "wood") } })).not.toBe(key());
  expect(key({ room: { ...room, mess: [] } })).not.toBe(key());
  expect(pictureKey("container@z", input)).not.toBe(key());
});
