/** A campaign that can be fought in: the in-memory save, with the encounter
 * transactions beside it. Each keeps the rule its SQL keeps and nothing more. */
import type { AuthoredScene } from "@/engine";
import type { FullEncounter, SaveEncounterPayload, StartEncounterPayload } from "@/lib/backend";
import { CAMPAIGN_ID, fakeBackend, type Db } from "./lifeTurnHarness";

type Manifest = { version: 1; scene: AuthoredScene };
export type Ground = {
  scene: (Record<string, unknown> & { manifest: Manifest }) | null;
  fight: FullEncounter | null;
};

/** No two fights share an id, or the guard against ending a turn twice eats the second. */
let fights = 0;

export function withFights(db: () => Db, ground: () => Ground) {
  const base = fakeBackend(db);
  return {
    ...base,
    stageAuthoredScene: async (_id: string, manifest: Manifest) => {
      if (ground().fight?.encounter.status === "active")
        throw new Error("campaign has an active encounter");
      if (ground().scene?.manifest.scene.anchor !== manifest.scene.anchor) {
        ground().scene = {
          id: `scene-${db().events.length}`,
          campaign_id: CAMPAIGN_ID,
          status: "ready",
          revision: 0,
          encounter_id: null,
          summary: null,
          manifest: JSON.parse(JSON.stringify(manifest)),
        };
        await base.appendCampaignEvent({
          campaign_id: CAMPAIGN_ID,
          type: "life_narration",
          summary: manifest.scene.narration,
          data: { sceneId: ground().scene!["id"], at: db().campaign.location_key, actions: [] },
        });
      }
      return structuredClone(ground().scene);
    },
    /** On a job the scene waits for no narration of its own: the job's turn has told it. */
    stageAdventureScene: async (_id: string, scene: AuthoredScene) => {
      if (ground().scene?.manifest.scene.anchor !== scene.anchor)
        ground().scene = {
          id: `scene-${db().events.length}`,
          campaign_id: CAMPAIGN_ID,
          status: "ready",
          revision: 0,
          encounter_id: null,
          summary: null,
          manifest: JSON.parse(JSON.stringify({ version: 1, scene })),
        };
      return structuredClone(ground().scene);
    },
    readCampaignScene: async () => structuredClone(ground().scene),
    startEncounter: async (p: StartEncounterPayload) => {
      if (JSON.stringify(p.layout) !== JSON.stringify(ground().scene!.manifest.scene.layout))
        throw new Error("encounter does not match saved scene");
      const id = `fight-${++fights}`;
      ground().fight = JSON.parse(
        JSON.stringify({
          encounter: {
            id,
            campaign_id: CAMPAIGN_ID,
            status: "active",
            round: 1,
            active_index: p.active_index ?? 0,
            order_ids: p.order_ids,
            arena: p.arena ?? null,
            layout: p.layout,
            cover: {},
            version: 0,
            origin: {
              version: 1,
              phase: db().campaign.phase,
              location: db().campaign.location_key,
              missionId: db().campaign.current_mission_id,
              beatId: p.adventure_beat ?? null,
              source: {
                sceneId: ground().scene!["id"],
                sceneRevision: 0,
                manifest: ground().scene!.manifest,
              },
            },
          },
          combatants: p.combatants.map((c) => ({ defeated: false, initiative: null, ...c })),
        }),
      );
      ground().scene = {
        ...ground().scene!,
        status: "combat",
        revision: 1,
        encounter_id: id,
      };
      await base.appendCampaignEvent({
        campaign_id: CAMPAIGN_ID,
        type: "encounter_started",
        summary: "It starts.",
        data: { encounterId: id },
        ...(p.beat_id && { beat_id: p.beat_id }),
      });
      return id;
    },
    getEncounter: async () => structuredClone(ground().fight),
    getActiveFight: async () =>
      ground().fight?.encounter.status === "active" ? structuredClone(ground().fight) : null,
    saveEncounter: async (p: SaveEncounterPayload) => {
      if (p.version !== ground().fight!.encounter.version) throw new Error("encounter changed");
      const saved = JSON.parse(JSON.stringify(p)) as SaveEncounterPayload;
      Object.assign(ground().fight!.encounter, {
        round: saved.round,
        active_index: saved.active_index,
        order_ids: saved.order_ids,
        status: saved.status,
        cover: saved.cover,
        version: saved.version! + 1,
      });
      for (const c of saved.combatants)
        Object.assign(
          ground().fight!.combatants.find((row) => row.id === c.id)!,
          Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined)),
        );
      Object.assign(db().vitals, {
        hp_current: saved.player.hp_current,
        wound_state: saved.player.wound_state,
        mortal_save_failures: saved.player.mortal_save_failures,
      });
      // What save_encounter_state takes, and nothing else: a row it refuses is a fight that never ends.
      for (const { type } of (saved.events ?? []) as { type: string }[])
        if (!["attack", "death_save", "morale", "cover_damaged"].includes(type))
          throw new Error(`unsupported combat event ${type}`);
      for (const event of saved.events ?? [])
        await base.appendCampaignEvent({ campaign_id: CAMPAIGN_ID, ...(event as object) });
      if (!saved.completion) return;
      ground().scene = {
        ...ground().scene!,
        status: "resolved",
        revision: 2,
        summary: saved.completion.summary,
      };
      await base.appendCampaignEvent({
        campaign_id: CAMPAIGN_ID,
        type: "encounter_ended",
        summary: saved.completion.summary,
        data: { ...(saved.completion.data as object), origin: ground().fight!.encounter.origin },
      });
    },
  };
}
