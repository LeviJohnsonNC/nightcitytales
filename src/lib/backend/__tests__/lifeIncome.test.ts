import { expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("../client", () => ({ backendClient: { rpc } }));
const { lifeIncomeDay } = await import("../campaigns");

it("distinguishes an empty payday, a missing RPC and a failed read", async () => {
  rpc.mockResolvedValueOnce({ data: [], error: null });
  expect(await lifeIncomeDay("campaign", 5)).toEqual([]);
  expect(rpc).toHaveBeenCalledWith("life_income_day", { p_campaign: "campaign", p_day: 5 });

  rpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST202", message: "missing" } });
  expect(await lifeIncomeDay("campaign", 5)).toBeNull();

  rpc.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "access denied" } });
  await expect(lifeIncomeDay("campaign", 5)).rejects.toThrow("access denied");
});
