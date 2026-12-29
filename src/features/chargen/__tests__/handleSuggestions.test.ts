import { describe, expect, it } from "vitest";
import { presetsFor } from "@/engine";
import { workAs } from "@/features/creator/answers";
import { BACKGROUND_JOBS } from "@/lib/background.jobs";
import { buildHandleInput, parseHandles } from "../handleSuggestions";
import { BLANK } from "../store";

describe("a handle, thought up", () => {
  it("is a job on the closed list the server owns", () => {
    expect(BACKGROUND_JOBS).toContain("handle_suggestions");
  });

  it("cleans the model's reply into five short, distinct names", () => {
    const reply = [
      "1. Static",
      '- "Lowlight"',
      "• Static",
      "Here are some ideas:",
      "Vic Salas",
      "Two Bits",
      "Glasswork",
      "Sixth Street Saint",
      "A very long handle that nobody could possibly shout across a bar",
      "Knuckles",
    ].join("\n");
    expect(parseHandles(reply, "Vic Salas")).toEqual([
      "Static",
      "Lowlight",
      "Two Bits",
      "Glasswork",
      "Sixth Street Saint",
    ]);
  });

  it("sends who they already are, and never a number", () => {
    const [way] = presetsFor("solo");
    const solo = { ...BLANK, method: "complete_package" as const, roleId: "solo" };
    const input = buildHandleInput(
      { ...solo, ...workAs(solo, way!.id), stats: { int: 4, ref: 8, emp: 3 } },
      "Solo",
    );
    expect(input).toMatchObject({ role: "Solo", bestStat: "REF" });
    expect(JSON.stringify(input)).toContain(way!.name);
    expect(JSON.stringify(input)).not.toMatch(/\d/);
  });
});
