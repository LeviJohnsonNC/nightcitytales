import { describe, expect, it } from "vitest";
import { CYBERWARE, looseId } from "../catalog";
import { planCyberwareInstall, planCyberwarePlacement } from "../cyberwareInstall";
import { asInstalled, chromeToll, fitAll } from "../firstChrome";
import { previewCyberware, removedWith, type FittingRoom } from "../cyberwarePreview";
import { humanityForecast } from "../humanityForecast";

const room: FittingRoom = { installed: [], humanity: 36, cash: 3840 };
const chair = { roleId: "netrunner", way: null };
const withParts = (...ids: string[]) => ({ ...room, installed: asInstalled(fitAll(ids)) });

describe("an estimate without a roll", () => {
  it("shows the exact drop point and odds on Zero's socket", () => {
    const plan = previewCyberware(withParts("sandevistan"), "chipware_socket");
    expect(plan.strips[0]).toMatchObject({ existing: { used: 1 }, used: 2, free: 3 });
    expect(plan.strips[0]?.slots[1]).toMatchObject({
      proposed: true,
      row: { itemId: "chipware_socket" },
    });
    expect(plan.cashAfter).toBe(3340);
    expect(plan.forecast).toMatchObject({
      total: 36,
      firstDrop: { humanity: 29, emp: 2, loss: 7, ways: 6 },
      best: { humanity: 34 },
      worst: { humanity: 24 },
      empChance: 21 / 36,
    });
  });
  it("rounds up each half die before summing a pair, even with a steady hand", () => {
    const plain = humanityForecast(30, ["1d6/2", "1d6/2"]);
    expect(plain.outcomes.map((o) => o.ways)).toEqual([4, 8, 12, 8, 4]);
    const steady = humanityForecast(30, ["1d6/2", "1d6/2"], true);
    expect(steady.total).toBe(36 ** 2);
    expect(steady.outcomes.map((o) => o.ways)).toEqual([400, 480, 304, 96, 16]);
    expect(humanityForecast(36, ["2d6"], true).empChance).toBe(441 / 1296);
  });
  it("reports zero loss and unknown saves honestly, and preserves overshoot for risk", () => {
    expect(humanityForecast(36, [null, 0]).outcomes).toMatchObject([{ loss: 0, ways: 1, emp: 3 }]);
    expect(humanityForecast(0, [1]).worst).toMatchObject({ humanity: 0, risk: true });
    expect(previewCyberware({ ...room, humanity: null, cash: null }, "neural_link")).toMatchObject({
      forecast: null,
      cashAfter: null,
    });
  });
  it("counts both eyes and both optics at fixed cost and Humanity in the chair", () => {
    const plan = previewCyberware({ ...room, humanity: 60, chair }, "virtuality");
    expect(plan.cost).toBe(400);
    expect(plan.forecast?.outcomes).toMatchObject([{ loss: 18, humanity: 42, emp: 4 }]);
    expect(plan.forecast?.best.humanity).toBe(
      chromeToll(60, fitAll(["virtuality"])).humanityCurrent,
    );
    expect(plan.steps.map((s) => s.quantity)).toEqual([1, 1, 2]);
    expect(plan.strips.map((s) => s.used)).toEqual([1, 1]);
    expect(plan.next?.item.id).toBe("cybereye");
    expect(plan.target?.rows.map((r) => r.foundationId)).toEqual(["chrome-0", "chrome-1"]);
  });
  it("uses a real saved eye once, prices the missing eye, and honors a loose part of the pair", () => {
    const saved = [
      { id: "eye-uuid", itemId: "cybereye", foundationId: null },
      { id: "scope-uuid", itemId: "targeting_scope", foundationId: "eye-uuid" },
    ];
    const plan = previewCyberware(
      { ...room, installed: saved, inventory: [{ item_id: looseId("virtuality"), quantity: 1 }] },
      "virtuality",
    );
    expect(plan.steps.map((s) => [s.item.id, s.cost, s.brought])).toEqual([
      ["cybereye", 100, 0],
      ["virtuality", 100, 1],
    ]);
    expect(plan.strips).toMatchObject([
      { id: "eye-uuid", used: 2 },
      { id: "chrome-0", used: 1 },
    ]);
    expect(plan.added).toHaveLength(3);
    expect(saved).toHaveLength(2);
    expect(plan.target?.rows.map((r) => r.foundationId)).toContain("eye-uuid");
  });
  it("offers both limbs when needed and reuses an existing one before pricing a new limb", () => {
    const arm = previewCyberware(room, "plastic_covering");
    const leg = previewCyberware(room, "plastic_covering", [], "cyberleg");
    expect(arm.alternatives).toEqual(["cyberarm", "cyberleg"]);
    expect(arm.added.map((row) => row.itemId)).toEqual(["cyberarm", "plastic_covering"]);
    expect(leg.added.map((row) => row.itemId)).toEqual(["cyberleg", "plastic_covering"]);
    expect(leg.cost).toBeLessThan(arm.cost);
    const owned = previewCyberware(withParts("cyberarm"), "plastic_covering", [], "cyberleg");
    expect(owned.alternatives).toEqual([]);
    expect(owned.added).toMatchObject([{ itemId: "plastic_covering", foundationId: "chrome-0" }]);
    // A corrupted bookmark cannot inject an unrelated prerequisite.
    expect(previewCyberware(room, "plastic_covering", [], "cybereye").added).toEqual(arm.added);
  });

  it("shows the existing eye alongside a new one when fitting the missing foundation", () => {
    const plan = previewCyberware(withParts("targeting_scope"), "cybereye");
    expect(plan.fittedCount).toBe(1);
    expect(plan.strips).toMatchObject([
      { id: "chrome-0", targeted: false, used: 1 },
      { id: "chrome-2", targeted: true, used: 0 },
    ]);
    expect(plan.cost).toBe(100);
  });
  it("removing a second pair or its foundation keeps the first pair intact", () => {
    const two = withParts("virtuality", "cybereye", "cybereye", "virtuality");
    expect(removedWith(two.installed, "virtuality").map((r) => r.id)).toEqual([
      "chrome-6",
      "chrome-7",
    ]);
    expect(removedWith(two.installed, "cybereye").map((r) => r.id)).toEqual([
      "chrome-5",
      "chrome-6",
      "chrome-7",
    ]);
  });
  it("doesn't spend a single loose prerequisite or after-hours invitation twice", () => {
    const plan = previewCyberware(
      { ...room, waiting: true, inventory: [{ item_id: looseId("cybereye"), quantity: 1 }] },
      "virtuality",
    );
    expect(plan.steps.map((s) => [s.cost, s.recoveryDays])).toEqual([
      [0, 0],
      [100, 1],
      [200, 0],
    ]);
    expect(plan.cost).toBe(300);
  });
  it("explains a full base, conflicts, unavailable chips, grafts and nested requirements", () => {
    const busy = previewCyberware(
      withParts("targeting_scope", "teleoptics"),
      "low_light_infrared_uv",
    );
    expect(busy.strips[0]?.tooSmall).toBe(true);
    expect(busy.needsBase).toBe(true);
    expect(previewCyberware(withParts("sandevistan"), "kerenzikov").conflict?.conflict.itemId).toBe(
      "sandevistan",
    );
    const chip = previewCyberware(room, "pain_editor");
    expect(chip.chip).toBe(true);
    expect(chip.steps.map((s) => s.item.id)).toEqual([
      "neural_link",
      "chipware_socket",
      "pain_editor",
    ]);
    expect(chip.forecast).toBeNull();
    const beta = previewCyberware({ ...room, cash: 0 }, "implanted_linear_frame_beta");
    expect(beta.graft?.short).toBe(2);
    expect(beta.next?.item.id).toBe("grafted_muscle_bone_lace");
    expect(beta.short).toBe(beta.cost);
    expect(removedWith(beta.added, beta.next!.item.id).map((r) => r.itemId)).toContain(
      "implanted_linear_frame_beta",
    );
    expect(removedWith(withParts("virtuality").installed, "cybereye").map((r) => r.itemId)).toEqual(
      ["cybereye", "virtuality", "virtuality"],
    );
  });
  it("sends the selected foundation through to actual placement, without changing the other eye", () => {
    const two = withParts("cybereye", "cybereye");
    const preferred = ["chrome-1"];
    expect(previewCyberware(two, "targeting_scope", preferred).added[0]?.foundationId).toBe(
      preferred[0],
    );
    expect(
      planCyberwareInstall({
        installed: two.installed,
        preferredFoundationIds: preferred,
        itemId: "targeting_scope",
        humanityCurrent: 50,
        eurobucks: 500,
        disposition: 1,
        phase: "life",
        clock: { day: 2, minute: 90 },
        rng: () => 0,
      }).placements,
    ).toEqual([{ foundationId: "chrome-1" }]);
  });
  it("every projected procedure is legal in order and total costs and loss bounds agree with the live roll", () => {
    for (const item of CYBERWARE) {
      const plan = previewCyberware({ ...room, cash: 100000, humanity: 100 }, item.id);
      expect(plan.reason, item.id).toBeNull();
      const installed = [...room.installed];
      let loss = 0,
        cost = 0;
      for (const step of plan.steps) {
        expect(planCyberwarePlacement(installed, step.item.id).ok, item.id).toBe(true);
        if (step.installLevel) {
          const actual = planCyberwareInstall({
            installed,
            itemId: step.item.id,
            humanityCurrent: 100 - loss,
            eurobucks: 100000 - cost,
            disposition: 1,
            phase: "life",
            clock: { day: 1, minute: 0 },
            rng: () => 0.9999,
          });
          cost += actual.cost;
          loss += actual.humanity.humanityLost;
          expect(actual.placements, item.id).toEqual(
            step.rows.map((r) => ({ foundationId: r.foundationId })),
          );
        }
        installed.push(...step.rows);
      }
      if (!plan.chip) {
        expect(plan.cost, item.id).toBe(cost);
        expect(plan.forecast?.worst.loss, item.id).toBe(loss);
      }
    }
  });
});
