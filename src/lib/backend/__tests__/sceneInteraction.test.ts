import { beforeEach, expect, it, vi } from "vitest";
import { resolveSkillCheck } from "@/engine/skillCheck";
import { recordSceneInteraction } from "../encounters";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../client", () => ({ backendClient: { rpc } }));
beforeEach(() => rpc.mockReset());

const request = {
  encounter_id: "fight",
  commandId: "broadcast",
  command: "decoy",
  target: "secondary",
  version: 7,
  turn: { round: 2, actionUsed: true, shotsThisRound: 0, shotWeaponId: null, metresMoved: 4 },
  skillId: "acting",
  expectedLuck: null,
  luckSpent: 2,
  roll: resolveSkillCheck(
    {
      statLabel: "COOL",
      statValue: 6,
      skillLabel: "Acting",
      skillValue: 1,
      modifiers: [{ label: "Luck", value: 2 }],
      dv: 13,
    },
    () => 0.5,
  ),
} as const;

it("replays the exact decoy after a lost response and returns the saved reaction separately from the dice", async () => {
  const reaction = "Street enforcer takes the bait — Stage door.";
  const receipt = {
    id: request.commandId,
    summary: reaction + " " + request.roll.formula,
    roll: request.roll,
    data: { reaction },
  };
  rpc
    .mockResolvedValueOnce({ status: 504 })
    .mockResolvedValueOnce({ status: 200, data: { current: false, receipt } });
  await expect(recordSceneInteraction(request)).resolves.toEqual({
    current: false,
    receipt,
    line: reaction,
  });
  expect(rpc.mock.calls).toEqual([
    ["record_scene_interaction", { payload: request }],
    ["record_scene_interaction", { payload: request }],
  ]);
});

it("passes back a stale decoy without issuing another request", async () => {
  rpc.mockResolvedValue({ status: 409, error: { code: "PT409" } });
  await expect(recordSceneInteraction(request)).resolves.toBeNull();
  expect(rpc).toHaveBeenCalledTimes(1);
});
