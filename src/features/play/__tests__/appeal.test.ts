import { expect, it, vi } from "vitest";
import {
  battlefieldFor,
  composeEvacuation,
  composeWarehouseManifest,
  LAST_CALL_SITES,
} from "@/engine";
import { appealPreview, readAppeal } from "@/engine/appeal";
import { readAppealEventData } from "@/engine/ledger";
import { jobApproach } from "@/engine/jobApproach";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { encounterSavePayload } from "@/features/campaign/encounterState";
import type { EncounterCombatant } from "@/lib/backend";
import { combatantDataOf } from "../encounterModel";
import { stageAppeal } from "../intervention";
import { fieldQuestion, readOpenIdea } from "../sceneIdea";
import { fieldReview } from "../fieldReview";

const classify = vi.hoisted(() => vi.fn());
vi.mock("@/features/gm/protectionIdea.server", () => ({ sceneIdeaFn: classify }));

const voice = { cool: 8, persuasion: 10, acting: 4 };
const id = "65aa3897-f504-45aa-b021-ab24c9827729";
function setup(garage = false) {
  const scene = garage
    ? composeEvacuation(
        "closing",
        "north_heywood",
        LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
      )
    : composeWarehouseManifest("warehouse-shutter", "north_heywood", 4);
  const live = sceneReviewEncounter(scene);
  live.origin = { version: 1 };
  live.data["player"]!.position = { x: 11, y: 13 };
  live.data["player"]!.turn = {
    round: 1,
    metresMoved: 4,
    actionUsed: false,
    shotsThisRound: 0,
    shotWeaponId: null,
  };
  const guards = live.state.order.filter((i) => live.state.combatants[i]?.side === "hostile");
  guards.forEach((i, n) => {
    live.data[i]!.position = garage ? { x: 13, y: n === 0 ? 13 : 15 } : { x: 11, y: 15 };
    live.data[i]!.attackSkill = n + 1;
  });
  return { live, guards };
}
it.each([true, false])(
  "uses live listeners and the same opposed roll across the rescue and warehouse · garage %s",
  async (garage) => {
    const { live, guards } = setup(garage);
    const before = structuredClone(live);
    const plan = await readOpenIdea(live, "Let’s all walk away together.");
    expect(plan.field?.aim).toBe("withdraw");
    const check = fieldReview(live, voice, plan.field!).appeal!;
    expect(check.listeners.map((g) => g.id)).toEqual(guards);
    expect(check.strongest?.id).toBe(guards.at(-1));
    const result = stageAppeal(live, voice, id, 200);
    expect(stageAppeal(live, voice, id, 200)).toEqual(result);
    expect(live).toEqual(before);
    expect(result.saved.data["player"]?.turn).toMatchObject({ actionUsed: true, metresMoved: 4 });
    expect(result.target.name).toBe(check.strongest!.name);
    const payload = encounterSavePayload(result.saved);
    const row = payload.combatants.find((c) => c.id === "player")!;
    const after = combatantDataOf({ ...row, is_player: true } as EncounterCombatant);
    expect(after.appeal).toEqual({ round: 1, success: result.roll.success, listeners: guards });
    expect(readAppealEventData(result.data)?.success).toBe(result.roll.success);
    expect(
      jobApproach(
        [{ type: "skill_check", data: result.data }, { type: "encounter_ended" }],
        "Player",
      ),
    ).toContain("walk away");
    result.saved.state.round++;
    expect(() => stageAppeal(result.saved, voice, id, 201)).toThrow();
  },
);
it("cannot reach through distance, choose one listener for a public appeal or spend a used Action", () => {
  const { live, guards } = setup(true);
  const preview = () => appealPreview({ ...live, arena: battlefieldFor(live) }, voice)!;
  live.data[guards[0]!]!.position = { x: 31, y: 31 };
  expect(preview().listeners.map((c) => c.id)).toEqual(guards.slice(1));
  live.data["player"]!.turn!.actionUsed = true;
  expect(() => stageAppeal(live, voice, id, 123)).toThrow();
  live.data["player"]!.turn!.actionUsed = false;
  live.data[guards[1]!]!.position = { x: 29, y: 29 };
  expect(preview().strongest).toBeUndefined();
  expect(() => stageAppeal(live, voice, id, 123)).toThrow();
});
it("records refusal and consumes the attempt without scheduling morale", () => {
  const { live, guards } = setup(true);
  live.data[guards[0]!]!.attackSkill = 40;
  const result = stageAppeal(live, voice, id, 123);
  expect(result.roll.success).toBe(false);
  expect(result.saved.data["player"]!.appeal?.success).toBe(false);
  expect(result.saved.data["player"]!.turn?.actionUsed).toBe(true);
  expect(
    readAppeal({ ...result.saved.data["player"]!.appeal, listeners: ["a", "a"] }),
  ).toBeUndefined();
  expect(
    readAppealEventData({ ...result.data, appeal: { ...result.data.appeal, margin: 10 } }),
  ).toBeNull();
});
it("checks visibility from the actual field, without a skill check or an invented report", async () => {
  const { live, guards } = setup(true);
  const before = structuredClone(live);
  const field = (await readOpenIdea(live, "Check my line of sight from here.")).field!;
  const preview = fieldReview(live, voice, field);
  expect(preview.sight.map((c) => c.id)).toEqual(guards);
  expect(preview.options).toEqual([]);
  expect(preview.appeal).toBeUndefined();
  expect(live).toEqual(before);
});
it("only sends roster names and wording, and keeps failed interpretations out of ordinary turns", async () => {
  const { live } = setup(true);
  const input = "I propose we all get back to our families in one piece.";
  expect(fieldQuestion(input)).toBe(true);
  classify
    .mockResolvedValueOnce({
      aim: "withdraw",
      actor: "player",
      scope: "group",
      purpose: "get back to our families",
      limit: "in one piece",
      method: null,
      approach: null,
    })
    .mockRejectedValueOnce(new Error("offline"));
  const plan = await readOpenIdea(live, input);
  expect(plan).toMatchObject({ via: "model", field: { aim: "withdraw" } });
  expect(Object.keys(classify.mock.calls[0]![0].data).sort()).toEqual([
    "input",
    "opponents",
    "people",
  ]);
  expect(await readOpenIdea(live, input)).toMatchObject({
    via: "fallback",
    field: { aim: "unknown" },
  });
});
it.each([
  "I move towards the guard",
  "End turn",
  "I use Basic Tech to reopen the shutter",
  "I hold my action",
  "I take the manifest",
  "Send the crew to Reception",
  "I try First Aid",
])("leaves existing controls in charge of %s", (input) => expect(fieldQuestion(input)).toBe(false));
