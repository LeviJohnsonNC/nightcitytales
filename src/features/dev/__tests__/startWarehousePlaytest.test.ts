import { beforeEach, describe, expect, it, vi } from "vitest";
import { WAREHOUSE_MANIFEST, WAREHOUSE_OFFERED } from "@/engine";
import { startCampaignForCharacter } from "@/features/campaign/newCampaign";
import {
  appendCampaignEvent,
  deleteCharacter,
  saveCompleteCharacter,
  setCampaignFlag,
  setCampaignPhase,
  upsertSituations,
} from "@/lib/backend";
import { startWarehousePlaytest } from "../startWarehousePlaytest";

vi.mock("@/lib/backend", () => ({
  appendCampaignEvent: vi.fn(),
  deleteCharacter: vi.fn(),
  saveCompleteCharacter: vi.fn(),
  setCampaignFlag: vi.fn(),
  setCampaignPhase: vi.fn(),
  upsertSituations: vi.fn(),
}));
vi.mock("@/features/campaign/newCampaign", () => ({ startCampaignForCharacter: vi.fn() }));
vi.mock("@/features/opening/openingOps", () => ({ OPENING_FLAG: "opening_choice" }));

describe("warehouse playtest setup", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(saveCompleteCharacter).mockResolvedValue("new-character");
    vi.mocked(startCampaignForCharacter).mockResolvedValue("new-campaign");
  });

  it("posts the real warehouse offer on a new character's campaign", async () => {
    await expect(startWarehousePlaytest()).resolves.toBe("new-campaign");

    expect(saveCompleteCharacter).toHaveBeenCalledWith(
      expect.objectContaining({
        draft_id: null,
        stats: expect.objectContaining({ move: 6, hp_max: 40 }),
      }),
    );
    expect(startCampaignForCharacter).toHaveBeenCalledWith({
      id: "new-character",
      name: "Warehouse Playtest",
      handle: null,
    });
    expect(setCampaignFlag).toHaveBeenCalledWith("new-campaign", "opening_choice", "take_work");
    expect(setCampaignFlag).toHaveBeenCalledWith("new-campaign", WAREHOUSE_OFFERED, true);
    expect(upsertSituations).toHaveBeenCalledWith("new-campaign", [
      expect.objectContaining({
        category: "hook",
        status: "live",
        data: expect.objectContaining({ missionId: WAREHOUSE_MANIFEST.id, payout: 500 }),
      }),
    ]);
    expect(appendCampaignEvent).toHaveBeenCalledWith(
      expect.objectContaining({ campaign_id: "new-campaign", type: "hook_offered" }),
    );
    expect(setCampaignPhase).toHaveBeenCalledExactlyOnceWith("new-campaign", "hook");
    expect(deleteCharacter).not.toHaveBeenCalled();
  });

  it("removes the newly created character if setup fails before opening the offer", async () => {
    vi.mocked(upsertSituations).mockRejectedValue(new Error("failed to post offer"));

    await expect(startWarehousePlaytest()).rejects.toThrow("failed to post offer");

    expect(deleteCharacter).toHaveBeenCalledExactlyOnceWith("new-character");
    expect(setCampaignPhase).not.toHaveBeenCalled();
  });
});
