import { beforeEach, expect, it, vi } from "vitest";
import {
  battlefieldFor,
  bindEvidence,
  composeAdventureScene,
  composeEvacuation,
  composeWarehouseManifest,
  generateJob,
  getBeat,
  LAST_CALL_SITES,
} from "@/engine";
import { reviewScenePlan, type ScenePlan } from "@/engine/scenePlan";
import { answerChallenge, interventionPreview, readAttention } from "@/engine/intervention";
import { observationPreview, readObservation, tellText } from "@/engine/socialAttempt";
import { readObservationEventData } from "@/engine/ledger";
import { nervePreview, readNerve } from "@/engine/readNerve";
import { readIntervention, readNerveEventData } from "@/engine/ledger";
import { jobApproach } from "@/engine/jobApproach";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import {
  EncounterChangedError,
  encounterSavePayload,
  type LiveEncounter,
} from "@/features/campaign/encounterState";
import type { EncounterCombatant, SaveEncounterPayload } from "@/lib/backend";
import { fieldReview } from "../fieldReview";
import { readOpenIdea } from "../sceneIdea";
import { interpretDispatch } from "../dispatchIdea";
import { combatantDataOf } from "../encounterModel";
import {
  type RulingChoice,
  stageObservation,
  stageNerve,
  stageIntervention,
  commitIntervention,
} from "../intervention";
import { runNpcTurns } from "../combatFlow";
import type { CombatBundle } from "../combatOps";
const io = vi.hoisted(() => ({ save: vi.fn(), gm: vi.fn(), finished: vi.fn() }));
vi.mock("@/lib/backend", () => ({ saveEncounter: io.save }));
vi.mock("@/features/gm/protectionIdea.server", () => ({ sceneIdeaFn: io.gm }));
vi.mock("@/features/gm/dispatchIdea.server", () => ({ dispatchIdeaFn: io.gm }));
vi.mock("../combatOps", () => ({
  snapshotFor: () => ({ incapacitated: false }),
  finishCombatAction: io.finished,
}));
beforeEach(() => {
  vi.clearAllMocks();
  io.save.mockReset();
  io.gm.mockResolvedValue({ failure: "unavailable" });
});
const profile = { emp: 8, humanPerception: 10 };
const voice = { cool: 8, acting: 10, persuasion: 10 };
const command = "65aa3897-f504-45aa-b021-ab24c9827729";
const field = (live: LiveEncounter) => ({ ...live, arena: battlefieldFor(live) });
function setup(recipe = "garage") {
  const site = LAST_CALL_SITES.find((s) => s.recipe === recipe);
  const live = sceneReviewEncounter(
    site
      ? composeEvacuation("closing", "north_heywood", site)
      : composeWarehouseManifest("warehouse-shutter", "north_heywood", 4),
  );
  live.origin = { version: 1 };
  const ids = live.state.order.filter((i) => live.state.combatants[i]!.side === "hostile");
  live.state.order = ["player", ...live.state.order.filter((i) => i !== "player")];
  live.state.activeIndex = 0;
  live.data["player"]!.position = { x: 11, y: 13 };
  live.data["player"]!.turn = {
    round: 1,
    metresMoved: 4,
    actionUsed: false,
    shotsThisRound: 0,
    shotWeaponId: null,
  };
  ids.forEach((id, n) => {
    live.data[id]!.position = site ? { x: 13, y: 13 + n * 2 } : { x: 11, y: 15 };
    live.data[id]!.attackSkill = 1 + n;
  });
  return { live, ids };
}
function refresh(live: LiveEncounter) {
  const payload = encounterSavePayload(live);
  return {
    ...live,
    data: Object.fromEntries(
      payload.combatants.map((c) => [
        c.id,
        combatantDataOf({ ...c, is_player: c.id === "player" } as EncounterCombatant),
      ]),
    ),
  };
}
async function assess(live: LiveEncounter, input: string, prior?: ScenePlan) {
  const idea = await readOpenIdea(live, input, prior);
  return { ...fieldReview(live, voice, idea.field!), plan: idea.field! };
}
it("distinguishes studying command from seeing a hypothetical exchange, including the saved desk", async () => {
  const job = generateJob(37587);
  const scene = composeAdventureScene({
    identity: "dispatch",
    locationKey: "reclamation_zone",
    name: "Inquiry",
    facts: getBeat(job, "climax").scene,
    enemies: job.force!.members.map(({ key, name, profile }) => ({
      key,
      name,
      profile: profile.key,
    })),
  })!;
  scene.context!.evidence = bindEvidence(scene.layout.arena, scene.context!);
  const live = sceneReviewEncounter(scene);
  live.origin = { version: 1 };
  const read = async (input: string) => {
    const idea = await interpretDispatch(input, "Luz Varela", [], undefined, {
      listeners: ["Ganger 1", "Ganger 2"],
      dispatcherPresent: true,
      custody: "desk",
      tried: [],
    });
    return fieldReview(live, voice, idea!.field!);
  };
  const first = await read(
    "I yell that payroll shorted one of them and watch who looks at whom to figure out which one’s in charge.",
  );
  expect(first.intel).toBe(true);
  expect(first.explanation).toContain("No chain of command");
  expect(first.options).toEqual([]);
  const second = await read(
    "I study both guards to work out which one could notice Luz passing me the document.",
  );
  expect(second.options).toEqual([{ move: "read" }]);
  expect(second.intel).toBe(false);
  expect(io.gm).not.toHaveBeenCalled();
});
it("retains an assisted conversation through a change of guard", async () => {
  const evidence = {
    technique: "engage" as const,
    method: "tax codes",
    purpose: "stops checking the desk",
  };
  const changed = await interpretDispatch(
    "Actually, give the same tedious tax lecture to Ganger 2.",
    "Luz Varela",
    [],
    {
      idea: "I drone on to Ganger 1 about tax codes until he stops checking the desk.",
      intent: { move: "talk", guard: "Ganger 1", evidence, via: "model" },
      selected: { move: "talk", guard: "Ganger 1" },
    },
    { listeners: ["Ganger 1", "Ganger 2"], dispatcherPresent: true, custody: "desk", tried: [] },
  );
  expect(changed).toMatchObject({ move: "talk", guard: "Ganger 2", evidence });
  expect(io.gm).not.toHaveBeenCalled();
});
it("grounds an improvised performance without making the player name a beneficiary", async () => {
  const { live } = setup();
  const first = await assess(
    live,
    "I put on my best insurance adjuster voice and ask the enforcer for a claim number.",
  );
  const reply = await assess(
    live,
    "The claim number is a bluff. I want him to hesitate even if I never get an answer.",
    first.plan,
  );
  const other = await assess(live, "The same pitch, but just the lookout instead.", reply.plan);
  for (const result of [first, reply])
    expect(result.delay).toMatchObject({
      personId: "player",
      method: "acting",
      listener: { id: "raider_one" },
    });
  expect(other.delay).toMatchObject({ method: "acting", listener: { id: "raider_two" } });
  expect(other.plan.limit).toBe("even if I never get an answer");
  expect(io.gm).not.toHaveBeenCalled();
});
it("keeps an unsupported exchange conditional, offers one real pause and never sends a signal", async () => {
  const { live } = setup(),
    before = structuredClone(live);
  const first = await assess(
    live,
    "I offer to broker the car handover once all three mechanics check in outside.",
  );
  const edit = await assess(
    live,
    "Nobody gets the car or keys before Ren, Val and Kit are all outside. I’m negotiating that condition with the collectors.",
    first.plan,
  );
  for (const r of [first, edit]) {
    expect(r.plan.limit).toContain("outside");
    expect(r.delay?.standstill).toBe(true);
    expect(r.appeal).toBeUndefined();
    expect(r.explanation).toContain("one opponent");
    expect(r.knowledge.filter((row) => row.text.includes("sq")).length).toBeGreaterThan(0);
  }
  expect(live).toEqual(before);
});
it.each(LAST_CALL_SITES)("answers from the right shift and actual paths in $name", async (site) => {
  const { live } = setup(site.recipe);
  const first = await assess(
    live,
    "I ask Ren to talk me through the usual closing routine so I can tell what’s out of place.",
  );
  const next = await assess(
    live,
    "I’m asking Ren from memory what normally happens at closing. There’s no paperwork involved.",
    first.plan,
  );
  for (const answer of [first, next]) {
    expect(answer.knowledge).toContainEqual({ source: "Shift routine", text: site.routine });
    expect(answer.plan.participant).toMatchObject({ name: "Ren Seo", role: "audience" });
    expect(answer.explanation).not.toMatch(/document|signature/);
  }
  const keys = await assess(
    live,
    "I ask Kit privately whether those keys are the only set, without asking for them.",
  );
  expect(keys.plan.aim).toBe("access");
  expect(keys.knowledge.some((k) => k.text.includes("customer’s keys"))).toBe(
    site.recipe === "garage",
  );
  expect(keys.delay).toBeUndefined();
  const welfare = await assess(
    live,
    "I ask Val whether anyone needs a hand walking before we make plans.",
  );
  expect(welfare.knowledge.filter((k) => k.text.includes("Unwounded"))).toHaveLength(3);
});
it.each(["manifest", "garage"])(
  "learns only visible Morale and spends exactly the Action in %s",
  (recipe) => {
    const { live, ids } = setup(recipe);
    const before = structuredClone(live);
    const view = nervePreview(field(live), profile)!;
    const result = stageNerve(live, profile, command, 100);
    expect(result.roll.success).toBe(true);
    expect(view.seen.map((c) => c.id)).toEqual(ids);
    expect(result.target.id).toBe(view.strongest!.id);
    expect(stageNerve(live, profile, command, 100)).toEqual(result);
    expect(live).toEqual(before);
    const reloaded = refresh(result.saved);
    expect(reloaded.data["player"]?.turn).toMatchObject({ metresMoved: 4, actionUsed: true });
    const receipt = readNerveEventData(result.data)!;
    expect(receipt.insights).toEqual(reloaded.data["player"]?.nerve?.insights);
    expect(receipt.insights.map((i) => i.id)).toEqual(ids);
    expect(
      receipt.insights.every((i) => result.summary.includes(live.state.combatants[i.id]!.name)),
    ).toBe(true);
    reloaded.state = { ...reloaded.state, round: reloaded.state.round + 1 };
    expect(() => stageNerve(reloaded, profile, command, 101)).toThrow();
    for (const id of ids) live.data[id]!.attackSkill = 50;
    const loss = stageNerve(live, profile, command, 200);
    expect(loss.roll.success).toBe(false);
    expect(refresh(loss.saved).data["player"]!.nerve).toEqual({
      round: 1,
      success: false,
      insights: [],
    });
    expect(
      readNerveEventData({ ...loss.data, nerve: { ...loss.data.nerve, success: true } }),
    ).toBeNull();
  },
);
it("does not read hidden people or invalid saved state", () => {
  const { live, ids } = setup();
  live.data[ids[0]!]!.position = { x: 31, y: 31 };
  const plan = nervePreview(field(live), profile)!;
  expect(plan.seen.map((c) => c.id)).toEqual(ids.slice(1));
  expect(
    readNerve({ round: 1, success: true, insights: [{ id: "bad", mentality: "invented" }] }),
  ).toBeUndefined();
  expect(
    readAttention({
      personId: "player",
      round: 1,
      at: { x: 1, y: 1 },
      method: "acting",
      standstill: true,
      status: "drawn",
    }),
  ).toBeUndefined();
  live.data["player"]!.turn!.actionUsed = true;
  expect(() => stageNerve(live, profile, command, 200)).toThrow();
});
it.each([true, false])(
  "applies a personal delay once through actual NPC handover · pause %s",
  async (pause) => {
    const { live, ids } = setup("manifest");
    const targetId = ids[0]!;
    const at = { ...live.data[targetId]!.position };
    const choice = {
      personId: "player",
      targetId,
      method: "persuasion" as const,
      ...(pause && { standstill: true as const }),
    };
    const result = stageIntervention(live, choice, voice, command, 100);
    expect(result.roll.success).toBe(true);
    const loaded = refresh(result.saved);
    expect(readIntervention(result.data)?.standstill).toBe(pause || undefined);
    expect(
      jobApproach([{ type: "skill_check", data: result.data }, { type: "encounter_ended" }], "Red"),
    ).toContain(pause ? "pause" : "bought time");
    expect(interventionPreview(field(loaded), voice, choice)?.reason).toBeTruthy();
    const answer = answerChallenge(field(loaded), targetId)!;
    if (pause) expect(answer.path).toEqual([at]);
    const after = await runNpcTurns("disposable", null, loaded, "spent");
    expect(after.live.data[targetId]!.attention?.status).toBe("answered");
    expect(
      after.lines.filter((line) =>
        line.includes(pause ? "honors the pause" : "answering your diversion"),
      ),
    ).toHaveLength(1);
    expect(answerChallenge(field(after.live), targetId)).toBeUndefined();
    expect(interventionPreview(field(after.live), voice, choice)?.reason).toContain("One attempt");
    expect(io.save).toHaveBeenCalledTimes(1);
  },
);
it("ties and losses buy no time and a fabricated Acting pause is illegal", () => {
  const { live, ids } = setup();
  const targetId = ids[0]!;
  const choice = {
    personId: "player",
    targetId,
    method: "persuasion" as const,
    standstill: true as const,
  };
  expect(() =>
    stageIntervention(live, { ...choice, method: "acting" }, voice, command, 100),
  ).toThrow();
  live.data[targetId]!.attackSkill = 50;
  const loss = stageIntervention(live, choice, voice, command, 100);
  expect(loss.roll.success).toBe(false);
  expect(answerChallenge(field(loss.saved), targetId)).toBeUndefined();
  live.data[targetId]!.attackSkill += loss.roll.margin;
  const tie = stageIntervention(live, choice, voice, command, 100);
  expect(tie.roll.margin).toBe(0);
  expect(tie.roll.success).toBe(false);
  expect(answerChallenge(field(tie.saved), targetId)).toBeUndefined();
});
it.each(["nerve", "observe", "bargain"] as const)(
  "retries %s and keeps the Journal and spend in one versioned request",
  async (kind) => {
    const { live, ids } = setup();
    const choice: RulingChoice =
      kind === "observe"
        ? { kind, ids }
        : kind === "bargain"
          ? {
              targetId: ids[0]!,
              personId: "player",
              method: "persuasion",
              standstill: true,
              bargain: true,
            }
          : kind;
    const bundle = {
      campaign: { id: "example" },
      encounter: live,
      vitals: { humanity_current: 70 },
      character: { stats: { emp: 7 }, gear: [], skills: [] },
      inventory: [],
      cyberware: [],
    } as unknown as CombatBundle;
    const input = { choice, bundle, commandId: command, submittedAt: 200 };
    const accepted: SaveEncounterPayload[] = [];
    io.save
      .mockRejectedValueOnce(new Error("offline"))
      .mockImplementation((p: SaveEncounterPayload) => {
        if (accepted.length) throw Error("encounter changed");
        accepted.push(p);
      });
    await expect(commitIntervention(input)).rejects.toThrow("offline");
    expect(accepted).toHaveLength(0);
    expect(io.finished).not.toHaveBeenCalled();
    await commitIntervention(input);
    expect(io.save.mock.calls[0]).toEqual(io.save.mock.calls[1]);
    expect(accepted[0]?.version).toBe(live.version);
    expect(accepted[0]?.events).toHaveLength(1);
    expect(accepted[0]?.events?.[0]).toMatchObject({ type: "skill_check" });
    await expect(commitIntervention(input)).rejects.toBeInstanceOf(EncounterChangedError);
    expect(accepted).toHaveLength(1);
    expect(io.finished).toHaveBeenCalledTimes(1);
  },
);
it("accepts grounded evidence for a novel pretext and refuses unsupported provider details", async () => {
  const { live } = setup();
  const input = "My long rambling opera audition ought to eat up the lookout’s afternoon.";
  const hint = {
    aim: "stall",
    approach: "acting",
    scope: "individual",
    actor: "player",
    purpose: "eat up the lookout’s afternoon",
    method: "rambling opera audition",
    limit: null,
  };
  io.gm
    .mockResolvedValueOnce(hint)
    .mockResolvedValueOnce({ ...hint, purpose: "stop both opponents" });
  const result = await readOpenIdea(live, input);
  expect(result.via).toBe("model");
  expect(fieldReview(live, voice, result.field!).delay).toMatchObject({
    personId: "player",
    listener: { name: "Night lookout" },
    method: "acting",
  });
  const ungrounded = await readOpenIdea(live, input);
  expect(ungrounded).toMatchObject({ via: "fallback", fallbackReason: "rejected" });
  const review = fieldReview(live, voice, ungrounded.field!);
  expect(review.delay).toBeUndefined();
  expect(review.appeal).toBeUndefined();
  expect(review.alternatives.map((a) => a.field.listener)).toEqual([
    "Night lookout",
    "Night lookout",
  ]);
  expect(io.save).not.toHaveBeenCalled();
});
it("keeps a clear direction separate from a suggestion and an actor's refusal", async () => {
  const { live } = setup();
  const veto = await assess(live, "Don't ask the lookout to buy us time.");
  expect(veto.plan.blocked).toBeTruthy();
  expect(veto.delay).toBeUndefined();
  expect(veto.alternatives).toEqual([]);
  const offer = await assess(
    live,
    "I offer the lookout a paid introduction to a better employer for sitting this one out.",
  );
  expect(offer.delay).toMatchObject({ standstill: true, listener: { name: "Night lookout" } });
  expect(offer.appeal).toBeUndefined();
  expect(offer.explanation).toContain("can’t bind");
  const compare = await assess(
    live,
    "I ask the two outside collectors separately what car they came for and compare their stories.",
  );
  expect(compare.intel).toBe(true);
  expect(compare.explanation).toContain("independent testimony");
  expect(io.save).not.toHaveBeenCalled();
});
it("reviews people in an unrelated scene without treating them as assigned escorts", async () => {
  const { live } = setup("manifest");
  const player = live.state.combatants["player"]!;
  live.state.order.push("vendor");
  live.state.combatants["vendor"] = {
    ...player,
    id: "vendor",
    name: "Miro Tan",
    side: "neutral",
    isPlayer: false,
  };
  live.data["vendor"] = { ...live.data["player"]!, key: "vendor", position: { x: 13, y: 13 } };
  const state = structuredClone(live);
  const welfare = await assess(live, "I ask Miro if anyone needs assistance.");
  expect(welfare.plan.participant?.name).toBe("Miro Tan");
  expect(welfare.knowledge).toContainEqual({ source: "Miro Tan", text: "Unwounded" });
  expect(welfare.protection).toBeUndefined();
  const plan = await assess(
    live,
    "I make a scene to buy Miro time and keep the depot guard occupied.",
  );
  expect(plan.delay).toMatchObject({ personId: "player", listener: { name: "Depot guard" } });
  expect(plan.protection).toBeUndefined();
  expect(live).toEqual(state);
  expect(io.save).not.toHaveBeenCalled();
});
it("leaves the use of routine props and delegated comparisons to the scene reader", () => {
  const cast = { people: ["Tess"], opponents: ["Desk clerk"] };
  expect(
    reviewScenePlan("I ask Tess to send the clerk a routine pickup notice.", cast),
  ).toBeUndefined();
  expect(reviewScenePlan("I ask the clerk to compare pay with her partner.", cast)).toBeUndefined();
  expect(reviewScenePlan("I ask Tess what normally happens at the front counter.", cast)?.aim).toBe(
    "routine",
  );
});
it("transfers intent to a different cast without a scene id or prewritten line", () => {
  const cast = { people: ["Miro", "Jules"], opponents: ["Night porter", "Floor manager"] };
  const before = reviewScenePlan(
    "I want the floor manager to hesitate. I fake a call from the booking agency.",
    cast,
  )!;
  const after = reviewScenePlan(
    "Use that same act with the porter instead.",
    cast,
    undefined,
    before,
  );
  expect(after).toMatchObject({
    aim: "stall",
    listener: "Night porter",
    approach: "acting",
    actor: "player",
  });
  expect(reviewScenePlan("Can Jules tell me whether Miro can walk unaided?", cast)?.aim).toBe(
    "welfare",
  );
  expect(reviewScenePlan("I study the ushers to see who is calling the shots", cast)?.aim).toBe(
    "leadership",
  );
  expect(reviewScenePlan("I ask whether there is a spare badge at the coat check", cast)?.aim).toBe(
    "access",
  );
});
it.each(["manifest", "garage"])(
  "reads composure once in %s, saves the roll and keeps the cast intact",
  (recipe) => {
    const { live, ids } = setup(recipe);
    const before = structuredClone(live);
    const choice = { kind: "observe" as const, ids };
    const preview = observationPreview(field(live), profile, choice)!;
    expect(preview.reason).toBeNull();
    expect(preview.strongest.c.id).toBe(ids.at(-1));
    const result = stageObservation(live, choice, profile, command, 100);
    const again = stageObservation(live, choice, profile, command, 100);
    expect(result.roll).toEqual(again.roll);
    expect(result.roll.success).toBe(true);
    const loaded = refresh(result.saved);
    const finding = loaded.data["player"]!.observation!;
    expect(readObservationEventData(result.data)).toMatchObject(finding);
    expect(finding.tells.map((t) => t.id)).toEqual(ids);
    expect(tellText(finding, ids[0]!)).toContain("Resolve");
    expect(loaded.data["player"]!.turn).toMatchObject({ actionUsed: true, metresMoved: 4 });
    expect(result.saved.state).toEqual(live.state);
    expect(result.saved.data[ids[0]!]).toEqual(live.data[ids[0]!]);
    expect(live).toEqual(before);
    loaded.state = { ...loaded.state, round: loaded.state.round + 1 };
    expect(() => stageObservation(loaded, { kind: "probe", ids }, profile, command, 100)).toThrow();
    for (const id of ids) live.data[id]!.attackSkill = 50;
    const loss = stageObservation(live, choice, { emp: 0, humanPerception: 0 }, command, 100);
    expect(refresh(loss.saved).data["player"]!.observation).toMatchObject({
      success: false,
      tells: [],
    });
    expect(readObservation({ ...finding, success: false })).toBeUndefined();
    expect(
      readObservationEventData({
        ...result.data,
        observation: { ...result.data.observation, margin: 0 },
      }),
    ).toBeNull();
  },
);
it("keeps the named bystander, checks range for a cue and never substitutes a visible rival", () => {
  const { live } = setup();
  const id = live.state.order.find((i) => live.state.combatants[i]!.side === "neutral")!;
  const choice = { kind: "probe" as const, ids: [id] };
  live.data[id]!.position = { x: 13, y: 13 };
  expect(stageObservation(live, choice, profile, command, 100).target.id).toBe(id);
  live.data[id]!.position = { x: 31, y: 13 };
  expect(observationPreview(field(live), profile, choice)?.reason).toContain("heard");
  expect(() => stageObservation(live, choice, profile, command, 100)).toThrow();
  for (const ids of [[], [id, id], ["player"], ["absent"]])
    expect(() => stageObservation(live, { ...choice, ids }, profile, command, 100)).toThrow();
});

it("a conditional bargain survives reload, gives ground once and lapses if approached", async () => {
  const { live, ids } = setup("manifest");
  const targetId = ids[0]!;
  const choice = {
    targetId,
    personId: "player",
    standstill: true,
    bargain: true,
    method: "persuasion",
  } as const;
  const before = structuredClone(live);
  const result = stageIntervention(live, choice, voice, command, 100);
  expect(result.roll.success).toBe(true);
  expect(live).toEqual(before);
  expect(readIntervention(result.data)?.bargain).toBe(true);
  const loaded = refresh(result.saved);
  expect(loaded.data[targetId]!.attention?.bargain).toBe(true);
  const answer = answerChallenge(field(loaded), targetId)!;
  expect(answer.mark.bargain).toBe(true);
  expect(answer.path).toHaveLength(2);
  expect(answer.path.at(-1)).not.toEqual(loaded.data[targetId]!.position);
  const closer = structuredClone(loaded);
  closer.data["player"]!.position = { x: 11, y: 14 };
  expect(answerChallenge(field(closer), targetId)?.lapsed).toBe(true);
  const broken = await runNpcTurns("disposable", null, closer, "spent");
  expect(broken.lines.join(" ")).toContain("calls off the bargain");
  expect(answerChallenge(field(broken.live), targetId)).toBeUndefined();
  const after = await runNpcTurns("disposable", null, loaded, "spent");
  expect(after.lines.join(" ")).toContain("gives ground as agreed");
  expect(after.live.data[targetId]!.position).toEqual(answer.path.at(-1));
  expect(answerChallenge(field(after.live), targetId)).toBeUndefined();
  live.data[targetId]!.attackSkill = 50;
  const loss = stageIntervention(live, choice, { cool: 0, persuasion: 0, acting: 0 }, command, 100);
  expect(loss.roll.success).toBe(false);
  expect(answerChallenge(field(loss.saved), targetId)).toBeUndefined();
  expect(readAttention({ ...answer.mark, standstill: undefined })).toBeUndefined();
  expect(() =>
    stageIntervention(live, { ...choice, method: "acting" }, voice, command, 100),
  ).toThrow();
});
