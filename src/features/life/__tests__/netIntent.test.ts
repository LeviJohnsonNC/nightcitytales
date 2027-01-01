import { expect, it } from "vitest";
import { netIntent } from "../netIntent";

it.each([
  "jack in",
  "Jack-in.",
  "I jack into the access point.",
  "I’ll jack in",
  "I plug my deck into the gate reader",
  "Connect my deck to the access point",
  "I plug my deck in and jack in",
  "Plug in my cyberdeck",
  "I take out my deck and jack in.",
  "I jack in. What now?",
])("commits the player's own instruction %s", (words) => {
  expect(netIntent(words, false)).toBe("jack");
});

it.each([
  "I don't jack in",
  "Never jack in",
  "I almost jack in.",
  "I say “jack in”",
  "Tell him to jack in",
  "I ask the guard to jack in.",
  "I jack in if the coast is clear",
  "I might jack in",
  "Should I jack in?",
  "I look at the gate reader for wires.",
  "I check the door reader for damage",
  "I use the gate reader to swipe my card",
  "I repair the access point.",
  "I pick up a jack in the box",
  "Jack in later",
  "I jack in once the guard leaves",
  "I jack in when they're gone",
  "I'll jack in tomorrow",
  "I plug my deck into its charger",
  "I connect my deck to my Agent",
  "I plug my cyberdeck in to charge",
  "I scan the gate reader for damage",
  "I use the gate as cover",
  "I take the gate apart",
  "I cross the service gate when the guards look away",
])("leaves conversation and physical actions in Life for %s", (words) => {
  expect(netIntent(words, true)).toBeNull();
});

it.each([
  "Can I jack in?",
  "Jack in?",
  "Scan for access points",
  "Scan for AP",
  "I look for a nearby access point",
  "Where is the nearest access point?",
  "Approach the reader",
  "I use a scanner to locate access points",
])("previews without connecting for %s", (words) => {
  expect(netIntent(words, true)).toBe("scan");
});

it("keeps the gate decision local and a requested scan in the deck", () => {
  expect(netIntent("Slip through the gate", false)).toBeNull();
  expect(netIntent("Slip through the gate", true)).toBe("cross");
  expect(netIntent("Use Pathfinder", true)).toBe("offline");
  expect(netIntent("See what is inside the NET Architecture", false)).toBe("offline");
});
