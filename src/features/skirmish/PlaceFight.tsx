/** One of the game's own fights with no game round it: any place, anybody in it, and nothing
 * saved. `/test-fight?at=g6&fight=The bouncer:fists,The second bouncer:pistol&crowd=few`, and
 * everything `/scene-review` takes to say where. `who` is a Role, `guns` and `chrome` are
 * catalog ids, `carry` is anything else they own (`smoke_ammo:2,bulletproof_shield`), and
 * there is `sp`, `rounds`, `seed`, and `kill=1` for somebody who means it. `rank`, `luck` and
 * the Skills a fight asks about (`evasion`, `stealth`, `persuasion`) are numbers.
 *
 * The room, the people, the character's sheet becoming what they fight with, and the page at
 * the end are the shipping code. Only the campaign is made up. */
import { armorLoadout } from "../play/encounterModel";
import { sampleImplants } from "../likeness/chrome";
import { exampleFor, sampleArmor, reviewWardrobe } from "../likeness/examples";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { composeLifeFight, getPlace, resolveItemKind, seededRng, slotFor } from "@/engine";
import { CHARACTERS } from "@/engine/skirmish";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { readReviewQuery } from "@/features/dev/sceneReviewQuery";
import type { CampaignInventoryItem, CampaignVitals, FullCharacter } from "@/lib/backend";
import { Aftermath } from "./CampaignFight";
import { openFight, resume } from "./fightState";
import { lifeCast } from "./lifeCast";
import { SkirmishFight, useFightSound } from "./SkirmishFight";

const STATS = {
  int: 6,
  ref: 8,
  dex: 7,
  tech: 6,
  cool: 6,
  will: 6,
  luck: 6,
  move: 6,
  body: 7,
  emp: 5,
};
const SKILLS = ["handgun", "shoulder_arms", "autofire", "archery", "heavy_weapons", "melee_weapon"];

function madeUp(p: URLSearchParams) {
  const query = readReviewQuery(`${p}`);
  const at = query.at!;
  const { fight, outside, inside } = query;
  const scene = composeLifeFight({
    id: "review",
    locationKey: at,
    name: getPlace(at)!.name,
    where: fight?.where ?? "",
    fight: {
      ...(fight?.fight ?? { against: [], others: [], crowd: "few", wants: "beat" }),
      ...(outside && { ground: outside }),
    },
    room: inside,
    hour: outside?.hour ?? "night",
  });
  const live = sceneReviewEncounter(scene);
  const player = Object.values(live.state.combatants).find((c) => c.isPlayer)!;
  const model = exampleFor(p.get("model"));
  if (model) {
    player.name = model.name;
    live.data[player.id]!.look = model.look;
  }
  player.spBody = Number(p.get("sp") ?? 11);
  for (const actor of scene.actors)
    if (actor.profile) {
      const { hp, sp } = actor.profile;
      Object.assign(live.state.combatants[actor.id]!, { hp, hpMax: hp, spBody: sp });
    }
  const list = (key: string, or: string) => (p.get(key) ?? or).split(",").filter(Boolean);
  const number = (key: string, or: number) => Number(p.get(key) ?? or);
  const rounds = number("rounds", 40);
  const armor = sampleArmor(p);
  const inventory = [
    ...armor,
    ...list("guns", "assault_rifle,heavy_pistol").map((item_id, i) => ({
      id: `gun_${i}`,
      item_id,
      slot: "weapon",
      quantity: 1,
      ammo_loaded: null,
    })),
    { id: "rounds", item_id: "basic_ammo", slot: "ammunition", quantity: rounds },
    ...list("carry", "ap_ammo").map((entry, i) => {
      const [item_id, n = "1"] = entry.split(":");
      const kind = resolveItemKind(item_id!);
      return {
        id: `carried_${i}`,
        item_id,
        slot: kind ? slotFor(kind, item_id!) : "gear",
        quantity: Number(n),
        equipped: kind === "gear",
        notes: "Grenade",
      };
    }),
  ] as unknown as CampaignInventoryItem[];
  const worn = armorLoadout(armor);
  if (armor.some((r) => r.slot === "body")) player.spBody = worn.body;
  if (armor.some((r) => r.slot === "head")) player.spHead = worn.head;
  if (armor.length)
    live.data[player.id]!.armor = {
      ...(armor.some((r) => r.slot === "body") && { bodyInventoryId: "body" }),
      ...(armor.some((r) => r.slot === "head") && { headInventoryId: "head" }),
    };
  const implants = sampleImplants(list("chrome", "sandevistan"));
  const equipment =
    model || armor.length
      ? {
          implants,
          wardrobe: reviewWardrobe(p),
          rows: inventory,
          startSp: player.spBody,
          gunRows: [] as string[],
        }
      : undefined;
  const role = CHARACTERS.find((c) => c === p.get("who")) ?? "solo";
  const saved = openFight({
    character: {
      character: { role, name: "You" },
      stats: STATS,
      skills: [
        ...SKILLS.map((skill_id) => [skill_id, 5] as const),
        ...["evasion", "stealth", "persuasion"].map((id) => [id, number(id, 4)] as const),
      ].map(([skill_id, level]) => ({ skill_id, level, specialization: null })),
      roleAbility: { rank: number("rank", 4) },
    } as unknown as FullCharacter,
    vitals: {
      hp_current: player.hp,
      hp_max: player.hpMax,
      luck_current: number("luck", STATS.luck),
    } as unknown as CampaignVitals,
    inventory,
    cyberware: list("chrome", "sandevistan").map((item_id) => ({ item_id })),
    injury: (["arm", "leg", "eye"] as const).find((v) => p.get("injury") === v) ?? null,
    arena: live.layout!.arena,
    state: live.state,
    data: live.data,
    profiles: new Map(scene.actors.flatMap((a) => (a.profile ? [[a.id, a.profile] as const] : []))),
    toKill: p.has("kill"),
  });
  const seed = Number(p.get("seed"));
  const rng = seed > 0 ? seededRng(seed) : Math.random;
  if (equipment) equipment.gunRows = saved.from.guns.map((g) => g.id);
  return { live, saved, rng, equipment, where: scene.layout.arena.label };
}

export function PlaceFight({ search }: { search: string }) {
  const [game, setGame] = useState(() => ({ key: 0, ...madeUp(new URLSearchParams(search)) }));
  const { sound, button } = useFightSound();
  const { live, saved, rng, where, key } = game;
  return (
    <main className="sk-screen" onPointerDown={() => sound.unlock()}>
      <h1 className="sr-only">Fight: {where}</h1>
      <SkirmishFight
        key={key}
        open={() => ({ state: resume(live, saved), rng, cast: lifeCast(live, game.equipment) })}
        room={live}
        sound={sound}
        loading={where}
      >
        {(state) => (
          <Aftermath
            state={state}
            fight={{ live, saved }}
            where={where}
            onOver={() => setGame({ key: key + 1, ...madeUp(new URLSearchParams(search)) })}
          />
        )}
      </SkirmishFight>
      <div className="sk-corner">
        {button}
        <Link to="/" className="sk-leave">
          Leave
        </Link>
      </div>
    </main>
  );
}
