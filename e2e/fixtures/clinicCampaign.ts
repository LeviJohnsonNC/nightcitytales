/** A local ledger for the Ripperdoc tile. Keep the real price, roll, idempotency
 * key and payload. Only the transaction and narration are intercepted. */
import {
  fakeBackend,
  freshDb,
  CAMPAIGN_ID,
  type Db,
} from "@/features/life/__tests__/lifeTurnHarness";
import type { InstallCyberwarePayload } from "@/lib/backend";

const here = new URL(location.href).searchParams;
const db = freshDb({ day: 63, eurobucks: 3840 });
db.campaign.bills_paid_through_day = 63;
db.campaign.minute = 1200;
db.vitals.humanity_current = 36;
if (here.has("offer")) {
  db.campaign.phase = "hook";
  db.flags.push({
    id: "injury",
    campaign_id: db.campaign.id,
    flag: "lasting_injury",
    value: { part: "arm", day: 62 },
  });
}
db.character.character.name = "Zero";
db.character.character.handle = "Zero";
db.character.character.role = "netrunner";
db.character.roleAbility!.ability_id = "interface";
db.cyberware = [
  "neural_link",
  "sandevistan",
  "skinwatch",
  "techhair",
  "cybereye",
  "targeting_scope",
].map((item_id, i) => ({
  id: "installed-" + i,
  item_id,
  campaign_id: CAMPAIGN_ID,
  source_character_cyberware_id: null,
  installed_day: 1,
  install_location: null,
  created_at: new Date(i * 1000).toISOString(),
  humanity_loss_rolled: 0,
  installed_by_npc_id: null,
  request_id: null,
  foundational_for: i === 1 ? "installed-0" : i === 5 ? "installed-4" : null,
}));

const calls: InstallCyberwarePayload[] = [];
const visit = { db, calls, away: here.has("away"), retry: here.has("retry") };
type WindowState = Window & {
  clinic?: { db: Db; calls: InstallCyberwarePayload[]; away: boolean; retry: boolean };
};
const state = ((window as WindowState).clinic ??= visit);
export const api = {
  ...fakeBackend(() => state.db),
  async installCyberware(p: InstallCyberwarePayload) {
    const prior = state.calls.find((row) => row.request_id === p.request_id);
    state.calls.push(p);
    if (prior) return prior.receipt;
    const saved = state.db;
    if (
      p.expected.eurobucks !== saved.vitals.eurobucks ||
      p.expected.humanity !== saved.vitals.humanity_current
    )
      throw Error("Stale preview");
    const r = p.receipt as Record<string, number>;
    saved.vitals.eurobucks -= r["cost"]!;
    saved.vitals.humanity_current = r["humanity_after"]!;
    saved.campaign.day = r["day_after"]!;
    saved.campaign.minute = r["minute_after"]!;
    saved.cyberware!.push(
      ...p.implants.map(({ humanity_loss, ...row }) => ({
        ...row,
        installed_day: saved.campaign.day,
        campaign_id: p.campaign_id,
        created_at: new Date().toISOString(),
        humanity_loss_rolled: humanity_loss,
        installed_by_npc_id: p.ripperdoc_id,
        request_id: p.request_id,
        source_character_cyberware_id: null,
      })),
    );
    if (state.retry && state.calls.length === 1) throw Error("Lost response");
    return p.receipt;
  },
};
export { state };
