import { beforeEach, describe, expect, it, vi } from "vitest";
import { startEncounter, type Combatant } from "@/engine";
import { tensionAt } from "@/engine/eveningTension";
import { composeLifeConfrontation } from "@/engine/lifeConfrontation";
import { encounterEndReceipt, type LiveEncounter } from "@/features/campaign/encounterState";
import { sceneCombatants, type CombatantData } from "../encounterModel";
import { hasFreeExit } from "../combatTurn";
import { lifeExit } from "../lifeExitCombat";

vi.mock("@/lib/backend", () => ({}));

const def = tensionAt("t10")!;
function live(phase = "life"): LiveEncounter {
  const scene = composeLifeConfrontation({
    identity: "exit",
    locationKey: "t10",
    ...def.scene,
    goal: def.goal,
    hostile: { id: def.person.id, name: def.person.name, threat: def.threat },
    bystanders: [{ id: "winnie", name: "Winnie Jet" }],
  });
  const others = sceneCombatants(scene, def.goal);
  const player: Combatant = {
    ...others[0]!.combatant,
    id: "p",
    name: "Vex",
    side: "friendly",
    isPlayer: true,
  };
  return {
    id: "e",
    state: startEncounter([player, ...others.map((o) => o.combatant)]),
    data: {
      p: { ...others[0]!.data, key: "player", position: scene.layout.arena.playerStart },
      ...Object.fromEntries(others.map((o) => [o.combatant.id, o.data])),
    } as Record<string, CombatantData>,
    arena: scene.layout.arena.key,
    layout: scene.layout,
    sceneContext: scene.context!,
    origin: { version: 1, phase, source: { manifest: { version: 1, scene } } } as never,
    cover: {},
    version: 0,
  };
}
const toDoor = (l: LiveEncounter) => {
  const zone = l.layout!.arena.environment!.zones.find(
    (z) => z.id === l.sceneContext!.entrances[0]!.targetId,
  )!;
  l.data["p"]!.position = { x: zone.rect.x + 1, y: zone.rect.y + 1 };
  return l;
};

describe("walking out of a fight that began in Life", () => {
  let fight: LiveEncounter;
  beforeEach(() => {
    fight = live();
  });
  it("names the door and how far it is, and refuses until the player is there", () => {
    expect(lifeExit(fight, true)).toMatchObject({ label: "Street door", reached: false });
    expect(lifeExit(fight, true)!.refusal).toMatch(/Street door · \d+ m/);
    expect(hasFreeExit(fight)).toBe(false);
  });
  it("lets a standing player go on their own turn, and keeps that choice open", () => {
    toDoor(fight);
    expect(lifeExit(fight, true)!.refusal).toBeNull();
    expect(lifeExit(fight, false)!.refusal).toMatch(/Wait/);
    expect(hasFreeExit(fight)).toBe(true);
    fight.state.combatants["p"]!.hp = 0;
    expect(lifeExit(fight, true)!.refusal).toMatch(/can’t walk/);
  });
  it("is not offered in a Job", () => {
    expect(lifeExit(toDoor(live("job")), true)).toBeNull();
  });
  it("records leaving as leaving", () => {
    toDoor(fight);
    fight.state = { ...fight.state, status: "resolved" };
    const { summary } = encounterEndReceipt(fight);
    expect(summary).toContain("You got out by the street door.");
    expect(summary).toContain("Marta Quill was still standing when you left.");
    expect(summary).not.toMatch(/Vex remains|Marta Quill remains/);
  });
});
