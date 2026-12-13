import { describe, expect, it } from "vitest";
import {
  ATTACK_COST,
  EMPTY_TURN_ECONOMY,
  ONE_ACTION,
  judgeAction,
  previewAttack,
  previewMovement,
  previewMovementToward,
  movementField,
  remainingCombatTurn,
  spendCost,
  type Arena,
  type CapabilitySnapshot,
  type WeaponCapability,
} from "../index";

const pistol: WeaponCapability = {
  itemId: "heavy_pistol",
  name: "Heavy Pistol",
  melee: false,
  rof: 2,
  magazine: 8,
  roundsLoaded: 8,
  spareRounds: 8,
  rangeType: "pistol",
  damageDice: 3,
  broken: false,
};
const snapshot = (): CapabilitySnapshot => ({
  hp: 30,
  hpMax: 30,
  woundState: "none",
  incapacitated: false,
  eurobucks: 0,
  luck: 0,
  move: 8,
  weapons: [pistol],
  items: [],
  cyberware: [],
  roleAbility: null,
  vehicle: null,
  targets: [{ id: "h", key: "h", name: "Guard", distance: 12, defeated: false, perceivable: true }],
  failedAttempts: [],
  turn: { ...EMPTY_TURN_ECONOMY, inCombat: true, isPlayerTurn: true, move: 8 },
});
// 10x10 squares. The wall fills one column of three, so the only way past it
// is round an end — the point of the fixture, on the lattice.
const arena: Arena = {
  key: "test",
  label: "test",
  extent: { width: 20, height: 20 },
  playerStart: { x: 3, y: 5 },
  hostileSlots: [],
  cover: [
    {
      id: "wall",
      label: "wall",
      material: "concrete",
      thickness: "thick",
      rect: { x: 4, y: 2, width: 2, height: 6 },
    },
  ],
};
/** Squares 1 and 4 of row 2, with the wall's column 2 between them. */
const START = { x: 3, y: 5 };
const FINISH = { x: 9, y: 5 };
const move = (patch: Partial<Parameters<typeof previewMovement>[0]> = {}) =>
  previewMovement({
    arena,
    cover: {},
    from: START,
    to: FINISH,
    capability: snapshot(),
    ...patch,
  });

describe("movement previews on the battlemat grid", () => {
  it("stands on square centres and routes around solid cover", () => {
    const result = move();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.path[0]).toEqual(START);
    expect(result.position).toEqual(FINISH);
    // Every step is a square centre: odd metres, on a 2 m lattice.
    for (const p of result.path) {
      expect(p.x % 2).toBe(1);
      expect(p.y % 2).toBe(1);
    }
    // Nobody walks through the wall, and the detour costs more than the 6 m
    // straight line it replaces.
    expect(result.path.some((p) => p.x === 5 && p.y >= 3 && p.y <= 7)).toBe(false);
    expect(result.moved).toBeGreaterThan(6);
    expect(result.cost.metres).toBe(result.moved);
  });
  it("prices a diagonal step above an orthogonal one", () => {
    // Four squares of open ground: straight is 4 squares, the dogleg is 3.5.
    const open = { ...arena, cover: [] };
    const straight = move({ arena: open, to: { x: 11, y: 5 } });
    const diagonal = move({ arena: open, to: { x: 11, y: 7 } });
    expect(straight.ok && diagonal.ok).toBe(true);
    if (!straight.ok || !diagonal.ok) return;
    expect(diagonal.moved).toBeGreaterThan(straight.moved);
  });
  it("refuses a detour that costs more squares than the Move covers", () => {
    const cap = snapshot();
    cap.move = 5;
    expect(move({ capability: cap })).toMatchObject({
      ok: false,
      reason: "That route needs 6.5 squares. Pick a closer destination this Move.",
    });
  });
  it("distinguishes blocked, occupied, and cut-off squares from long routes", () => {
    expect(move({ to: { x: 5, y: 5 } })).toMatchObject({
      ok: false,
      reason: "That square is blocked by terrain or cover.",
    });
    expect(move({ occupied: [FINISH] })).toMatchObject({
      ok: false,
      reason: "Someone is standing on that square.",
    });
    const sealed = {
      ...arena,
      cover: [{ ...arena.cover![0]!, rect: { x: 4, y: 0, width: 2, height: 20 } }],
    };
    expect(move({ arena: sealed })).toMatchObject({
      ok: false,
      reason: "No open route leads to that square.",
    });
  });
  it("does not allow destinations inside cover, outside the arena or non-finite", () => {
    for (const to of [
      { x: 5, y: 5 },
      { x: -1, y: 0 },
      { x: 40, y: 5 },
      { x: NaN, y: 0 },
    ])
      expect(move({ to }).ok).toBe(false);
  });
  it("will not slip diagonally through the corner where two crates touch", () => {
    const pinch = {
      ...arena,
      cover: [
        { ...arena.cover![0]!, id: "a", rect: { x: 4, y: 4, width: 2, height: 2 } },
        { ...arena.cover![0]!, id: "b", rect: { x: 6, y: 6, width: 2, height: 2 } },
      ],
    };
    const through = move({ arena: pinch, from: { x: 3, y: 7 }, to: { x: 7, y: 5 } });
    expect(through.ok).toBe(true);
    if (!through.ok) return;
    // The route exists, but it goes the long way rather than between the corners.
    expect(through.path).not.toContainEqual({ x: 5, y: 7 });
  });
  it("opens the direct route after destruction", () => {
    expect(move({ cover: { wall: 1000 } })).toMatchObject({
      ok: true,
      moved: 6,
      path: [START, { x: 5, y: 5 }, { x: 7, y: 5 }, FINISH],
    });
  });
  it("supports explicitly walkable scenery", () => {
    expect(
      move({ arena: { ...arena, cover: [{ ...arena.cover![0]!, blocksMovement: false }] } }),
    ).toMatchObject({ ok: true, path: [START, { x: 5, y: 5 }, { x: 7, y: 5 }, FINISH] });
  });
  it("uses live wounds and stats, never encounter-start MOVE", () => {
    const cap = snapshot();
    cap.move = 7;
    cap.woundState = "mortal"; // -6 MOVE, floored at 1 square
    expect(move({ capability: cap })).toMatchObject({ ok: false, code: "move_exceeded" });
  });
  it("charges every trip out and back, even across an Action", () => {
    const cap = snapshot();
    cap.move = 6;
    let from = START;
    for (let i = 0; i < 6; i++) {
      const to = i % 2 === 0 ? { x: 3, y: 7 } : START;
      const route = move({ capability: cap, from, to });
      if (!route.ok) throw new Error(route.reason);
      expect(route.left).toBe(5 - i);
      expect(route.canReturn).toBe(i < 5);
      Object.assign(cap.turn, spendCost(cap.turn, route.cost));
      if (i === 0) Object.assign(cap.turn, spendCost(cap.turn, ONE_ACTION));
      expect(remainingCombatTurn(cap).exhausted).toBe(i === 5);
      from = to;
    }
    expect(from).toEqual(START);
    expect(move({ capability: cap, from, to: { x: 3, y: 7 } })).toMatchObject({
      ok: false,
      code: "movement_spent",
    });
  });

  it("charges the exact same grid cost for one long diagonal or four small steps", () => {
    const cap = snapshot();
    cap.move = 6;
    const common = { arena: { ...arena, cover: [] }, cover: {}, capability: cap };
    const start = { x: 1, y: 1 };
    const result = previewMovement({ ...common, from: start, to: { x: 9, y: 9 } });
    expect(result).toMatchObject({ ok: true, moved: 11, cost: { metres: 12 }, left: 0 });
    for (let n = 0; n < 4; n++) {
      const x = 1 + n * 2;
      const leg = previewMovement({ ...common, from: { x, y: x }, to: { x: x + 2, y: x + 2 } });
      if (!leg.ok) throw new Error(leg.reason);
      expect(leg.cost.metres).toBe(3);
      Object.assign(cap.turn, spendCost(cap.turn, leg.cost));
      expect(remainingCombatTurn(cap).movementSquares).toBe(leg.left);
    }
    expect(cap.turn.metresMoved).toBe(12);
    expect(cap.turn.actionUsed).toBe(false);
  });
  it("limits clicks, cached routes and relative movement to the same remaining squares", () => {
    const cap = snapshot();
    const from = { x: 1, y: 1 };
    const options = { arena: { ...arena, cover: [] }, cover: {}, from, capability: cap };
    const stale = movementField(options);
    cap.turn.metresMoved = 11;
    cap.turn.actionUsed = true;
    expect(remainingCombatTurn(cap).movementSquares).toBe(2.5);
    const to = { x: 9, y: 1 };
    expect(previewMovement({ ...options, to, field: stale })).toMatchObject({
      ok: false,
      code: "move_exceeded",
    });
    expect(previewMovementToward({ ...options, toward: to })).toMatchObject({
      ok: true,
      position: { x: 5, y: 1 },
      left: 0,
    });
    expect(previewMovement({ ...options, to: { x: 5, y: 3 } })).toMatchObject({
      ok: true,
      cost: { metres: 5 },
      left: 0,
    });
    expect(movementField(options).size).toBe(8);
    cap.turn.metresMoved = 15;
    expect(remainingCombatTurn(cap)).toMatchObject({
      movement: 0,
      movementSquares: 0,
      exhausted: true,
    });
    expect(movementField(options).size).toBe(1);
  });
  it("refuses movement off-turn and after full expenditure, without spending the Action", () => {
    const cap = snapshot();
    cap.turn.isPlayerTurn = false;
    expect(move({ capability: cap })).toMatchObject({ ok: false, code: "not_your_turn" });
    cap.turn.isPlayerTurn = true;
    cap.turn.metresMoved = 16;
    expect(move({ capability: cap })).toMatchObject({ ok: false, code: "movement_spent" });
    expect(move()).toMatchObject({ ok: true, cost: { action: false } });
  });
});

describe("remaining combat choices", () => {
  it("keeps movement and the second ROF attack after shooting", () => {
    const cap = snapshot();
    Object.assign(cap.turn, spendCost(cap.turn, ATTACK_COST, pistol.itemId));
    expect(remainingCombatTurn(cap)).toEqual({
      movement: 16,
      movementSquares: 8,
      action: false,
      attacks: 1,
      exhausted: false,
    });
    expect(previewAttack(cap, "h", pistol.itemId).gap).toBeNull();
    expect(
      judgeAction(cap, { kind: "skill_check", skillId: "persuasion", intent: "bluff" }),
    ).toMatchObject({ ok: false, code: "action_spent" });
  });
  it("only exhausts after both attacks and the Move are spent", () => {
    const cap = snapshot();
    Object.assign(cap.turn, spendCost(cap.turn, ATTACK_COST, pistol.itemId));
    Object.assign(cap.turn, spendCost(cap.turn, ATTACK_COST, pistol.itemId));
    expect(remainingCombatTurn(cap).exhausted).toBe(false);
    cap.turn.metresMoved = 15;
    expect(remainingCombatTurn(cap).exhausted).toBe(true);
  });
  it("cannot get extra attacks by alternating weapons", () => {
    const cap = snapshot();
    cap.weapons.push({ ...pistol, itemId: "medium_pistol" });
    Object.assign(cap.turn, spendCost(cap.turn, ATTACK_COST, pistol.itemId));
    expect(previewAttack(cap, "h", "medium_pistol").gap).toBeNull();
    Object.assign(cap.turn, spendCost(cap.turn, ATTACK_COST, "medium_pistol"));
    expect(previewAttack(cap, "h", pistol.itemId).verdict).toMatchObject({
      ok: false,
      code: "rof_exceeded",
    });
  });
  it("does not extend a ROF 1 attack by switching to a ROF 2 weapon", () => {
    const cap = snapshot();
    cap.weapons.push({ ...pistol, itemId: "very_heavy_pistol", rof: 1 });
    Object.assign(cap.turn, spendCost(cap.turn, ATTACK_COST, "very_heavy_pistol"));
    expect(previewAttack(cap, "h", pistol.itemId).gap).not.toBeNull();
  });
  it("keeps Move after reload or a check, but permits no further Action", () => {
    const cap = snapshot();
    Object.assign(cap.turn, spendCost(cap.turn, ONE_ACTION));
    expect(remainingCombatTurn(cap)).toMatchObject({
      movement: 16,
      movementSquares: 8,
      action: false,
      attacks: 0,
      exhausted: false,
    });
    expect(previewAttack(cap, "h", pistol.itemId).gap).not.toBeNull();
    expect(
      judgeAction(cap, { kind: "opposed_check", skillId: "persuasion", intent: "bluff" }).ok,
    ).toBe(false);
  });
  it("uses remaining ammunition when deciding if another attack is available", () => {
    const cap = snapshot();
    cap.weapons = [{ ...pistol, roundsLoaded: 0 }];
    Object.assign(cap.turn, spendCost(cap.turn, ATTACK_COST, pistol.itemId));
    cap.turn.metresMoved = 16;
    expect(remainingCombatTurn(cap).exhausted).toBe(true);
  });
  it("previews the exact range band and refuses blocked shots", () => {
    const cap = snapshot();
    expect(previewAttack(cap, "h", pistol.itemId)).toMatchObject({
      distance: 12,
      dv: 15,
      gap: null,
    });
    cap.targets[0]!.distance = 13;
    expect(previewAttack(cap, "h", pistol.itemId).dv).toBe(20);
    cap.targets[0]!.perceivable = false;
    cap.targets[0]!.coverLabel = "a car";
    expect(previewAttack(cap, "h", pistol.itemId).gap).toContain("a car");
  });
});
