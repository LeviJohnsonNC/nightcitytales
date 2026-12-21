/** Emit the evening-fight database regression with a really composed scene.
 *   bun tools/scenes/evening-fight-sql.ts > /tmp/evening-fight.sql */
import { readFileSync } from "node:fs";
import { composeLifeConfrontation } from "@/engine/lifeConfrontation";
import { tensionAt } from "@/engine/eveningTension";
import { startEncounter, type Combatant } from "@/engine";
import { sceneCombatants, startEncounterPayload } from "@/features/play/encounterModel";

const cid = "00000000-0000-0000-0000-000000000003";
const def = tensionAt("t10")!;
const scene = composeLifeConfrontation({
  identity: JSON.stringify([cid, def.id]),
  locationKey: "t10",
  ...def.scene,
  goal: def.goal,
  hostile: { id: def.person.id, name: def.person.name, threat: def.threat },
  bystanders: [{ id: "winnie", name: "Winnie Jet" }],
});
const player: Combatant = {
  id: "00000000-0000-0000-0000-0000000000a1",
  name: "Recovery",
  side: "friendly",
  isPlayer: true,
  ref: 6,
  body: 6,
  hpMax: 40,
  hp: 40,
  seriouslyWoundedThreshold: 20,
  woundState: "none",
  deathSavePenalty: 0,
  spHead: 0,
  spBody: 0,
  defeated: false,
  initiative: null,
};
const others = sceneCombatants(scene, def.goal);
const encounter = startEncounterPayload({
  campaignId: cid,
  characterId: "00000000-0000-0000-0000-000000000002",
  beatId: null,
  name: scene.layout.arena.label,
  arena: scene.layout.arena.key,
  layout: scene.layout,
  state: startEncounter([player, ...others.map((o) => o.combatant)]),
  data: {
    [player.id]: {
      key: "player",
      weaponName: "",
      damageDice: 0,
      rangeType: null,
      position: scene.layout.arena.playerStart,
      move: 6,
      attackSkill: 0,
    },
    ...Object.fromEntries(others.map((o) => [o.combatant.id, o.data])),
  },
});
const quoted = (value: unknown) => "$fixture$" + JSON.stringify(value) + "$fixture$::jsonb";
process.stdout.write(
  readFileSync(new URL("../../supabase/replay/evening-fight.test.sql", import.meta.url), "utf8")
    .replace("'{{manifest}}'::jsonb", () => quoted({ version: 1, scene }))
    .replace("'{{encounter}}'::jsonb", () => quoted(encounter)),
);
