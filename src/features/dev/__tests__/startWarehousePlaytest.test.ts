import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  GARAGE_HOLDOUT,
  GARAGE_PLAYTEST_LAYOUT,
  WAREHOUSE_MANIFEST,
  WAREHOUSE_OFFERED,
} from "@/engine";
import { startCampaignForCharacter } from "@/features/campaign/newCampaign";
import {
  appendCampaignEvent,
  deleteCharacter,
  getCampaign,
  getCharacter,
  saveCompleteCharacter,
  setCampaignClock,
  setCampaignFlag,
  setCampaignPhase,
  updateCampaignVitals,
  upsertSituations,
  type FullCampaign,
  type FullCharacter,
} from "@/lib/backend";
import {
  startGaragePlaytest,
  startInquiryPlaytest,
  startRentDeadlinePlaytest,
  startWarehousePlaytest,
} from "../startWarehousePlaytest";

vi.mock("@/lib/backend", () => ({
  appendCampaignEvent: vi.fn(),
  deleteCharacter: vi.fn(),
  getCampaign: vi.fn(),
  getCharacter: vi.fn(),
  saveCompleteCharacter: vi.fn(),
  setCampaignClock: vi.fn(),
  setCampaignFlag: vi.fn(),
  setCampaignPhase: vi.fn(),
  updateCampaignVitals: vi.fn(),
  upsertSituations: vi.fn(),
}));
vi.mock("@/features/campaign/newCampaign", () => ({ startCampaignForCharacter: vi.fn() }));
vi.mock("@/features/opening/openingOps", () => ({ OPENING_FLAG: "opening_choice" }));

describe("authored combat playtest setup", () => {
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

  it("offers the Reclamation Zone inquiry without accepting it or starting a fight", async () => {
    await expect(startInquiryPlaytest()).resolves.toBe("new-campaign");
    expect(setCampaignPhase).toHaveBeenCalledExactlyOnceWith("new-campaign", "hook");
    expect(appendCampaignEvent).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        type: "hook_offered",
        summary: expect.stringContaining("Quiet inquiry in Reclamation Zone"),
        data: expect.objectContaining({ missionId: "job-000092d3", payout: 1250 }),
      }),
    );
  });

  it("freezes the selected garage layout before posting its real offer", async () => {
    await expect(startGaragePlaytest(2)).resolves.toBe("new-campaign");
    expect(setCampaignFlag).toHaveBeenCalledWith("new-campaign", GARAGE_PLAYTEST_LAYOUT, 2);
    expect(upsertSituations).toHaveBeenCalledWith("new-campaign", [
      expect.objectContaining({
        data: expect.objectContaining({ missionId: GARAGE_HOLDOUT.id, payout: 500 }),
      }),
    ]);
  });

  it("refuses unknown garage layouts before creating a character", async () => {
    await expect(startGaragePlaytest(8)).rejects.toThrow("Choose a garage layout.");
    expect(saveCompleteCharacter).not.toHaveBeenCalled();
  });

  it.each([
    ["ordinary", undefined],
    ["timed", 59],
  ] as const)(
    "starts the %s rent scenario with the matching offer terms",
    async (_label, dueDay) => {
      vi.mocked(getCampaign).mockResolvedValue({
        campaign: { day: 1, bills_paid_through_day: 0, location_key: "little_europe" },
        vitals: { hp_current: 40, hp_max: 40, seriously_wounded_threshold: 20 },
      } as unknown as FullCampaign);
      vi.mocked(getCharacter).mockResolvedValue({
        character: { role: "solo" },
      } as unknown as FullCharacter);

      await expect(
        startRentDeadlinePlaytest({ expiringOffer: dueDay !== undefined }),
      ).resolves.toBe("new-campaign");

      expect(setCampaignFlag).toHaveBeenCalledWith("new-campaign", "opening_choice", "just_living");
      expect(setCampaignClock).toHaveBeenCalledExactlyOnceWith("new-campaign", {
        day: 58,
        minute: 18 * 60,
      });
      expect(updateCampaignVitals).toHaveBeenCalledExactlyOnceWith("new-campaign", {
        eurobucks: 995,
        hp_current: 18,
        wound_state: "serious",
      });
      expect(upsertSituations).toHaveBeenCalledExactlyOnceWith("new-campaign", [
        expect.objectContaining({
          category: "hook",
          status: "live",
          ...(dueDay !== undefined ? { dueDay } : {}),
          data: expect.objectContaining({ missionId: "job-00000090", payout: 600 }),
        }),
      ]);
      if (dueDay === undefined) {
        expect(vi.mocked(upsertSituations).mock.calls[0]?.[1][0]?.dueDay).toBeUndefined();
      }
      expect(appendCampaignEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          campaign_id: "new-campaign",
          type: "life_narration",
          data: expect.objectContaining({ day: 58, at: "little_europe" }),
        }),
      );
      expect(setCampaignPhase).toHaveBeenCalledExactlyOnceWith("new-campaign", "hook");
    },
  );

  it("cleans up the disposable rent character if seeding vitals fails", async () => {
    vi.mocked(getCampaign).mockResolvedValue({
      campaign: {},
      vitals: { hp_max: 40, seriously_wounded_threshold: 20 },
    } as unknown as FullCampaign);
    vi.mocked(getCharacter).mockResolvedValue({
      character: { role: "solo" },
    } as unknown as FullCharacter);
    vi.mocked(updateCampaignVitals).mockRejectedValue(new Error("could not save wound"));

    await expect(startRentDeadlinePlaytest()).rejects.toThrow("could not save wound");
    expect(deleteCharacter).toHaveBeenCalledExactlyOnceWith("new-character");
    expect(setCampaignPhase).not.toHaveBeenCalled();
  });

  it("removes the newly created character if setup fails before opening the offer", async () => {
    vi.mocked(upsertSituations).mockRejectedValue(new Error("failed to post offer"));

    await expect(startWarehousePlaytest()).rejects.toThrow("failed to post offer");

    expect(deleteCharacter).toHaveBeenCalledExactlyOnceWith("new-character");
    expect(setCampaignPhase).not.toHaveBeenCalled();
  });
});
