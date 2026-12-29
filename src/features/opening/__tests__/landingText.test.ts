import { describe, expect, it } from "vitest";
import { firstSentence } from "../landingText";
import { KNOWN_HOURS, tintFor } from "../landingTint";
import { hourWords } from "../openingContext";

describe("one line through the door", () => {
  it("gives a full first sentence, keeping the quotation marks", () => {
    expect(firstSentence("“Is that on?” Somebody laughs.")).toBe("“Is that on?”");
    expect(firstSentence("The tape ends on a breath. The yard is quiet.")).toBe(
      "The tape ends on a breath.",
    );
  });
  it("can wait for the passage without clipping the line", () => {
    expect(firstSentence()).toBeNull();
    expect(firstSentence("The window ".repeat(18))).toBeNull();
  });
});
describe("the colour of the night", () => {
  it("has a tint for every hour the narrator can be told", () => {
    const told = new Set(
      [0, 3 * 60, 5 * 60, 9 * 60, 12 * 60, 16 * 60, 19 * 60, 22 * 60].map(hourWords),
    );
    for (const hour of told) expect(KNOWN_HOURS, hour).toContain(hour);
    for (const hour of KNOWN_HOURS) expect(tintFor(hour).gradient).toContain("gradient");
  });

  it("falls back to the late evening for an hour it does not know, or none", () => {
    expect(tintFor(undefined)).toBe(tintFor("late evening"));
    expect(tintFor("teatime")).toBe(tintFor("late evening"));
  });
});
