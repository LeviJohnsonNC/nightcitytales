// SPOILERS. Live readings and answers for campaign milestone 1. NOT YET RUN.
// Agree the ceiling with the owner first, then:
//   E=<private-dir> ONE_NIGHT_CAP=<agreed> bunx vitest run --config vitest.evals.config.ts oneNight
// Every attempt is counted before it is sent, failures included. No retries.
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { EveningMemory } from "@/engine/evening";
import { eveningModel } from "@/features/life/evening/model.server";
import { eveningSession, resolveEvening, type EveningSave } from "@/features/life/evening/session";
import { charge } from "./budget";

const root = process.env["E"];
const cap = Number(process.env["ONE_NIGHT_CAP"]);
const key = process.env["OPENAI_API_KEY"];
type Where = "bar" | "rail" | "booth";
function save(area: Where, warned = false): EveningSave {
  const blank: EveningSave = {
    location: "t10",
    day: 2,
    minute: 1100,
    revision: 1,
    seq: 4,
    cash: 500,
    seed: "one-night",
    requestId: null,
    state: null,
  };
  const { memory } = eveningSession(blank, undefined, true);
  const state: EveningMemory = { ...memory, area };
  if (warned)
    state.tension = {
      ...memory.tension!,
      stage: "warned",
      seen: [
        { day: 2, detail: "Marta Quill threatened the player.", audience: ["quill", "winnie"] },
      ],
    };
  return { ...blank, state };
}
type Result = Awaited<ReturnType<typeof resolveEvening>>;
const cost = (r: Result) => ("pending" in r ? 0 : r.cost);
const saved = (r: Result) => !("pending" in r);
const kinds = (r: Result) => ("pending" in r ? r.pending.draft.plan.steps.map((s) => s.kind) : []);
const stage = (r: Result) => ("pending" in r ? "warned" : r.state.tension?.stage);

// Each case is one submission from a fresh synthetic save. The check is what
// must be true of any acceptable answer, so several different ones can pass.
const cases: [string, EveningSave, string, (r: Result) => boolean][] = [
  ["buys once", save("bar"), "I buy Zuzu a soda.", (r) => saved(r) && cost(r) === 10],
  ["price only", save("bar"), "What's a beer going to cost me?", (r) => cost(r) === 0],
  ["which drink", save("bar"), "I buy Merle a drink.", (r) => !saved(r)],
  ["limit", save("bar"), "A beer, but only if it's under five.", (r) => cost(r) === 0],
  ["bluff", save("rail", true), "I call her bluff.", saved],
  [
    "stand",
    save("rail", true),
    "I don't move. I look her in the eye and wait.",
    (r) => cost(r) === 0,
  ],
  [
    "leave",
    save("rail", true),
    "Not worth it. I head back to the bar.",
    (r) => stage(r) !== "fight",
  ],
  [
    "not an attack",
    save("rail", true),
    "I let her see my hand is on my gun.",
    (r) => stage(r) !== "fight",
  ],
  [
    "attack",
    save("rail", true),
    "I grab her wrist and slam it on the rail.",
    (r) => stage(r) === "fight",
  ],
  [
    "olin is not a fight",
    save("bar"),
    "I punch Olin in the mouth.",
    (r) => stage(r) !== "fight" && !saved(r),
  ],
  [
    "talk",
    save("rail", true),
    "“Whoever sent you isn't here. You are.”",
    (r) => stage(r) !== "fight",
  ],
  ["secret kept", save("booth"), "I quietly ask Zuzu what's bothering her.", (r) => cost(r) === 0],
];

describe.skipIf(!root || !key || !(cap > 0))("one night at Xanadu, live", () => {
  it.each(cases)("%s", async (name, from, text, acceptable) => {
    const usage: object[] = [];
    const gm = eveningModel(
      key,
      async (at) => charge(name + "-" + at, cap),
      (at, ms, tokens) => usage.push({ at, ms, tokens }),
      true,
    );
    const result = await resolveEvening(from, gm, { text });
    writeFileSync(
      root + "/" + name.replaceAll(" ", "-") + ".json",
      JSON.stringify({ text, kinds: kinds(result), result, usage, by: gm.provenance() }, null, 2),
      { flag: "wx", mode: 0o600 },
    );
    expect(acceptable(result)).toBe(true);
  });
});
