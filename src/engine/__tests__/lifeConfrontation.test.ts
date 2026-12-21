import { describe, expect, it } from "vitest";
import data from "@/data/atlas/evening-tensions.json";
import { rangeMetres } from "../battlefield";
import { shotObstacles } from "../cover";
import { readTension, tensionAt } from "../eveningTension";
import { eveningVenue } from "../eveningVenue";
import { composeLifeConfrontation, confrontationExit } from "../lifeConfrontation";

const def = tensionAt("t10")!;
const compose = (seed: string, bystanders = [{ id: "winnie", name: "Winnie Jet" }]) =>
  composeLifeConfrontation({
    identity: seed,
    locationKey: "t10",
    ...def.scene,
    goal: def.goal,
    hostile: { id: def.person.id, name: def.person.name, threat: def.threat },
    bystanders,
  });

describe("a confrontation carried from Life", () => {
  it("keeps the people, the distance and the reason, on every layout", () => {
    const layouts = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const scene = compose("campaign-" + i);
      const { arena } = scene.layout;
      const [hostile] = scene.actors.filter((a) => a.side === "hostile");
      const [witness] = scene.actors.filter((a) => a.side === "neutral");
      expect(scene.actors).toHaveLength(2);
      const metres = rangeMetres(arena.playerStart, hostile!.position);
      expect(metres).toBeGreaterThanOrEqual(4);
      expect(metres).toBeLessThanOrEqual(6);
      expect(shotObstacles(arena, arena.playerStart, hostile!.position, {})).toEqual([]);
      // Nobody watching stands in line with either of them.
      const [p, h, w] = [arena.playerStart, hostile!.position, witness!.position];
      const off = Math.abs((h.x - p.x) * (p.y - w.y) - (p.x - w.x) * (h.y - p.y)) / metres;
      expect(off).toBeGreaterThanOrEqual(3);
      expect(scene).toMatchObject({ locationKey: "t10", context: { goal: "repel" } });
      expect(scene.anchor).toBe("life-v1:campaign-" + i);
      layouts.add(JSON.stringify([p, h, w]));
    }
    expect(layouts.size).toBeGreaterThan(1);
    expect(compose("same")).toEqual(compose("same"));
    expect(compose("alone", []).actors).toHaveLength(1);
  });
  it("offers the established door, and only to a fight that began in Life", () => {
    const scene = compose("door");
    const { arena } = scene.layout;
    const origin = { phase: "life", source: { manifest: { scene } } };
    const start = confrontationExit(arena, scene.context, origin, arena.playerStart)!;
    expect(start).toMatchObject({ label: "Street door", reached: false });
    const door = arena.environment!.zones.find(
      (z) => z.id === scene.context!.entrances[0]!.targetId,
    )!;
    const at = { x: door.rect.x + 1, y: door.rect.y + 1 };
    expect(confrontationExit(arena, scene.context, origin, at)).toMatchObject({ reached: true });
    expect(confrontationExit(arena, scene.context, { ...origin, phase: "job" }, at)).toBeNull();
    expect(
      confrontationExit(
        arena,
        scene.context,
        { phase: "life", source: { manifest: { scene: { anchor: "adventure-v1:x" } } } },
        at,
      ),
    ).toBeNull();
  });
});

describe("the authored pressure", () => {
  it("only names people, rooms and cues that exist at its venue", () => {
    const venue = eveningVenue("t10")!;
    const people = [def.person.id, ...venue.people.map((p) => p.id)];
    const areas = venue.areas.map((a) => a.id);
    expect(venue.people.map((p) => p.id)).not.toContain(def.person.id);
    expect(areas).toContain(def.person.area);
    for (const id of [...Object.keys(def.knows), ...def.helpers.map((h) => h.person)])
      expect(people).toContain(id);
    for (const area of [...Object.keys(def.details), ...def.cues.map((c) => c.area)])
      expect(areas).toContain(area);
    for (const outcome of Object.values(def.outcomes))
      expect(Object.keys(outcome.knows).every((id) => people.includes(id))).toBe(true);
    const cues = venue.areas.flatMap((a) => (a.cues ?? []).map((c) => c.id));
    expect(def.cues.some((c) => cues.includes(c.id))).toBe(false);
    for (const item of venue.menu)
      expect(def.person.likes.includes(item.id)).not.toBe(def.person.dislikes.includes(item.id));
  });
  it("reads its price from the printed category and refuses unknown references", () => {
    expect(data.houseRule).toBe(true);
    expect(def.terms.map((t) => t.cost)).toEqual([0, 100]);
    const raw = structuredClone(data.tensions[0]!);
    expect(() => readTension({ ...raw, threat: "nobody" })).toThrow(/invalid/);
    expect(() => readTension({ ...raw, result: { ...raw.result, paid: "nowhere" } })).toThrow(
      /invalid/,
    );
  });
});
