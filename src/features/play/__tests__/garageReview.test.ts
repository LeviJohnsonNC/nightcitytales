import { expect, it, vi } from "vitest";
import { battlefieldFor, composeEvacuation, crewStatus, LAST_CALL_SITES } from "@/engine";
import { tileOf } from "@/engine/grid";
import type { ScenePlan } from "@/engine/scenePlan";
import type { ProposalReading } from "@/engine/proposal";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { crewPreview } from "../crewRoute";
import { fieldChanges, fieldReview } from "../fieldReview";
import { sceneRoster } from "../sceneKnowledge";
import { reviewEncounterIdea } from "../encounterIdea";

const reader = vi.hoisted(() => vi.fn());
vi.mock("@/features/gm/protectionIdea.server", () => ({ sceneIdeaFn: reader }));
const live = sceneReviewEncounter(
  composeEvacuation(
    "closing",
    "north_heywood",
    LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
  ),
);
live.origin = { version: 1 };
const original = structuredClone(live);
const crew = crewStatus(
  live.sceneContext!.evacuation!,
  Object.values(live.state.combatants),
  live.data,
).map((p) => p.name);
const inspect = (plan: ScenePlan) => fieldReview(live, { cool: 7, persuasion: 4, acting: 4 }, plan);

// Exercise the composer boundary. Simulate an independent reading, including
// plausible omissions. No server calls, no campaign and no orders.
async function review(input: string, response: ProposalReading | null, prior?: ScenePlan) {
  reader.mockReset();
  if (response) reader.mockResolvedValue(response);
  const answer = await reviewEncounterIdea(
    live,
    input,
    "",
    [],
    prior ? { idea: prior.purpose, intent: { field: prior } } : undefined,
  );
  expect(reader).toHaveBeenCalledTimes(response ? 1 : 0);
  expect(answer?.field).toBeDefined();
  expect(live).toEqual(original);
  return answer!.field!;
}

function delay(input: string, who: string | null): ProposalReading {
  return {
    aim: "stall",
    actor: "player",
    scope: "individual",
    change: "fresh",
    purpose: input,
    method: null,
    limit: null,
    approach: "persuasion",
    terms: {
      result: "delay",
      topic: null,
      performer: null,
      channel: "unspecified",
      recipient: "Street enforcer",
      beneficiary: who,
      place: null,
    },
  };
}

it.each([
  ["my people", true],
  ["my injured people", false],
  ["our mechanics", true],
  ["our two mechanics", false],
] as const)("retargets one listener without broadening %s", async (who, valid) => {
  const line = "Street enforcer, give " + who + " one quiet moment. Stay right there.";
  const first = await review(line, {
    ...delay(line, who),
    motion: { effect: "hold", quote: "Stay right there" },
  });
  const other = await review("Make that the Night lookout instead. Same request.", null, first);
  for (const [plan, listener] of [
    [first, "Street enforcer"],
    [other, "Night lookout"],
  ] as const) {
    expect(plan.terms).toMatchObject({ beneficiary: who, recipient: listener });
    const result = inspect(plan);
    if (valid)
      expect(result.delay).toMatchObject({ listener: { name: listener }, standstill: true });
    else expect(result.delay).toBeUndefined();
  }
});

const opening = "I’m planted here. I fake a stumble to draw Street enforcer closer.";
const acting: ProposalReading = {
  ...delay(opening, null),
  aim: "diversion",
  approach: "acting",
  method: "I fake a stumble",
  motion: { effect: "approach", quote: "draw Street enforcer closer" },
  conditions: [{ operation: "add", rule: "stayHere", quote: "I’m planted here" }],
  terms: { ...delay(opening, null).terms, result: "attention" },
};
it.each([
  ["Change that. Have him hold his ground instead. I’m still planted here.", null, null],
  ["Have him hold his ground instead. Persuade him to wait.", "persuasion", "Persuade him to wait"],
  ["Have him hold his ground instead.", "persuasion", null],
  ["Have him hold his ground instead. Talk him into it.", "persuasion", "Talk him into it"],
] as const)(
  "keeps the performance unless the player replaces it · %s",
  async (line, approach, method) => {
    const first = await review(opening, acting);
    expect(inspect(first).delay).toMatchObject({ method: "acting", motion: "approach" });
    const reply = await review(
      line,
      {
        ...delay(line, null),
        change: "amend",
        approach,
        method,
        motion: { effect: "hold", quote: "hold his ground" },
      },
      first,
    );
    expect(reply.conditions).toEqual([{ rule: "stayHere", quote: "I’m planted here" }]);
    expect(reply.listenerMotion).toBe("hold");
    const result = inspect(reply);
    if (method) {
      expect(reply.method).toBe(method);
      expect(result.delay).toMatchObject({ standstill: true, method: "persuasion" });
    } else {
      expect(reply).toMatchObject({ approach: "acting", method: acting.method });
      expect(result.delay).toBeUndefined();
      expect(result.protection).toBeUndefined();
      expect(result.explanation).toMatch(/acting/i);
      expect(result.explanation).toMatch(/persua/i);
      expect(fieldChanges(first, reply)).not.toContain("Acting → Pause");
    }
  },
);
it.each([true, false])("keeps independent movement limits on retarget · lift %s", async (lift) => {
  const first = await review(opening, acting);
  const changed = await review("Night lookout instead", null, first);
  const line = lift ? "I can move again" : "I must stay here";
  const reply = await review(
    line,
    {
      ...acting,
      method: null,
      purpose: line,
      motion: null,
      change: "amend",
      terms: changed.terms!,
      conditions: [{ operation: lift ? "lift" : "add", rule: "stayHere", quote: line }],
    },
    changed,
  );
  expect(inspect(reply).delay).toMatchObject({
    method: "acting",
    listener: { name: "Night lookout" },
    motion: "approach",
  });
  expect(reply.conditions?.some((c) => c.rule === "stayHere") ?? false).toBe(!lift);
});

function forecast(input: string, who: string, place: string | null): ProposalReading {
  return {
    ...delay(input, null),
    approach: null,
    aim: "question",
    scope: "group",
    terms: {
      ...delay(input, null).terms,
      result: "information",
      topic: "firstStop",
      beneficiary: who,
      place,
      recipient: null,
    },
  };
}
function compare(plan: ScenePlan, exit: string, names: readonly string[]) {
  const result = inspect(plan);
  expect(result.relay || result.delay || result.social).toBeFalsy();
  expect(result.options).toEqual([]);
  expect(result.knowledge.map(({ source }) => source).sort()).toEqual([...names].sort());
  if (names.length) {
    expect(result.explanation).toContain("No signal sent");
    expect(result.explanation).toContain(exit);
    const preview = crewPreview(
      live,
      live.sceneContext!.evacuation!.exits[0]!.label === exit ? "primary" : "secondary",
    );
    for (const { source, text } of result.knowledge) {
      const route = preview.plans[crew.findIndex((name) => name === source)]!;
      const at = tileOf(battlefieldFor(live), route.stop);
      expect(text).toContain(route.exposed ? "Exposed" : "Screened");
      expect(text).toContain("column " + (at.col + 1) + ", row " + (at.row + 1));
      expect(text.includes("lookout can report")).toBe(!!route.lookoutRisk);
    }
  }
  expect(live).toEqual(original);
}

it.each([
  ["each worker", "Same three people", true],
  ["each new worker", "Same new workers", false],
] as const)("follows %s across a destination edit", async (who, again, valid) => {
  const input =
    "Before I flag anyone down, where would " + who + " first get to on the way to Vehicle bay?";
  const first = await review(input, forecast(input, who, "Vehicle bay"));
  const line = again + ", but show me Reception. No signal.";
  const next = await review(
    line,
    { ...forecast(line, again, "Reception"), change: "amend" },
    first,
  );
  compare(first, "Vehicle bay", valid ? crew : []);
  compare(next, "Reception", valid ? crew : []);
});

it.each([
  ["every mechanic", crew],
  ["the fast mechanics", []],
  ["Ren and Kit", ["Ren Seo", "Kit Flores"]],
  ["Ren or Kit", []],
  ["Val Reed and Ren Seo", ["Val Reed", "Ren Seo"]],
  ["Val and Marie", []],
  ["Kit", ["Kit Flores"]],
  ["the new hire", []],
] as const)("asks for a destination and projects exactly %s", async (who, names) => {
  const input = "Where would " + who + " end up after the first Move?";
  const first = await review(input, forecast(input, who, null));
  expect(inspect(first).explanation).toContain("Which exit");
  const next = await review("Reception", null, first);
  compare(next, "Reception", names);
  compare(await review("Vehicle bay instead", null, next), "Vehicle bay", names);
});

it.each([true, false])(
  "retains a group requirement when narrowing to a named worker · lift %s",
  async (lift) => {
    const line = "What is the first stop for the entire crew via Reception?";
    const first = await review(line, {
      ...forecast(line, "the entire crew", "Reception"),
      conditions: [{ operation: "add", rule: "wholeGroup", quote: "the entire crew" }],
    });
    const change = lift ? "Forget the entire crew. Just Kit." : "What about Kit?";
    const reply = await review(
      change,
      {
        ...forecast(change, "Kit", null),
        change: "amend",
        conditions: lift
          ? [{ operation: "lift", rule: "wholeGroup", quote: "Forget the entire crew" }]
          : [],
      },
      first,
    );
    compare(reply, "Reception", lift ? ["Kit Flores"] : []);
  },
);

it.each(["Street enforcer", "Night lookout"])(
  "retargets a silent read to %s without contact",
  async (to) => {
    const from = to === "Street enforcer" ? "Night lookout" : "Street enforcer";
    const line = "Without starting a conversation, can I size up how shaken " + from + " is?";
    const item: ProposalReading = {
      ...delay(line, null),
      aim: "observe",
      approach: null,
      conditions: [
        { operation: "add", rule: "noContact", quote: "Without starting a conversation" },
      ],
      terms: { ...delay(line, null).terms, result: "observation", recipient: from },
    };
    const first = await review(line, item);
    const reply = await review(
      "Check " + to + " instead. Keep it silent.",
      {
        ...item,
        conditions: [],
        change: "amend",
        purpose: "Keep it silent",
        terms: { ...item.terms, recipient: to },
      },
      first,
    );
    const result = inspect(reply);
    expect(reply.conditions).toEqual(first.conditions);
    expect(result.social).toMatchObject({
      kind: "observe",
      ids: [sceneRoster(live).opponents.find((p) => p.name === to)!.id],
    });
    expect(result.delay || result.relay).toBeFalsy();
  },
);
