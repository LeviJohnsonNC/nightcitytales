import { expect, it, vi } from "vitest";
import { getCampaign } from "../campaigns";

const stored = vi.hoisted(() => ({
  hp_current: 40,
  hp_max: 40,
  seriously_wounded_threshold: 20,
  wound_state: "light",
}));

vi.mock("../client", () => ({
  backendClient: {
    from: (table: string) => {
      const data = table === "campaigns" ? { id: "c" } : table === "campaign_vitals" ? stored : [];
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: async () => ({ data, error: null }),
        then: (resolve: (result: { data: unknown; error: null }) => void) =>
          resolve({ data, error: null }),
      };
      return chain;
    },
  },
}));

it("reads full HP as unwounded on a save that rested before the fix", async () => {
  const full = await getCampaign("c");
  expect(full?.vitals).toMatchObject({ hp_current: 40, wound_state: "none" });
  expect(stored.wound_state).toBe("light");
});
