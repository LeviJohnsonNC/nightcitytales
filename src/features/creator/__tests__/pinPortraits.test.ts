import { expect, it } from "vitest";
import people from "@/data/rules/your-people.json";
import { fixerCandidates, payersOffered } from "@/engine";
import { findNpc } from "@/features/cast/npcDirectory";
import { uploadedAsset } from "@/features/chargen/art";
import { payerFace, personFace, type PinPortrait } from "../pictures";

/** A fallback is useful for a new arrival, but it shouldn't hide a lost painting. */
function expectPortrait(id: string, picture: PinPortrait | undefined) {
  const full = uploadedAsset(`pin-${id}`);
  const small = uploadedAsset(`pin-${id}-512`);
  expect(full, id).toBeTruthy();
  expect(small, id).toBeTruthy();
  expect(small, id).not.toBe(full);
  expect(picture, id).toEqual({ src: full, srcSet: `${small} 512w, ${full} 1024w` });
}

it("gives every friend and enemy a dedicated portrait in both sizes", () => {
  for (const name of [...Object.keys(people.friends), ...Object.keys(people.enemies)]) {
    expectPortrait(findNpc(name)!.id, personFace(name));
  }
});

it("shows the other fixer and every named client without enlarging a street thumbnail", () => {
  const portraits = new Map<string, PinPortrait>();
  for (let seed = 1; seed <= 100; seed++) {
    for (const fixer of fixerCandidates(seed)) {
      for (const payer of payersOffered(seed, fixer)) {
        portraits.set(payer.id, payerFace(payer));
      }
    }
  }
  for (const name of Object.keys(people.fixers.at)) {
    expectPortrait(findNpc(name)!.id, portraits.get(`fixer:${name}`));
  }
  for (const { id } of people.payers) expectPortrait(id, portraits.get(id));
});
