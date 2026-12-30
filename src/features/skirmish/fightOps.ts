/** Keeping one of the new fights: every turn of it written down as soon as it is decided,
 * while it is still being watched, and the player's pockets settled when it is over. */
import { findNpc, npcArtwork } from "@/features/cast/npcDirectory";
import { faceOfContact } from "@/features/life/alsoHere";
import { readKept } from "@/engine/homeRoom/kept";
import { HOME_ROOM_FLAG } from "../campaign/homeRoom";
import { liveInventory } from "../play/liveInventory";
import { refreshedCast } from "./lifeCast";
import { setLoads } from "@/features/campaign/gunLoads";
import { spendReady } from "@/features/campaign/homeReady";
import { setInjury } from "@/features/campaign/injury";
import {
  EncounterChangedError,
  goesOn,
  liveFrom,
  saveLiveEncounter,
  type LiveEncounter,
} from "@/features/campaign/encounterState";
import { callOffFight } from "@/features/campaign/oldFight";
import { DEFAULT_START, RECOVERED_EVENT, type Salvage } from "@/engine";
import {
  appendCampaignEvent,
  recoveryFiled,
  getActiveFight,
  getCampaign,
  getCharacter,
  setInventoryAmmo,
  setInventoryQuantity,
  updateCampaignVitals,
  type FullCampaign,
  type FullEncounter,
} from "@/lib/backend";
import type { Skirmish, SkirmishEvent } from "@/engine/skirmish";
import { ledgerOf } from "./fightLedger";
import { readyUsed, resume, savedFight, usedUp, writtenOn, type SavedFight } from "./fightState";

/** One optional recovery receipt per encounter, with the encounter UUID as
 * the receipt UUID. Replaying it can never put another panel on the bench. */
export async function recoverPanels(campaignId: string, panels: Salvage[]) {
  const first = panels[0];
  if (!first) return;
  try {
    await appendCampaignEvent({
      campaign_id: campaignId,
      id: first.encounterId,
      type: RECOVERED_EVENT,
      summary: `Recovered ${panels.length === 1 ? "a Last Stop panel" : panels.length + " Last Stop panels"} from ${first.place} on day ${first.day}. Steve’s Shed can make it into a table.`,
      data: { panels },
    });
  } catch (error) {
    if (!(await recoveryFiled(campaignId, first.encounterId))) throw error;
  }
}

type Turned = { state: Skirmish; events: readonly SkirmishEvent[] };
/** `kept`: everything so far is written down. `stuck`: it would not go, and waits to be told
 * to try again. `moved`: this fight went on somewhere else, and what is here is out of date. */
export type Keeping = "kept" | "keeping" | "stuck" | "moved";

const WAITS = [400, 1200, 3000];

export class FightKeeper {
  status: Keeping = "kept";
  private at: Skirmish;
  private readonly from: SavedFight["from"];
  private readonly waiting: Turned[] = [];
  private busy = false;
  constructor(
    private readonly campaignId: string,
    private readonly day: number,
    private live: LiveEncounter,
    saved: SavedFight,
    private readonly told: (status: Keeping) => void = () => undefined,
    private readonly wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms)),
  ) {
    this.at = resume(live, saved);
    this.from = saved.from;
  }
  /** Somebody has done something. Written after whatever came before it, and never out of
   * order: a turn is worked out from the one it followed. */
  keep(turned: Turned): Promise<void> {
    this.waiting.push(turned);
    return this.run();
  }
  retry(): Promise<void> {
    return this.run();
  }
  private say(status: Keeping) {
    if (status === this.status) return;
    this.status = status;
    this.told(status);
  }
  private async run(): Promise<void> {
    if (this.busy || this.status === "moved") return;
    this.busy = true;
    this.say("keeping");
    try {
      while (this.waiting.length) {
        await this.trying(this.waiting[0]!);
        this.waiting.shift();
      }
      this.say("kept");
    } catch (error) {
      this.say(error instanceof EncounterChangedError ? "moved" : "stuck");
    } finally {
      this.busy = false;
    }
  }
  private async trying(turned: Turned): Promise<void> {
    for (let i = 0; ; i++) {
      try {
        return await this.write(turned);
      } catch (error) {
        // The same words sent again are the same turn, not another one, so this is safe.
        if (error instanceof EncounterChangedError || i >= WAITS.length) throw error;
        await this.wait(WAITS[i]!);
      }
    }
  }
  private async write({ state: now, events }: Turned): Promise<void> {
    const { live, from, at: before, campaignId } = this;
    if (now.outcome) await this.settle(now);
    this.live = await saveLiveEncounter(
      writtenOn(live, now, from, this.day),
      ledgerOf({ campaignId, live, from, before, now, events }),
    );
    this.at = now;
  }
  /** What was used up, before the fight is closed, so that it can never close without it. */
  private async settle(now: Skirmish): Promise<void> {
    const { loaded, left, injury, loads, luck } = usedUp(this.from, now);
    const ready = readyUsed(this.from, now);
    await Promise.all([
      ...(ready ? [spendReady(this.campaignId, ready, ready.job)] : []),
      ...loaded.map((row) => setInventoryAmmo(row.id, row.now)),
      ...left.map((row) => setInventoryQuantity(row.id, row.now)),
      setLoads(this.campaignId, loads),
      ...(luck === null ? [] : [updateCampaignVitals(this.campaignId, { luck_current: luck })]),
      ...(injury ? [setInjury(this.campaignId, { part: injury, day: this.day })] : []),
    ]);
  }
}

/** What Life says when a fight was left halfway on the board the game used to have. */
export const BLEW_OVER =
  "It blows over. Somebody shouts, somebody runs, and by the time you look round there is nobody left to swing at. You are still on your feet, and nothing is broken that wasn't before.";

/** Let go of one of those: nobody is charged for it, and the player is where they stood. */
async function letGo({ campaign, vitals }: FullCampaign, fight: FullEncounter) {
  if (!vitals) throw new Error("This fight could not be loaded.");
  await callOffFight(fight, vitals);
  // With nothing about a fight on it, this is also what says none is owed (`pendingFight`).
  await appendCampaignEvent({
    campaign_id: campaign.id,
    type: "life_narration",
    summary: BLEW_OVER,
    data: { at: campaign.location_key ?? DEFAULT_START, actions: [] },
  });
}

/** The fight a campaign is in, or that it is in none. */
export async function loadFight(campaignId: string) {
  const [full, fight] = await Promise.all([getCampaign(campaignId), getActiveFight(campaignId)]);
  if (!full || !fight) return { kind: "none" } as const;
  if (!goesOn(fight)) {
    await letGo(full, fight);
    return { kind: "none" } as const;
  }
  const live = liveFrom(fight);
  const saved = savedFight(live);
  const character = await getCharacter(full.campaign.character_id);
  if (!saved || !character) throw new Error("This fight could not be loaded.");
  const { portrait_path, portrait_id } = character.character;
  return {
    kind: "new",
    castData: refreshedCast(live, character),
    equipment: {
      rows: liveInventory(full.inventory, character),
      implants: full.cyberware,
      wardrobe: readKept(full.flags.find((f) => f.flag === HOME_ROOM_FLAG)?.value)?.room.wardrobe,
      startSp: saved.from.sp,
      gunRows: saved.from.guns.map((g) => g.id),
    },
    live,
    saved,
    day: full.campaign.day,
    /** Whoever the player knows, by the key they have on the board. */
    faces: Object.fromEntries(
      full.npcs.flatMap((npc) => {
        const known = findNpc(npc.name);
        const face = faceOfContact(campaignId, npc) ?? (known && npcArtwork(known).src);
        return face ? [[npc.npc_id ?? npc.name, face]] : [];
      }),
    ) as Record<string, string>,
    portrait: { path: portrait_path, id: portrait_id },
  } as const;
}
export type CampaignFightData = Extract<Awaited<ReturnType<typeof loadFight>>, { kind: "new" }>;
