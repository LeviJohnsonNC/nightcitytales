/** Local browser fixture. Only the adapter, oracles and writing endpoints
 * are replaced. All persistence is in the browser's own test tab. */
import {
  CAMPAIGN_ID,
  fakeBackend,
  freshDb,
  reply,
  type Db,
} from "@/features/life/__tests__/lifeTurnHarness";
import { normalizeOpening } from "@/features/opening/openingResponse";
import type { FullCharacter, SaveCharacterPayload } from "@/lib/backend";

const stored = sessionStorage.getItem("night-db");
const db: Db = stored ? JSON.parse(stored) : freshDb({ day: 1 });
const base = fakeBackend(() => db);
const params = new URLSearchParams(location.search);
const other = params.get("draft") === "static";
let offline = params.has("routeError");
window.addEventListener("resume-route", () => (offline = false), { once: true });
const delay = (key: string) =>
  new Promise<void>((done) => {
    if (params.get(key) === "hold") {
      window.addEventListener("resume-" + key, () => done(), { once: true });
    } else setTimeout(done, Number(params.get(key)));
  });
const audit = { filed: 0, generated: 0, chosen: 0, gm: 0, started: 0, arrived: 0 };
declare global {
  interface Window {
    nightAudit: typeof audit;
    nightDb: Db;
  }
}
Object.assign(window, { nightDb: db, nightAudit: audit });
window.addEventListener("pagehide", () => sessionStorage.setItem("night-db", JSON.stringify(db)));

export const api = {
  ...base,
  async portraitUrl() {
    return params.has("portrait") ? "/images/roles/media-800.webp" : null;
  },
  async getCurrentUser() {
    return { id: "user-1" };
  },
  async getDraft(id: string) {
    return (await import("./nightDraft")).nightDraft(id, other);
  },
  async saveDraft() {},
  async saveCompleteCharacter(value: SaveCharacterPayload) {
    audit.filed++;
    await delay("file");
    if (params.has("fileError") && audit.filed === 1) throw Error("The file did not save.");
    db.character = {
      ...value,
      character: { ...value.character, id: db.campaign.character_id },
      roleAbility: value.role_ability,
    } as unknown as FullCharacter;
    db.inventory = value.gear.map((item, i) => ({
      ...item,
      id: `piece-${i}`,
      kind: ["head", "body", "shield"].includes(item.slot ?? "") ? "armor" : item.slot,
      condition: "good",
    })) as Db["inventory"];
    return db.campaign.character_id;
  },
  async getActiveCampaignForCharacter() {
    return null;
  },
  async getCharacterHome() {
    return { readable: true, placeKey: db.character.finance?.home_place_key };
  },
  async startCampaign() {
    audit.started++;
    await delay("campaign");
    if (params.has("quick")) await base.setCampaignFlag(CAMPAIGN_ID, "opening_quick");
    return CAMPAIGN_ID;
  },
  async getCampaignScreen() {
    await delay("route");
    if (offline) throw new Error("The first read failed.");
    return { ...db.campaign, campaign_flags: db.flags, encounters: [], mission_progress: [] };
  },
  async setCampaignFlag(...args: Parameters<typeof base.setCampaignFlag>) {
    const result = await base.setCampaignFlag(...args);
    if (args[1] === "opening_choice" && !db.events.some((e) => e.type === "opening_selected")) {
      await base.appendCampaignEvent({
        campaign_id: CAMPAIGN_ID,
        type: "opening_selected",
        summary: "Chose how to spend the first night.",
        data: { choice: args[2] },
      });
    }
    return result;
  },
  async fileStartingEvent(...args: Parameters<typeof base.fileStartingEvent>) {
    await base.fileStartingEvent(...args);
    if (args[1] === "night-one") {
      audit.chosen++;
      await delay("choice");
      if (params.has("drop") && audit.chosen === 1) throw Error("Lost the connection.");
    }
  },
};

export async function openingFn({ data }: { data: { userPrompt: string } }) {
  db.prompts.push(data.userPrompt);
  audit.generated++;
  await delay("write");
  if (params.has("fail") && audit.generated === 1) throw Error("The line went quiet.");
  audit.arrived = performance.now();
  return normalizeOpening({
    title: other ? "A Little Flat" : "Room Tone",
    opening: other
      ? "Every time a train goes by, the neon cat on your shelf sings along. The cat’s a little flat.\n\nAcross the courtyard, someone starts drumming on a windowsill."
      : "The tape ends on a breath. You’d cut it out of any interview. This is the part you rewind for.\n\nIn the yard below, the shift whistle blows. Someone whistles back.",
    replies: {
      see_someone: other
        ? "Do I hear a train or is that your cat again?"
        : "Is that the whistle again? Now I know why you call me at shift change.",
      just_living: other
        ? "The cat hums under your hand."
        : "The tape winds back. This time you hear the chair creak, too.",
      role_action: other
        ? "The tapping stops. Then it starts again, twice as fast. A kid on the fire escape is grinning at you."
        : "The meter jumps. From the next window over, a woman calls out. “Hey. Is that thing on?”",
    },
  });
}

export const lifeTurnFn = async () => reply({ actions: [] });
export const gmLifeTurnFn = async () => {
  audit.gm++;
  return {
    scene: "She leans out a little farther.",
    after: "",
    minutes: 1,
    costs: [],
    call: "",
    does: [],
    hands: [],
    faces: [],
    check: null,
    offer: "none",
    notes: { where: "at home" },
    met: [],
    noticed: [],
    people: { remember: [], warmer: [], settled: [], numbers: [] },
  };
};
