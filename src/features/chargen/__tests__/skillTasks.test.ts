import { describe, expect, it } from "vitest";
import skillsData from "@/data/rules/skills.json";
import { getDV, type StatBlock } from "@/engine";
import { SKILL_TASKS, taskOdds } from "../skillTasks";

const SKILL_IDS = (skillsData as unknown as { skills: { id: string }[] }).skills.map((s) => s.id);

describe("what a Skill lets you do", () => {
  it("has a task on the printed ladder for every Skill, in the house voice", () => {
    expect(Object.keys(SKILL_TASKS).sort()).toEqual([...SKILL_IDS].sort());
    for (const [id, line] of Object.entries(SKILL_TASKS)) {
      expect(() => getDV(line.dv), id).not.toThrow();
      expect(line.task, id).not.toMatch(/\d|—/);
    }
  });

  it("needs the STAT before it will quote a chance", () => {
    const entry = { skillId: "handgun", specialization: null, level: 6 };
    expect(taskOdds(entry, {})).toBeNull();
    // REF 7 + Handgun 6 against Professional.
    expect(taskOdds(entry, { ref: 7 } as StatBlock)?.percent).toBe(60);
  });
});
