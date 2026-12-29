import { expect, it } from "vitest";
import people from "@/data/rules/your-people.json";
import { fixerCandidates, payersOffered, suppliersOffered } from "@/engine";
import { findNpc } from "@/features/cast/npcDirectory";
import { uploadedAsset } from "@/features/chargen/art";
import { payerFace, personFace, supplierFace, type PinPortrait } from "../pictures";

/** A fallback is useful for a new arrival, but it shouldn't hide a lost painting. */
function expectPortrait(id: string, picture: PinPortrait | undefined, fullWidth = 1024) {
  const full = uploadedAsset(`pin-${id}`);
  const small = uploadedAsset(`pin-${id}-512`);
  expect(full, id).toBeTruthy();
  expect(small, id).toBeTruthy();
  expect(small, id).not.toBe(full);
  expect(picture, id).toEqual({ src: full, srcSet: `${small} 512w, ${full} ${fullWidth}w` });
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

it("shows each keeper in both sizes and keeps the item picture when you choose Nobody", () => {
  const portraits = new Map<string, PinPortrait>();
  for (let seed = 1; seed <= 100; seed++) {
    for (const supplier of suppliersOffered(seed)) {
      portraits.set(supplier.id, supplierFace(supplier));
    }
  }
  for (const { at } of people.suppliers)
    expectPortrait(at.replace("@", "-"), portraits.get(at), 1254);
  for (const id of people.scavenge.finds) {
    expect(portraits.get(id)).toEqual({ src: `/images/items/find-${id.split(".")[1]}.webp` });
  }
});
