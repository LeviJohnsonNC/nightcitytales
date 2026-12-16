import { expect, it } from "vitest";
import { cases } from "./cases";
import { key, score } from "./grade";
import { arms, counterFor, prompt, roomOf, state } from "./reader";
import { rule } from "../structured/compare";
import { start } from "../structured/intent";

it("freezes distinct messages, settings and reachable keys outside both prompts", () => {
  expect(new Set(cases.map((c) => c.id)).size).toBe(60);
  expect(new Set(cases.flatMap((c) => c.words))).toHaveLength(120);
  for (const scene of ["office", "garage", "life", "market"] as const)
    expect(cases.filter((c) => c.scene === scene)).toHaveLength(15);
  for (const c of cases) {
    for (const arm of arms) {
      const q = prompt(arm, c.scene, c.words[0]);
      expect(JSON.parse(q.prompt)).toEqual({ state: state(c.scene), input: c.words[0] });
      expect(q.prompt).not.toContain(c.words[1]);
    }
    for (const t of [0, 1] as const) {
      const g = key(c.keys[t]);
      if (!g.id) continue;
      const fields: Record<string, string | number | null> = {
        initiator: "player",
        subject: "none",
        place: "none",
        method: "none",
        beneficiary: "none",
        delivery: "unspecified",
        offerEb: null,
      };
      const restrictions: unknown[] = [],
        alternatives: string[] = [];
      for (const term of g.props) {
        if (term.startsWith("+")) {
          const [rule, owner = "player"] = term.slice(1).split("@");
          restrictions.push({ rule, owner });
        } else if (term.startsWith("~")) alternatives.push(term.slice(1));
        else if (!term.startsWith("-")) {
          const [field, v] = term.split("=");
          if (field === "cap")
            restrictions.push({ rule: "budget", owner: "player", maximum: Number(v) });
          else if (field === "offerEb") fields[field] = v === "null" ? null : Number(v);
          else fields[field!] = v!.split("/")[0]!;
        }
      }
      const room = roomOf(c.scene);
      const meaning = start(room, { ...fields, restrictions, alternatives });
      const result = rule(room, meaning, g.id, counterFor(c.scene));
      expect(
        score(c, t, { meaning, memory: meaning, ...result }).hit,
        c.id + "/" + t + " " + result.reason,
      ).toBe(true);
    }
  }
});
