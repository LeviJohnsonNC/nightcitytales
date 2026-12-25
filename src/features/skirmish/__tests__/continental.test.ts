import type { Bone } from "@/features/play/people/bones";
import { expect, describe, it, vi } from "vitest";
import { seededRng } from "@/engine";
import { act, startSkirmish, refusal, type Skirmish } from "@/engine/skirmish";
import { Director } from "../stage/director";
import { lookAt } from "../skirmishModel";
import { ailing } from "../skirmishWords";
import type { SkirmishSound } from "../sound/skirmishSound";
import { Flying, HOVER } from "../figures/flying";
import { signaturesFor } from "@/features/play/courtyard/roomSignatures";
import { PLACE_LOOKS } from "@/features/play/courtyard/placeLook";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "music.mp3" } }));

const screen = (s: Skirmish, calm = false) =>
  new Director(
    s,
    () => null,
    { play: () => {} } as unknown as SkirmishSound,
    () => calm,
  );

describe("Continental Brands after hours", () => {
  it("leaves the lift door open and puts the skyline behind the meeting room", () => {
    const { arena } = startSkirmish("tower", seededRng(12), "netrunner");
    const image = {} as HTMLImageElement;
    const signs = (art = {}) => signaturesFor(arena, PLACE_LOOKS["c2"], (p) => p, 30, art);
    expect(signs()).toHaveLength(0);
    expect(signs({ continental: image })).toHaveLength(1);
    const full = signs({ continental: image, windows: image });
    expect(full).toHaveLength(2);
    const door = arena.environment!.zones.find((z) => z.id === "door_lift")!.rect;
    expect(full[0]!.rect.y).toBeGreaterThan(door.y + door.height);
    expect(full[1]!.rect.y).toBeGreaterThan(arena.extent.height - 2);
    expect(full.every((s) => s.thin && s.owners.length === 0)).toBe(true);
  });

  it.each(["normal", "hurried", "calm"])(
    "hands over one Magpie for one turn in %s playback",
    async (mode) => {
      const rng = seededRng(12);
      const before = startSkirmish("tower", rng, "netrunner");
      const hack = (targetId: string) => ({ kind: "role", how: "turn", targetId }) as const;
      const drones = Object.values(before.fighters).filter((f) => f.role === "drone");
      const id = drones.find((f) => !refusal(before, hack(f.id)))!.id;
      const other = drones.find((f) => f.id !== id)!;
      const { events, state } = act(before, hack(id), rng);
      const director = screen(before, mode === "calm");
      director.hurried = mode === "hurried";
      const actor = director.troupe.get(id);
      const body = actor.body as Flying;
      const red = body.visor(false);
      expect(red).toContain("foreR");
      expect(red).not.toContain("foreL");
      const at = { ...body.at };
      let done = false,
        low = HOVER,
        dark = false,
        now = performance.now();
      const story = director.play(events, state).then(() => {
        done = true;
      });
      for (let i = 0; i < 300 && !done; i++) {
        director.frame((now += 30), { width: 1440, height: 900 });
        const turned = director.told.fighters[id]!.turned;
        const visible: readonly Bone[] = body.visor(turned);
        if (!turned) expect(visible).toBe(red);
        if (!visible.includes("foreR") && !visible.includes("foreL")) dark = true;
        expect(director.told.fighters[other.id]!.turned).toBe(false);
        low = Math.min(low, body.high);
        await Promise.resolve();
      }
      expect(done).toBe(true);
      await story;
      expect(body.at).toEqual(at);
      expect(dark).toBe(mode === "normal");
      expect(low < HOVER - 0.2).toBe(mode === "normal");
      expect(ailing(director.told.fighters[id]!)).toContain("Yours");
      expect(body.visor(true)).toContain("foreL");
      expect(body.visor(true)).not.toContain("foreR");
      expect(state.actions).toBe(1);

      // Re-entry has the right lights without another stutter. No invented opponent.
      const resumed = screen(state);
      const drone = resumed.troupe.get(id);
      expect((drone.body as Flying).visor(state.fighters[id]!.turned)).toEqual(body.visor(true));
      expect(resumed.troupe.waiting(drone).look).toBeNull();
      const view = lookAt(state, {
        mode: "move",
        tile: null,
        person: null,
        thing: null,
        way: "body",
        how: null,
        rig: null,
        what: null,
        item: null,
        round: null,
        luck: 0,
      }).view;
      resumed.show(view);
      const plan = view.plans.find((p) => p.id === id)!;
      expect(plan.kind).toBe("shoot");
      expect(resumed.troupe.waiting(drone).look).toEqual(resumed.troupe.get(plan.targetId).body.at);
      const end = act(state, { kind: "end" }, rng);
      expect(
        end.events.some((e) => e.type === "shot" && e.id === id && e.targetId === plan.targetId),
      ).toBe(true);
      expect(end.state.fighters[id]!.turned).toBe(false);
      expect(ailing(end.state.fighters[id]!)).not.toContain("Yours");
    },
  );
});
