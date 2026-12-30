/** Only used by local or preview fixtures. Never spends a campaign resource. */
import { armorLoadout } from "../play/encounterModel";
import { sampleImplants } from "../likeness/chrome";
import { exampleFor, sampleArmor, reviewWardrobe } from "../likeness/examples";
import {
  composeLifeFight,
  getPlace,
  resolveItemKind,
  seededRng,
  slotFor,
  type AuthoredScene,
  type CardId,
} from "@/engine";
import { CARDS, CHARACTERS, type FriendRole } from "@/engine/skirmish";
import { partnerKind } from "@/engine/stories/partner";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { readReviewQuery } from "@/features/dev/sceneReviewQuery";
import type { CampaignInventoryItem, CampaignVitals, FullCharacter } from "@/lib/backend";
import { openFight } from "./fightState";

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

export function madeUp(p: URLSearchParams) {
  const query = readReviewQuery(`${p}`);
  const at = query.at!;
  const { fight, outside, inside } = query;
  const [name, as = "trigger"] = (p.get("beside") ?? "").split(":") as [string, FriendRole?];
  const friend = name && { id: name, name, kind: partnerKind(as) };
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
    ...(friend && { beside: [friend] }),
    hour: outside?.hour ?? "night",
  });
  return reviewFight(p, scene);
}

/** Supply an already composed room to enter from a stand-off. Both paths use openFight. */
export function reviewFight(p: URLSearchParams, scene: AuthoredScene, jump?: "first" | "late") {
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
  const sheet = {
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
  };
  const [near, as = "trigger"] = (p.get("beside") ?? "").split(":") as [string, FriendRole?];
  const saved = openFight({
    ...sheet,
    ...(jump && { jump }),
    injury: (["arm", "leg", "eye"] as const).find((v) => p.get("injury") === v) ?? null,
    arena: live.layout.arena,
    state: live.state,
    data: live.data,
    profiles: new Map(scene.actors.flatMap((a) => (a.profile ? [[a.id, a.profile] as const] : []))),
    toKill: p.has("kill"),
    // `beside=Sam:trigger` is somebody there who would bleed for them, `told=1` when they do
    // as they are told, and `knows=trouble,word` what the two of them have been through.
    ...(near && {
      known: [{ key: near, as, knows: list("knows", ""), pair: true }],
      ...(p.has("told") && { mate: near }),
    }),
  });
  // `learned=wirehead:Sam` is what somebody once showed them how to do.
  const [taught, from = "Sam"] = (p.get("learned") ?? "").split(":") as [FriendRole, string?];
  if (taught) saved.state.learned = { as: taught, from };
  // `cards=easy_throw,slip_away` is what they picked as they got better.
  const cards = (p.get("cards") ?? "").split(",").filter((c): c is CardId => c in CARDS);
  if (cards.length) saved.state.cards = cards;
  // `kick=Ana` is whose work is in their chest, and `hp=5` is how little they have left.
  const work = p.get("kick");
  if (work) saved.state.kick = { from: work };
  const left = Number(p.get("hp"));
  if (left > 0) Object.values(saved.state.fighters).find((f) => f.id === "you")!.hp = left;
  // `bleeding=2` has whoever came along on the floor, with that many turns left.
  const hurt = Object.values(saved.state.fighters).find(
    (f) => f.side === "you" && f.role !== "you" && number("bleeding", 0) > 0,
  );
  if (hurt) Object.assign(hurt, { hp: 0, down: true, bleeding: number("bleeding", 0) });
  const seed = Number(p.get("seed"));
  const rng = seed > 0 ? seededRng(seed) : Math.random;
  if (equipment) equipment.gunRows = saved.from.guns.map((g) => g.id);
  return { live, saved, rng, equipment, sheet, where: scene.layout.arena.label };
}
