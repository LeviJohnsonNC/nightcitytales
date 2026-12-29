import { describe, expect, it } from "vitest";
import {
  EmptyOpeningError,
  normalizeOpening,
  OpeningWireSchema,
  paragraphsOf,
} from "../openingResponse";

const wire = (over: Partial<Parameters<typeof normalizeOpening>[0]> = {}) => ({
  title: "The Sixth Floor",
  opening: "The lift has been out for a week.\n\nSomebody is shouting two floors down.",
  replies: {
    see_someone: "Where are you?",
    just_living: "The tape catches.",
    role_action: "A hand waves.",
  },
  ...over,
});

describe("normalizeOpening", () => {
  it("accepts no model-written actions, state or fees", () => {
    const extra = { ...wire(), choices: ["take_work"], accept: true, paid: 200 };
    expect(OpeningWireSchema.parse(extra)).toEqual(wire());
    expect(normalizeOpening(extra)).toEqual(normalizeOpening(wire()));
  });

  it.each(["see_someone", "just_living", "role_action"])("requires an answer for %s", (choice) => {
    expect(() => normalizeOpening(wire({ replies: { ...wire().replies, [choice]: " " } }))).toThrow(
      EmptyOpeningError,
    );
    expect(
      OpeningWireSchema.safeParse(wire({ replies: { ...wire().replies, [choice]: undefined } }))
        .success,
    ).toBe(false);
  });

  it("splits the prose on blank lines and collapses the wrapping inside a paragraph", () => {
    const opening = normalizeOpening(
      wire({ opening: "One\nstill one.\n\n\nTwo.\n\n   \n\nThree." }),
    );
    expect(opening.paragraphs).toEqual(["One still one.", "Two.", "Three."]);
  });

  it("refuses to invent prose, because the prose is the whole experience", () => {
    expect(() => normalizeOpening(wire({ opening: "" }))).toThrow(EmptyOpeningError);
    expect(() => normalizeOpening(wire({ opening: "   \n\n  " }))).toThrow(EmptyOpeningError);
  });

  it("still names the night when the title came back empty", () => {
    expect(normalizeOpening(wire({ title: "" })).title).toBe("Night City");
  });
});

describe("paragraphsOf", () => {
  it("returns nothing for nothing", () => {
    expect(paragraphsOf("")).toEqual([]);
    expect(paragraphsOf("\n\n\n")).toEqual([]);
  });
});
