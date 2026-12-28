import { describe, expect, it } from "vitest";
import { seededRng } from "@/engine";
import { startSkirmish } from "@/engine/skirmish";
import { BUILT } from "@/features/play/people/figureParts";
import { Body } from "../body";
import { CAST } from "../../skirmishCast";
import { Troupe } from "../../stage/troupe";
import { atEase, bearing, expression, freeHands, onGuard } from "../bearing";
import { castBearing } from "../castBearing";
import { rowOf } from "../pose";

describe("the cast in motion", () => {
  it("clenches only an empty fighting hand and opens both palms to yield", () => {
    const body = new Body({ x: 0, y: 0 }, 0, BUILT["body-street-w"]!, "rusher", null);
    body.bearing = castBearing(CAST.saint.look, "rusher");
    body.settle();
    expect(body.clenched).toBe(true);
    body.kind = "pistol";
    body.settle();
    expect(body.clenched).toBe(false);
    expect(body.fingers).toBeUndefined();
    body.kind = null;
    body.behind = true;
    expect(body.clenched).toBe(false);
    body.behind = false;
    body.mode = "yield";
    body.settle();
    expect(body.clenched).toBe(false);
    expect(body.fingers?.every((v) => v > 0.8)).toBe(true);
    body.mode = "ready";
    body.strolls = true;
    body.settle();
    expect(body.clenched).toBe(false);
  });
  it("gives each named human an independent clock and a fitting habit", () => {
    const people = Object.values(CAST).filter((p) => !p.thing);
    const clocks = new Set<number>();
    for (const { look, manner } of people) {
      const p = castBearing(look, manner);
      expect(castBearing({ ...look }, manner)).toEqual(p);
      if (p.offset !== undefined) clocks.add(p.offset);
      else expect(p.role).toBe(look.signature);
    }
    expect(clocks.size).toBe(27);
    expect(castBearing(CAST.mercy.look, "ghost").role).toBe("medtech");
    expect(castBearing(CAST.ox.look, "heavy").load).toBeGreaterThan(0.7);
    expect(castBearing(CAST.maestro.look, "suit").coat).toBe(true);
    expect(castBearing(CAST.solo.look, "runner")).toEqual(bearing("solo"));
  });

  it("respects a guest's trade even in street clothes without changing their clock", () => {
    const look = { ...CAST.saint.look };
    delete look.signature;
    const doc = castBearing(look, "runner", "", "medtech");
    expect(doc.role).toBe("medtech");
    expect(doc.offset).toBe(castBearing(look, "runner").offset);
  });

  it("lets doubles breathe and blink apart without distracting a shooter", () => {
    const looks = ["left", "right"].map((id) => castBearing(CAST.trooper.look, "heavy", id));
    const samples = looks.map((p) =>
      Array.from({ length: 450 }, (_, i) => expression(p, i / 30, false, false, null, "aim")),
    );
    expect(samples[0]).not.toEqual(samples[1]);
    expect(
      samples
        .flat()
        .every(([blink, eye, brow]) => eye === 0 && blink >= 0 && blink <= 1 && brow <= -0.8),
    ).toBe(true);
    const rows = looks.map((p) => {
      const row = rowOf({});
      onGuard(row, p, 2.8, "ready", "rifle", false);
      return row;
    });
    expect(rows[0]).not.toEqual(rows[1]);
  });

  it("keeps a stagger or a startle distinct from a visit and respects reduced motion", () => {
    const p = { ...castBearing(CAST.lena.look, "rusher"), offset: 0, tempo: 1 };
    expect(expression(p, 2.9, false, false, 2.9, "home")[3]).toBeGreaterThan(0.8);
    expect(expression(p, 2.9, false, false, null, "stagger")[0]).toBeGreaterThan(0.5);
    expect(expression(p, 2.9, false, false, null, "fright")[2]).toBeGreaterThan(0.85);
    expect(expression(p, 2.9, true, false, 2.9, "home")).toEqual([0, 0, 0, 0]);
    expect(expression(p, 2.9, true, true, null)).toEqual([1, 0, 0, 0]);
    const still = (t: number) => {
      const row = rowOf({});
      atEase(row, p, t, true);
      const armed = rowOf({});
      onGuard(armed, p, t, "ready", "pistol", false, true);
      return [row, armed];
    };
    expect(still(2)).toEqual(still(12));
  });

  it("does not interrupt an interaction with a hand gesture or resume mid flourish", () => {
    const p = { ...castBearing(CAST.sparrow.look, "runner"), offset: 2.2, tempo: 1 };
    const rest = (at: number | null, quiet = false) => {
      const a = new Float32Array(8);
      freeHands(p, at, quiet, a);
      return a;
    };
    expect(rest(null)).toEqual(rest(0));
    expect(rest(0)).toEqual(rest(1, true));
    expect(rest(1)).not.toEqual(rest(null));
  });

  it("keeps injuries personal, leaves machines alone and never mutates a fight", () => {
    const s = startSkirmish("tower", seededRng(17));
    s.injury = "arm";
    const enemy = Object.values(s.fighters).find(
      (f) => f.id !== "you" && f.role !== "turret" && f.role !== "drone",
    )!;
    enemy.hp = enemy.hpMax / 2;
    const before = structuredClone(s);
    const troupe = new Troupe(s.arena, () => s);
    const actors = Object.values(s.fighters).map((f) => troupe.enter(f));
    troupe.step(32, 1, null);
    expect(actors.some((a) => a.thing)).toBe(true);
    expect(troupe.get("you").body.bearing?.injury).toBe("arm");
    expect(troupe.get(enemy.id).body.bearing?.hurt).toBe(0.5);
    for (const actor of actors) {
      if (actor.thing) expect(actor.body.bearing).toBeNull();
      else {
        expect(actor.body.expression).toBeDefined();
        if (actor.id !== "you") expect(actor.body.bearing?.injury).toBeNull();
      }
    }
    troupe.step(32, 1, null, false);
    expect(troupe.get(enemy.id).body.expression).toEqual([0, 0, 0, 0]);
    expect(s).toEqual(before);
    troupe.dispose();
  });
});
