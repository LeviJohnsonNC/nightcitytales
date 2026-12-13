import { it, expect } from "vitest";
import type { manifestRoutes } from "@/engine";
import { routeReason } from "../combatBoard/routeReason";
it("distinguishes time and route gates without disclosing an actor", () => {
  const routes = {
    blocked: { exit: { reason: "occupied", path: [] }, service: { reason: "terrain", path: [] } },
    pickup: { cost: 0 },
    door: { cost: 4, next: { col: 1, row: 2 } },
  } as unknown as ReturnType<typeof manifestRoutes>;
  expect(routeReason(routes, "exit", true, false)).toBe("Wait for your turn");
  expect(routeReason(routes, "exit", false, false)).toBe("Move spent");
  expect(routeReason(routes, "exit", false, true)).toBe("Someone blocks the way");
  expect(routeReason(routes, "service", false, true)).toBe("No open path");
  expect(routeReason(routes, "pickup", false, true)).toBe("Already here");
  expect(routeReason(routes, "door", false, true)).toBeNull();
});
