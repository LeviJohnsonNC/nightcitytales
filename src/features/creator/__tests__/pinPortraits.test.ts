import { expect, it } from "vitest";
import people from "@/data/rules/your-people.json";
import { findNpc } from "@/features/cast/npcDirectory";
import { uploadedAsset } from "@/features/chargen/art";
import { personFace, type PinPortrait } from "../pictures";

/** A fallback is useful for a new arrival, but it shouldn't hide a lost painting. */
function expectPortrait(id: string, picture: PinPortrait) {
  const full = uploadedAsset(`pin-${id}`);
  const small = uploadedAsset(`pin-${id}-512`);
  expect(full, id).toBeTruthy();
  expect(small, id).toBeTruthy();
  expect(small, id).not.toBe(full);
  expect(picture.src, id).toBe(full);
  expect(picture.srcSet, id).toBe(`${small} 512w, ${full} 1024w`);
}

it("gives every friend and enemy a dedicated portrait in both sizes", () => {
  for (const name of [...Object.keys(people.friends), ...Object.keys(people.enemies)]) {
    expectPortrait(findNpc(name)!.id, personFace(name));
  }
});
