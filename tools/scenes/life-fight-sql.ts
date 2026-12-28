/** Emit the Life-fight database regression: fights composed the way play composes them, put
 * through the real staging, entry, save and completion functions.
 *   bun tools/scenes/life-fight-sql.ts | psql "$PGURL" -v ON_ERROR_STOP=1 */
import { readFileSync } from "node:fs";
import gameplay from "@/data/atlas/places.gameplay.json";
import {
  arenaForPlace,
  composeLifeFight,
  coverMaxHp,
  GROUNDS,
  startEncounter,
  type Combatant,
  type FightGround,
  type LifeFight,
  type MadeUpRoom,
} from "@/engine";
import { centreOf, reachableTiles, tileOf } from "@/engine/grid";
import {
  callOffPayload,
  sceneCombatants,
  startEncounterPayload,
} from "@/features/play/encounterModel";

const template = readFileSync(
  new URL("../../supabase/replay/life-fight.test.sql", import.meta.url),
  "utf8",
);
const literal = (v: unknown) => "'" + JSON.stringify(v).replaceAll("'", "''") + "'::jsonb";
const cid = "00000000-0000-0000-0000-000000000003";
const you = (): Combatant => ({
  id: crypto.randomUUID(),
  name: "V",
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
});
const named = (ids: string[]) => ids.map((id) => ({ id, name: id.replaceAll("_", " ") }));
const small: LifeFight = {
  against: [{ id: "the_bouncer", name: "The bouncer", kind: "fists" }],
  others: [],
  crowd: "empty",
  wants: "beat",
};
const full: LifeFight = {
  against: named(["dex", "rook", "moth", "bell"]).map((p) => ({ ...p, kind: "pistol" as const })),
  others: named(["gio", "a", "b", "c", "d", "e"]),
  crowd: "packed",
  wants: "kill",
};

function composed(
  at: string,
  id: string,
  fight: LifeFight,
  gone: string[] = [],
  room: MadeUpRoom | null = null,
) {
  const scene = composeLifeFight({
    id,
    locationKey: at,
    name: "Somewhere",
    where: "the bar",
    fight,
    room,
    beside: fight.others[0] ? [{ ...fight.others[0], kind: "pistol" }] : [],
    gone,
  });
  const others = sceneCombatants(scene, "repel");
  const player = you();
  const { arena } = scene.layout;
  const encounter = startEncounterPayload({
    campaign: {
      id: cid,
      character_id: "00000000-0000-0000-0000-000000000002",
    } as Parameters<typeof startEncounterPayload>[0]["campaign"],
    name: arena.label,
    layout: scene.layout,
    state: startEncounter([player, ...others.map((o) => o.combatant)]),
    data: {
      [player.id]: {
        key: "player",
        weaponName: "",
        damageDice: 0,
        rangeType: null,
        position: arena.playerStart,
        move: 6,
        attackSkill: 0,
      },
      ...Object.fromEntries(others.map((o) => [o.combatant.id, o.data])),
    },
  });
  return { scene, encounter };
}

// One of every kind of ground, each with the smallest fight and the fullest one there can be.
const grounds = new Map<string, string>();
for (const at of Object.keys(gameplay.places)) {
  const ground = String(arenaForPlace(at));
  if (!grounds.has(ground)) grounds.set(ground, at);
}
// And rooms the Game Master made up by one of them: a flat, a bar, and one left in ruins.
const by = "g6";
const made: [string, MadeUpRoom][] = [
  [by, { name: "Ines’s flat", kind: "flat", color: "green", things: ["books", "arcade"] }],
  [by, { name: "The Anchor", kind: "bar", light: "neon", things: ["speakers"] }],
  [by, { name: "The old chapel", kind: "chapel", state: "ruined", things: ["fire"] }],
];
// And every kind of ground outside it, from its alley to its roof.
const outside: [string, null, FightGround][] = GROUNDS.filter((g) => g !== "here").map((g) => [
  by,
  null,
  { at: g, things: ["campfire", "car"] },
]);
const spots: [string, MadeUpRoom | null, FightGround?][] = [
  ...[...grounds.values()].map((at): [string, null] => [at, null]),
  ...made,
  ...outside,
];
for (const [at, room, ground] of spots)
  for (const fight of [small, full].map((f) => (ground ? { ...f, ground } : f))) {
    const first = composed(at, "narration-1", fight, [], room);
    const { arena } = first.scene.layout;
    const taken = [arena.playerStart, ...first.scene.actors.map((a) => a.position)];
    const moved = [
      ...reachableTiles({
        arena,
        cover: {},
        from: tileOf(arena, arena.playerStart),
        allowance: 1000,
      }).keys(),
    ]
      .map((key) => key.split(",").map(Number))
      .map(([col, row]) => centreOf({ col: col!, row: row! }))
      .find((p) => !taken.some((t) => t.x === p.x && t.y === p.y))!;
    const piece = arena.cover?.[0];
    // The next night, in the same room, with that piece still in bits.
    const again = composed(at, "narration-2", fight, piece ? [piece.id] : [], room);
    process.stdout.write(
      template
        .replaceAll("__AT__", () => at)
        .replaceAll("__PHASE__", () => (fight.crowd === "packed" ? "job" : "life"))
        .replace("__MANIFEST__", () => literal({ version: 1, scene: first.scene }))
        .replace("__FIGHT__", () => literal(first.encounter))
        .replace("__AGAIN_MANIFEST__", () => literal({ version: 1, scene: again.scene }))
        .replace("__AGAIN__", () => literal(again.encounter))
        .replace("__CALL_OFF__", () =>
          literal(
            callOffPayload(
              {
                id: "__ENCOUNTER__",
                version: 0,
                layout: { version: again.scene.layout.version },
                round: 1,
                active_index: 0,
                order_ids: again.encounter.order_ids ?? [],
              },
              {
                hp_current: 0,
                hp_max: 40,
                seriously_wounded_threshold: 20,
                wound_state: "mortal",
                mortal_save_failures: 2,
              },
            ),
          ),
        )
        .replace("__MOVED__", () => literal(moved))
        .replace("__DAMAGE__", () => literal(piece ? { [piece.id]: coverMaxHp(piece) } : {})),
    );
  }
