import { describe, expect, it } from "vitest";
import { portraitOfKeeper, speakingPortrait } from "../scenePortrait";

const mama = portraitOfKeeper("street@o3", "Mama Ishii")!;
const other = portraitOfKeeper("street@j1", "Willy Maze")!;

describe("portrait focus from a saved exchange", () => {
  it("uses the existing full portrait for a named shopkeeper explicitly replying", () => {
    expect(mama.artwork.src).toBe("/images/keepers/street-o3.webp");
    expect(
      speakingPortrait(
        [mama],
        "I ask Mama Ishii what came in.",
        "Mama Ishii replies, “Take a look.”",
      ),
    ).toEqual(mama);
  });
  it("stays on the location when attribution or identity is ambiguous", () => {
    expect(speakingPortrait([mama], null, "Mama Ishii replies, “Take a look.”")).toBeNull();
    expect(
      speakingPortrait([mama], "I ask Mama Ishii about Willy.", "“Willy was here,” someone says."),
    ).toBeNull();
    expect(
      speakingPortrait(
        [mama, other],
        "I talk to Mama Ishii and Willy Maze.",
        "Mama Ishii says, “Sure.” Willy Maze replies, “I agree.”",
      ),
    ).toBeNull();
    expect(speakingPortrait([mama], "I ask Willy Maze.", "Willy Maze says, “Sure.”")).toBeNull();
  });
});
