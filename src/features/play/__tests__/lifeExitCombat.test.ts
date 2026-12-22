import { beforeEach, describe, expect, it, vi } from "vitest";
import { composeLifeFight, startEncounter, type Combatant } from "@/engine";
import { encounterEndReceipt, type LiveEncounter } from "@/features/campaign/encounterState";
import { sceneCombatants, type CombatantData } from "../encounterModel";
import { hasFreeExit } from "../combatTurn";
import { lifeExit } from "../lifeExitCombat";

vi.mock("@/lib/backend", () => ({}));

const quill = { id: "quill", name: "Marta Quill", kind: "pistol" as const };
function live(anchor?: string): LiveEncounter {
  const scene = composeLifeFight({
    id: "exit",
    locationKey: "t10",
    name: "Xanadu",
    where: "the bar",
    fight: {
      against: [quill],
      others: [{ id: "winnie", name: "Winnie Jet" }],
      crowd: "empty",
      wants: "beat",
    },
  });
  if (anchor) scene.anchor = anchor;
  const others = sceneCombatants(scene, "repel");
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
    origin: { version: 1, phase: "life", source: { manifest: { version: 1, scene } } } as never,
    cover: {},
    version: 0,
  };
}
const toDoor = (l: LiveEncounter) => {
  const { interior, zones } = l.layout!.arena.environment!;
  const out = interior!.connections.find((c) => c.to === "outside" && c.from === "reception")!;
  const zone = zones.find((z) => z.id === out.zoneId)!;
  l.data["p"]!.position = { x: zone.rect.x + 1, y: zone.rect.y + 1 };
  return l;
};

describe("walking out of a fight that began in Life", () => {
  let fight: LiveEncounter;
  beforeEach(() => {
    fight = live();
  });
  it("names the door and how far it is, and refuses until the player is there", () => {
    expect(lifeExit(fight, true)).toMatchObject({ reached: false });
    expect(lifeExit(fight, true)!.refusal).toMatch(/^(Street|Back) door · \d+ m$/);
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
  it("is offered in any fight from Life, and in no Job", () => {
    expect(lifeExit(toDoor(live("life-v1:an-old-evening")), true)).toMatchObject({ reached: true });
    expect(lifeExit(toDoor(live("adventure-v1:a-job")), true)).toBeNull();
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
