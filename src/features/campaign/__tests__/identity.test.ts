import { describe, expect, it } from "vitest";
import { LIFE_SYSTEM_PROMPT } from "@/features/life/lifeSystemPrompt";
import { appearsAsProp, identityFrom } from "../castSeeding";

const saved = (identity: unknown) => ({ lifepath: { general: { identity } } }) as never;

describe("who the character is on sight, in the campaign", () => {
  it("reads sex and age off the saved Lifepath and hands the narrator one line", () => {
    expect(identityFrom(saved({ sex: "female", age: 22 }))).toEqual({ sex: "female", age: 22 });
    expect(appearsAsProp(saved({ sex: "male", age: 71 }))).toEqual({
      appearsAs: "man, elderly",
    });
  });

  it("says nothing for a character saved before the file asked", () => {
    expect(appearsAsProp({ lifepath: null } as never)).toEqual({});
    expect(appearsAsProp(saved(undefined))).toEqual({});
  });

  it("tells the narrator what to do with it, and keeps difficulty out of it", () => {
    expect(LIFE_SYSTEM_PROMPT).toContain("WHO THEY ARE ON SIGHT");
    expect(LIFE_SYSTEM_PROMPT).toContain("never changes a difficulty");
  });
});
