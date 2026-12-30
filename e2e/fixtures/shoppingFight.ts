/** Only the opponent, location and starting situation are staged. Pockets
 * come from the player's purchase. Combat, spending and recovery use the
 * same screens, rules, read and save payloads as any other Life fight. */
import { composeLifeFight } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { openFight } from "@/features/skirmish/fightState";
import { fakeBackend } from "@/features/life/__tests__/lifeTurnHarness";
import type { FullEncounter, Json, SaveEncounterPayload } from "@/lib/backend";
import { fightRows } from "./fightRows";

const key = "counter-fight";

function stageFight() {
  const { db } = window.localCounter;
  db.campaign.location_key = "d4";
  const scene = composeLifeFight({
    id: "shop",
    locationKey: "d4",
    name: "Totentanz",
    where: "The dance floor",
    hour: "night",
    fight: {
      against: [{ id: "door", name: "Bouncer", kind: "guard" }],
      others: [],
      crowd: "few",
      wants: "beat",
    },
  });
  const live = sceneReviewEncounter(scene);
  live.id = crypto.randomUUID();
  const opponent = Object.values(live.state.combatants).find((c) => c.side === "hostile")!;
  opponent.hp = 1;
  opponent.spBody = 0;
  const saved = openFight({
    character: db.character,
    vitals: db.vitals,
    inventory: db.inventory,
    cyberware: [],
    injury: null,
    arena: scene.layout.arena,
    state: live.state,
    data: live.data,
    profiles: new Map(scene.actors.flatMap((a) => (a.profile ? [[a.id, a.profile] as const] : []))),
    toKill: false,
    jump: "first",
  });
  if (db.inventory.some((i) => i.item_id === "rabbit" && i.quantity > 0))
    saved.state.fighters["you"]!.pinnedBy = opponent.id;
  live.data["player"]!.skirmish = saved as unknown as Json;
  return fightRows(live);
}

export async function getActiveFight() {
  const file = sessionStorage.getItem(key);
  if (!file && !new URL(location.href).searchParams.has("fight")) return null;
  const rows: FullEncounter = file ? JSON.parse(file) : stageFight();
  if (!file) sessionStorage.setItem(key, JSON.stringify(rows));
  return rows.encounter.status === "active" ? rows : null;
}

export async function saveEncounter(save: SaveEncounterPayload) {
  const rows = await getActiveFight();
  if (!rows || rows.encounter.id !== save.encounter_id || rows.encounter.version !== save.version)
    throw new Error("encounter changed");
  const { db } = window.localCounter;
  const { status, order_ids, round, active_index, cover } = save;
  Object.assign(rows.encounter, {
    status,
    order_ids,
    round,
    active_index,
    cover,
    version: save.version! + 1,
  });
  for (const row of rows.combatants)
    Object.assign(
      row,
      save.combatants.find((c) => c.id === row.id),
    );
  db.vitals.hp_current = save.player.hp_current;
  const live = fakeBackend(() => db);
  for (const e of save.events ?? [])
    await live.appendCampaignEvent({
      campaign_id: db.campaign.id,
      ...(e as Record<string, unknown>),
    });
  sessionStorage.setItem(key, JSON.stringify(rows));
}

export const recoveryFiled = async (_campaign: string, id: string) =>
  window.localCounter.db.events.some((e) => e.type === "panel_recovered" && e.id === id);
