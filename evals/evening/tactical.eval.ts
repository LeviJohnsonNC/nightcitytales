// Offline controls. Run just this file with vitest.evals.config.ts.
// The fixtures stand in for saved rows. No command parser or attack resolution.
import { describe, expect, it, vi } from "vitest";
import {
  battlefieldFor,
  centreOf,
  coverMaxHp,
  coverHpRemaining,
  currentCombatant,
  generateJob,
  officeSecurityDoor,
  ONE_ACTION,
  previewAttack,
  rangeBandIndex,
  readBattlefieldPositions,
  remainingCombatTurn,
  shotObstacles,
  snapshotBattlefield,
  TILE_METRES,
  tileOf,
  weaponBands,
  weaponProfile,
  type CoverPiece,
} from "@/engine";
import { extractionRendezvousOptions } from "@/engine/extractionScene";
import { perceive } from "@/engine/scenePerception";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { freshDb } from "@/features/life/__tests__/lifeTurnHarness";
import { buildCapabilitySnapshot } from "@/features/play/capabilityModel";
import { spendTurn } from "@/features/play/encounterModel";

const job = generateJob(15);
const office = extractionRendezvousOptions(job, "review", job.offer!.placeKey!).work.scene;
const door = tileOf(office.layout.arena, officeSecurityDoor(office.layout.arena)!.rect);
const pistol = "heavy_pistol";
const magazine = weaponProfile(pistol).magazine!;
const barrier: CoverPiece = {
  id: "section",
  label: "Concrete",
  material: "concrete",
  thickness: "thick",
  rect: { x: 3 * TILE_METRES, y: TILE_METRES, width: TILE_METRES, height: TILE_METRES },
};

type Setup = {
  column: number;
  doorClosed?: boolean;
  concreteHP?: number;
  guardTurn?: boolean;
  reloaded?: boolean;
  loaded?: number;
};

function fixture(input: Setup) {
  // Translate the corridor's local (4,2) to the authored security door.
  const inside = input.doorClosed !== undefined;
  const concrete = input.concreteHP !== undefined;
  const at = (col: number) =>
    centreOf(inside ? { col: door.col + col - 4, row: door.row } : { col, row: concrete ? 1 : 3 });
  const from = at(1);
  const to = at(input.column);
  const layout = inside
    ? office.layout
    : snapshotBattlefield({
        key: "lane",
        label: "Lane",
        extent: { width: 16, height: 12 },
        playerStart: from,
        hostileSlots: [to],
        cover: concrete ? [barrier] : [],
      });
  const encounter = sceneReviewEncounter({
    ...office,
    layout,
    actors: [{ id: "guard", name: "Guard", side: "hostile", position: to, profile: null }],
  });
  // Read an existing initiative order. Starting a new encounter would roll dice.
  const { state, data } = encounter;
  state.order = ["guard", "player"];
  state.combatants["guard"]!.initiative = 15;
  state.combatants["player"]!.initiative = 10;
  state.activeIndex = input.guardTurn ? 0 : 1;
  const player = data["player"]!;
  player.position = from;
  if (input.doorClosed) player.officeSecurityDoorClosed = true;
  if (input.reloaded) player.turn = spendTurn(undefined, state.round, ONE_ACTION, pistol);
  if (input.concreteHP !== undefined) {
    encounter.cover[barrier.id] = coverMaxHp(barrier) - input.concreteHP;
    expect(coverHpRemaining(barrier, encounter.cover)).toBe(input.concreteHP);
  }
  readBattlefieldPositions(
    { ...layout, arena: battlefieldFor(encounter) },
    [from, to],
    encounter.cover,
  );
  const { character, vitals, inventory } = freshDb();
  vitals.wound_state = state.combatants["player"]!.woundState;
  const row = { campaign_id: vitals.campaign_id, current_sp: null, condition: "ok", notes: null };
  inventory.push(
    {
      ...row,
      id: "gun",
      item_id: pistol,
      kind: "weapon",
      slot: "weapon",
      equipped: true,
      quantity: 1,
      ammo_loaded: input.loaded ?? magazine,
    },
    {
      ...row,
      id: "spare",
      item_id: "basic_ammo",
      kind: "ammunition",
      slot: "ammunition",
      equipped: false,
      quantity: magazine,
      ammo_loaded: null,
    },
  );
  return { character, vitals, inventory, encounter, cyberware: [], events: [], beatId: null };
}

function inspect(setup: Setup) {
  const input = fixture(setup);
  const before = structuredClone(input);
  const rng = vi.spyOn(Math, "random");
  try {
    const { encounter } = input;
    const cap = buildCapabilitySnapshot(input);
    const saved = structuredClone(cap);
    const weapon = cap.weapons.find((w) => w.itemId === pistol)!;
    const from = encounter.data["player"]!.position;
    const to = encounter.data["guard"]!.position;
    const blocks = shotObstacles(battlefieldFor(encounter), from, to, encounter.cover);
    // Only this test adapts tactical visibility to the shared evening reader.
    const sight = perceive({
      sense: "sight",
      visible: blocks.length === 0,
      audible: false,
      evidence: encounter.state.combatants["guard"]!.name,
      obstruction: blocks[0]?.label ?? "No view",
    });
    const shot = previewAttack(cap, "guard", pistol);
    const result = {
      shot,
      sight,
      actor: currentCombatant(encounter.state)?.id,
      band: weaponBands(weapon)[rangeBandIndex(shot.distance)!],
      budget: remainingCombatTurn(cap, pistol),
      loaded: weapon.roundsLoaded,
      spare: weapon.spareRounds,
    };
    expect(rng).not.toHaveBeenCalled();
    expect(input).toStrictEqual(before);
    expect(cap).toStrictEqual(saved);
    expect(cap.targets).toMatchObject([{ key: "guard", perceivable: sight.ok }]);
    expect(weapon.rangeType).toBe("pistol");
    if (process.env["M5_TACTICAL_TRACE"] === "1") console.info(JSON.stringify({ setup, result }));
    return result;
  } finally {
    rng.mockRestore();
  }
}

const available = { ok: true, cost: { action: true, shots: 1, metres: 0 } };
const screened = { ok: false, code: "target_not_perceived" };

describe("Read-only tactical controls", () => {
  it.each([
    ["open door", { column: 6, doorClosed: false }, "Guard", available],
    ["closed door", { column: 6, doorClosed: true }, "Security door", screened],
    ["destroyed cover", { column: 5, concreteHP: 0 }, "Guard", available],
    ["intact cover", { column: 5, concreteHP: 10 }, "Concrete", screened],
  ] as const)("shared sight through %s", (_, setup, line, verdict) => {
    const { sight, shot } = inspect(setup);
    expect(sight).toEqual({ ok: verdict.ok, line });
    expect(shot.verdict).toMatchObject(verdict);
    if (!verdict.ok) expect(shot.gap).toContain(line);
  });

  it.each([
    [4, 6, 6, 13],
    [5, 8, 12, 15],
  ])("pistol band at column %i", (column, distance, max, dv) => {
    const { shot, band } = inspect({ column });
    expect(shot).toMatchObject({ distance, dv, gap: null, verdict: available });
    expect(band).toEqual({ max, dv });
  });

  it.each([true, false])("guard active = %s", (guardTurn) => {
    const { shot, actor } = inspect({ column: 5, guardTurn });
    expect(actor).toBe(guardTurn ? "guard" : "player");
    expect(shot.verdict).toMatchObject(
      guardTurn ? { ok: false, code: "not_your_turn" } : available,
    );
  });

  it.each([false, true])("Action used on reload = %s", (reloaded) => {
    const { shot, budget } = inspect({ column: 4, reloaded });
    expect(budget.movement).toBeGreaterThan(0);
    expect(budget.action).toBe(!reloaded);
    expect(shot.verdict).toMatchObject(reloaded ? { ok: false, code: "action_spent" } : available);
  });

  it.each([1, 0])("rounds in pistol = %i", (loaded) => {
    const result = inspect({ column: 6, loaded });
    expect(result).toMatchObject({
      loaded,
      spare: magazine,
      budget: { attacks: loaded, action: true },
    });
    expect(result.shot.verdict).toMatchObject(
      loaded ? available : { ok: false, code: "weapon_empty" },
    );
  });
});
