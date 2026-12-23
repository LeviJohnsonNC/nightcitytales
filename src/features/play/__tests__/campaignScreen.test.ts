import { describe, expect, it } from "vitest";
import { campaignScreen } from "../campaignScreen";

describe("combat over the adventure", () => {
  it.each(["life", "hook", "job", "aftermath"])(
    "overlays %s and returns to that phase after combat",
    (phase) => {
      const state = { phase, status: "active", opening: false, combat: true };
      expect(campaignScreen(state)).toBe("play");
      expect(campaignScreen({ ...state, combat: false })).toBe(
        phase === "job" || phase === "aftermath" ? "play" : "life",
      );
      expect(state.phase).toBe(phase);
    },
  );
  it("keeps a job Life runs in Life until it is time to be paid", () => {
    const state = { status: "active", opening: false, combat: false, openJob: true };
    expect(campaignScreen({ ...state, phase: "job" })).toBe("life");
    expect(campaignScreen({ ...state, phase: "job", combat: true })).toBe("play");
    expect(campaignScreen({ ...state, phase: "aftermath" })).toBe("play");
  });
  it("never sends a dead character back into Life or a cold opening", () => {
    expect(campaignScreen({ phase: "life", status: "lost", opening: true, combat: false })).toBe(
      "play",
    );
  });
});
