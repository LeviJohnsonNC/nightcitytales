/**
 * An in-memory campaign for driving one Life turn through `liveTurn`.
 *
 * Not a test file: the shared store and the fake backend adapter the Life turn
 * tests mock `@/lib/backend` with. Every write the turn makes lands in `db`, and
 * every read comes back out of it, so a test asserts on what the campaign holds
 * afterwards rather than on which functions were called.
 *
 * Two fidelity rules the real adapter has and a lazy fake would not:
 * `saveCampaignNpc` REPLACES `data` (the row is updated with the patch, not
 * merged into), and `getCampaign` returns the live balance, which is what the
 * Downtime operations price bills against.
 */
import { slotFor, type ItemKind } from "@/engine";
import {
  endsAt,
  incomeOn,
  readGmStakes,
  readLifeIncome,
  readCashFound,
  unavailable,
} from "@/engine";
import { onceId } from "@/lib/onceId";
import type {
  AwardImprovementPointsPayload,
  Campaign,
  CampaignClock,
  CampaignCyberware,
  CampaignEvent,
  CampaignEventInsert,
  CampaignFaction,
  CampaignFlag,
  CampaignInventoryItem,
  LifeIncomeSave,
  JobActionSave,
  OfferSave,
  CampaignNpc,
  CampaignPlace,
  CampaignSituation,
  CampaignVitals,
  FullCharacter,
  Json,
  MissionProgress,
  MoveHousePayload,
  SettleJobPayload,
  ShopDeal,
  ShopSale,
  SituationUpsert,
} from "@/lib/backend";
import type { LifeWireResponse } from "../lifeResponse";

export const CAMPAIGN_ID = "camp-1";

export type Db = {
  campaign: Campaign;
  vitals: CampaignVitals;
  character: FullCharacter;
  inventory: CampaignInventoryItem[];
  cyberware?: CampaignCyberware[];
  npcs: CampaignNpc[];
  flags: CampaignFlag[];
  situations: CampaignSituation[];
  clocks: CampaignClock[];
  factions: CampaignFaction[];
  places: CampaignPlace[];
  events: CampaignEvent[];
  missions: MissionProgress[];
  /** Keys of what they have found out. Nothing at all is a database without the table. */
  truths?: string[];
  /** Model replies, consumed one per `lifeTurnFn` call. */
  replies: LifeWireResponse[];
  /** Something that happens while the model is thinking (a purchase, a favour). */
  duringCall?: () => void;
  /** Every user prompt the model was shown. */
  prompts: string[];
  /** Every write to `campaign_npcs.data`, in order, as the patch was sent. */
  npcWrites: { npcKey: string; data: Json }[];
};

let seq = 0;
const at = () => new Date(Date.UTC(2026, 0, 1, 0, 0, seq)).toISOString();

export function makeCharacter(): FullCharacter {
  const stats = {
    int: 6,
    ref: 7,
    dex: 6,
    tech: 5,
    cool: 6,
    will: 6,
    luck: 5,
    move: 6,
    body: 6,
    emp: 6,
  };
  return {
    character: {
      id: "char-1",
      name: "Vincent Kang",
      handle: "Vin",
      role: "solo",
      creation_method: "streetrat",
    },
    stats,
    skills: [
      { skill_id: "perception", level: 4, specialization: null },
      { skill_id: "persuasion", level: 3, specialization: null },
      { skill_id: "brawling", level: 4, specialization: null },
      { skill_id: "athletics", level: 3, specialization: null },
    ],
    roleAbility: { rank: 4, ability_id: "combat_awareness" },
    gear: [],
    cyberware: [],
    lifepath: { general: {} },
    finance: { home_district_key: null, home_place_key: null },
  } as unknown as FullCharacter;
}

export function freshDb(over: { location?: string; day?: number; eurobucks?: number } = {}): Db {
  seq = 0;
  const campaign = {
    id: CAMPAIGN_ID,
    user_id: "user-1",
    character_id: "char-1",
    name: "A life",
    phase: "life",
    status: "active",
    day: over.day ?? 3,
    minute: 18 * 60,
    location_key: over.location ?? "o3",
    known_places: [],
    role_state: {},
    current_mission_id: null,
    bills_paid_through_day: 0,
    housing_id: null,
    lifestyle_id: null,
    home_place_key: null,
    ip_awarded: null,
    created_at: at(),
    updated_at: at(),
  } as unknown as Campaign;
  const vitals = {
    campaign_id: CAMPAIGN_ID,
    eurobucks: over.eurobucks ?? 500,
    hp_current: 40,
    hp_max: 40,
    humanity_current: 60,
    humanity_max: 60,
    luck_current: 5,
    mortal_save_failures: 0,
    seriously_wounded_threshold: 20,
    wound_state: "unwounded",
    updated_at: at(),
  } as unknown as CampaignVitals;
  return {
    campaign,
    vitals,
    character: makeCharacter(),
    inventory: [],
    npcs: [],
    flags: [],
    situations: [],
    clocks: [],
    factions: [],
    places: [],
    events: [],
    missions: [],
    replies: [],
    prompts: [],
    npcWrites: [],
  };
}

export function equipNetrunner(db: Db) {
  db.character.character.role = "netrunner";
  db.character.roleAbility!.ability_id = "interface";
  db.inventory = ["cyberdeck", "virtuality_goggles"].map(
    (item_id, i) =>
      ({
        id: "kit-" + i,
        campaign_id: CAMPAIGN_ID,
        item_id,
        quantity: 1,
        condition: "ok",
        kind: "gear",
        equipped: false,
      }) as CampaignInventoryItem,
  );
  db.cyberware = [{ item_id: "interface_plugs", campaign_id: CAMPAIGN_ID } as CampaignCyberware];
}

/** The fake adapter, bound to whatever `db()` returns at call time. */
export function fakeBackend(db: () => Db, eventTime: () => string = at) {
  const clone = <T>(value: T): T => structuredClone(value);
  const event = (row: Record<string, unknown>): CampaignEvent => {
    // A browser fixture can resume the same ledger in a fresh page.
    seq = Math.max(seq, db().events.at(-1)?.seq ?? 0) + 1;
    const stored = {
      id: `ev-${seq}`,
      seq,
      beat_id: null,
      roll: null,
      created_at: eventTime(),
      summary: null,
      data: {},
      ...row,
    } as unknown as CampaignEvent;
    db().events.push(stored);
    return stored;
  };
  const netSave = (type: "life_net_action" | "net_action") => async (payload: Json) => {
    const { events, vitals, campaign } = db();
    const p = payload as {
      request: string;
      place: string;
      before: number;
      after: number;
      data: Json;
      seq: number;
      seen?: number;
      moves?: Json[];
      summary: string;
    };
    const prior = events.find((e) => e.id === p.request);
    if (prior) return JSON.stringify(prior.data) === JSON.stringify(p.data) ? prior.seq : 0;
    const latest = [...events]
      .reverse()
      .find((e) =>
        type === "life_net_action"
          ? e.type === type
          : ["mission_started", "job_moved", "story_moved", "net_action"].includes(e.type),
      );
    if (
      (latest?.seq ?? 0) !== p.seq ||
      (type === "life_net_action" &&
        (p.seen == null ||
          events.some(
            (e) =>
              e.seq > p.seen! &&
              [
                "player_input",
                "life_narration",
                "check_prompt",
                "skill_check",
                "check_retracted",
                "travelled",
                "encounter_started",
                "encounter_ended",
                "life_fight_settled",
                "phase_changed",
              ].includes(e.type),
          ))) ||
      campaign.location_key !== p.place ||
      vitals.hp_current !== p.before
    )
      return 0;
    vitals.hp_current = p.after;
    for (const data of p.moves ?? []) event({ type: "job_moved", data });
    return event({ type, id: p.request, data: p.data, summary: p.summary }).seq;
  };
  const situationRow = (input: SituationUpsert): CampaignSituation => {
    const prior = db().situations.find((s) => s.situation_key === input.situationKey);
    const row = {
      id: prior?.id ?? `sit-${input.situationKey}`,
      campaign_id: CAMPAIGN_ID,
      created_at: prior?.created_at ?? at(),
      updated_at: at(),
      situation_key: input.situationKey,
      category: input.category,
      title: input.title,
      summary: input.summary ?? null,
      npc_key: input.npcKey ?? null,
      status: input.status ?? "live",
      severity: input.severity ?? 1,
      due_day: input.dueDay ?? null,
      last_shown_day: input.lastShownDay ?? null,
      data: input.data ?? prior?.data ?? {},
    } as unknown as CampaignSituation;
    if (prior) Object.assign(prior, row);
    else db().situations.push(row);
    return clone(row);
  };
  const npcRow = (key: string, over: { name?: string; disposition?: number; data?: Json }) =>
    ({
      id: `npc-${key}`,
      campaign_id: CAMPAIGN_ID,
      npc_id: key,
      name: over.name ?? key,
      data: over.data ?? {},
      disposition: over.disposition ?? 0,
      status: "alive",
      location: null,
      notes: null,
      created_at: at(),
      updated_at: at(),
    }) as unknown as CampaignNpc;
  const findNpc = (key: string) => db().npcs.find((n) => (n.npc_id ?? n.name) === key) ?? null;

  const recordLifeCheck = async (row: CampaignEventInsert, expected: number | null) => {
    if (!["life", "hook"].includes(db().campaign.phase))
      throw new Error("active Life campaign not found");
    const data = row.data as { prompt_event_id: string; luck_spent?: number };
    if (
      db().events.some(
        (saved) =>
          saved.type === "skill_check" &&
          (saved.data as { prompt_event_id?: string })?.prompt_event_id === data.prompt_event_id,
      )
    )
      return false;
    if (data.luck_spent) {
      if (db().vitals.luck_current !== expected) throw new Error("the Luck pool changed");
      const maxLuck = db().character.stats?.luck ?? 0;
      db().vitals.luck_current = Math.min(maxLuck, expected ?? maxLuck) - data.luck_spent;
    }
    event(row);
    return true;
  };
  const flagValue = (flag: string) => db().flags.find((f) => f.flag === flag);
  const setFlag = (flag: string, value: Json) => {
    const prior = flagValue(flag);
    if (prior) prior.value = value;
    else db().flags.push({ id: "flag-" + flag, campaign_id: db().campaign.id, flag, value });
    return clone(flagValue(flag)!);
  };
  const incomeRows = (day: number) =>
    db().events.filter(
      (e) =>
        (e.type === "life_action" &&
          (readLifeIncome(e.data)?.day === day || readCashFound(e.data)?.day === day)) ||
        (e.type === "check_prompt" &&
          readGmStakes(e.data)?.income?.day === day &&
          readGmStakes(e.data)?.income?.minute === db().campaign.minute &&
          readGmStakes(e.data)?.income?.at === db().campaign.location_key?.split("@")[0] &&
          (db().campaign.phase === "hook" || db().campaign.phase === "life") &&
          !db().events.some(
            (s) =>
              s.type === "skill_check" &&
              (s.data as { prompt_event_id?: string })?.prompt_event_id === e.id,
          )),
    );
  return {
    // --- campaign ---------------------------------------------------------
    getCampaign: async () => ({
      campaign: clone(db().campaign),
      vitals: clone(db().vitals),
      inventory: clone(db().inventory),
      cyberware: clone(db().cyberware ?? []),
      npcs: clone(db().npcs),
      factions: clone(db().factions),
      flags: clone(db().flags),
      missions: clone(db().missions),
    }),
    getCharacter: async () => clone(db().character),
    updateCampaign: async (_id: string, patch: Partial<Campaign>) => {
      Object.assign(db().campaign, patch);
      return clone(db().campaign);
    },
    updateCampaignVitals: async (_id: string, patch: Partial<CampaignVitals>) => {
      Object.assign(db().vitals, patch);
      return clone(db().vitals);
    },
    setCampaignClock: async (_id: string, clock: { day: number; minute: number }) => {
      db().campaign.day = clock.day;
      db().campaign.minute = clock.minute;
      return clone(db().campaign);
    },
    upsertMissionProgress: async (input: object) => {
      const row = clone(input) as MissionProgress;
      const prior = db().missions.find((m) => m.mission_id === row.mission_id);
      if (prior) Object.assign(prior, row);
      else db().missions.push(row);
      return clone(row);
    },
    /** `settle_job`: the money, the people, the receipt and the phase, and only once. */
    settleJob: async (p: SettleJobPayload) => {
      const settled = db().events.find((e) => (e.data as { job?: string }).job === p.job_event_id);
      if (settled) return { eventId: settled.id, receipt: settled.data, alreadySettled: true };
      db().vitals.eurobucks += p.payment.paid;
      for (const { npc_key: key, name, disposition, data } of p.npcs) {
        const prior = findNpc(key);
        if (prior) Object.assign(prior, { disposition });
        else db().npcs.push(npcRow(key, { name, disposition, data: clone(data ?? {}) }));
      }
      for (const { faction_id, name, standing } of p.factions) {
        const prior = db().factions.find((f) => f.faction_id === faction_id);
        if (prior) Object.assign(prior, { standing });
        else
          db().factions.push({
            ...{ id: `fac-${faction_id}`, campaign_id: CAMPAIGN_ID, notes: null },
            ...{ faction_id, name, standing },
          } as unknown as CampaignFaction);
      }
      for (const { situation_key, npc_key, due_day, ...row } of p.situations)
        situationRow({
          ...row,
          situationKey: situation_key,
          npcKey: npc_key ?? null,
          dueDay: due_day ?? null,
        } as SituationUpsert);
      const said = { campaign_id: CAMPAIGN_ID, beat_id: p.completion.beat_id };
      event({ ...said, ...p.completion, type: "mission_completed" });
      const receipt = { ...(p.receipt as object), job: p.job_event_id } as Json;
      const row = event({ ...said, type: "job_settled", summary: p.summary, data: receipt });
      db().campaign.phase = "aftermath";
      return { eventId: row.id, receipt, alreadySettled: false };
    },
    commitIpAward: async (p: AwardImprovementPointsPayload) => {
      const last =
        db()
          .events.filter((e) => e.type === "ip_awarded")
          .at(-1)?.seq ?? null;
      if (p.ip < 10 || p.ip > 80 || p.ip % 10) throw new Error("not a printed tier value");
      if (last !== p.expected_last_award_seq) throw new Error("awarded since this was judged");
      if (db().campaign.ip_awarded !== null) throw new Error("already been awarded");
      event({
        campaign_id: CAMPAIGN_ID,
        type: "ip_awarded",
        summary: p.summary,
        data: clone(p.data),
      });
      db().campaign.ip_awarded = p.ip;
      const finance = db().character.finance!;
      return (finance.improvement_points = (finance.improvement_points ?? 0) + p.ip);
    },
    spendIpOnRoleRank: async (_id: string, abilityId: string, rank: number, cost: number) => {
      const held = db().character.roleAbility!;
      if (held.rank + 1 !== rank) throw new Error(`role ability is at rank ${held.rank}`);
      const data = { ability_id: abilityId, from_rank: held.rank, to_rank: rank, cost };
      held.rank = rank;
      if (db().campaign.status === "active")
        event({ campaign_id: CAMPAIGN_ID, type: "role_rank_raised", summary: "Rank", data });
      return 0;
    },
    closeAftermath: async (_id: string, luck: number) => {
      const over = { phase: "life", current_mission_id: null, ip_awarded: null };
      Object.assign(db().campaign, over);
      db().vitals.luck_current = luck;
      event({
        campaign_id: CAMPAIGN_ID,
        type: "phase_changed",
        summary: "Back on the street.",
        data: { phase: "life" },
      });
    },
    listCurrentJobEvents: async () =>
      clone(
        db().events.slice(
          db()
            .events.map((e) => e.type)
            .lastIndexOf("mission_started"),
        ),
      ),
    setCampaignPhase: async (_id: string, phase: string) => {
      db().campaign.phase = phase;
      return clone(db().campaign);
    },
    setInventoryQuantity: async (id: string, quantity: number) => {
      const row = db().inventory.find((r) => r.id === id);
      if (row) row.quantity = quantity;
      return clone(row);
    },
    setInventoryAmmo: async (id: string, loaded: number | null) => {
      const row = db().inventory.find((r) => r.id === id);
      if (row) row.ammo_loaded = loaded;
      return clone(row);
    },
    // --- flags ------------------------------------------------------------
    listCampaignFlags: async () => clone(db().flags),
    setCampaignFlag: async (_id: string, flag: string, value: Json = true) => setFlag(flag, value),
    // Apply only the rows already decided by the shopping planner. Forward
    // migration tests exercise the locks, checks and rollback against Postgres.
    shopReceipt: async (_id: string, request: string) =>
      clone(
        db().events.find(
          (e) => e.id === request && ["purchase", "hold_placed", "sold"].includes(e.type),
        ) ?? null,
      ),
    commitShopDeal: async (plan: ShopDeal) => {
      const { request, quote: q, before, stack } = plan;
      const { events, inventory, campaign, vitals } = db();
      if (events.some((e) => e.id === request)) return "saved";
      const row = stack && inventory.find((i) => i.id === stack.id);
      if (
        before.cash !== vitals.eurobucks ||
        before.location_key !== campaign.location_key ||
        before.day !== campaign.day ||
        before.minute !== campaign.minute ||
        before.phase !== campaign.phase ||
        (stack && row?.quantity !== stack.before)
      )
        return "changed";
      if (!q.hold) {
        if (plan.room) setFlag("home_room", plan.room);
        else if (row && stack) row.quantity = stack.quantity;
        else {
          if (q.equip) for (const old of inventory) if (old.slot === q.slot) old.equipped = false;
          inventory.push({
            id: crypto.randomUUID(),
            campaign_id: campaign.id,
            kind: q.kind,
            item_id: q.itemId,
            quantity: q.got.quantity,
            slot: q.slot,
            equipped: q.equip,
            notes: q.got.notes ?? null,
            ammo_loaded: null,
            current_sp: null,
          } as CampaignInventoryItem);
        }
        if (plan.regulars) setFlag("vendor_regulars", plan.regulars);
      }
      Object.assign(campaign, plan.after);
      vitals.eurobucks = q.after;
      event({ id: request, campaign_id: campaign.id, ...plan.receipt });
      for (const extra of plan.events) event({ campaign_id: campaign.id, ...extra });
      return "saved";
    },
    commitShopSale: async (plan: ShopSale) => {
      const { request, quote, before, receipt } = plan;
      const { events, inventory, campaign, vitals } = db();
      const prior = events.find((e) => e.id === request);
      if (prior)
        return prior.type === "sold" && JSON.stringify(prior.data) === JSON.stringify(receipt.data)
          ? "saved"
          : "changed";
      const row = inventory.find((i) => i.id === quote.row.id);
      if (
        before.cash !== vitals.eurobucks ||
        before.location_key !== campaign.location_key ||
        before.day !== campaign.day ||
        before.minute !== campaign.minute ||
        before.phase !== campaign.phase ||
        !row ||
        row.item_id !== quote.itemId ||
        row.quantity !== quote.row.quantity ||
        row.equipped !== quote.row.equipped ||
        row.ammo_loaded !== quote.row.ammo_loaded ||
        row.current_sp !== quote.row.current_sp
      )
        return "changed";
      row.quantity--;
      if (!row.quantity) row.equipped = false;
      vitals.eurobucks = quote.after;
      event({ id: request, campaign_id: campaign.id, type: "sold", ...receipt });
      return "saved";
    },
    // --- people -----------------------------------------------------------
    listCampaignNpcs: async () => clone(db().npcs),
    findCampaignNpc: async (_id: string, key: string) => clone(findNpc(key)),
    saveCampaignNpc: async (_id: string, key: string, patch: { name?: string; data?: Json }) => {
      if (patch.data !== undefined) db().npcWrites.push({ npcKey: key, data: clone(patch.data) });
      const prior = findNpc(key);
      if (prior) {
        // An UPDATE with the patch: `data` is replaced whole, as Postgres does.
        Object.assign(prior, clone(patch));
        return clone(prior);
      }
      const row = npcRow(key, patch);
      db().npcs.push(row);
      return clone(row);
    },
    // --- what a campaign starts with: a row that is already there is left alone ---
    fileStartingNpcs: async (
      id: string,
      people: { key: string; name: string; disposition: number; data: Json }[],
    ) => {
      for (const { key, ...row } of people) {
        const made = { ...npcRow(key, clone(row)), id: onceId(id, `npc:${key}`) };
        if (!db().npcs.some((n) => n.id === made.id)) db().npcs.push(made);
      }
    },
    fileStartingItems: async (id: string, items: { kind: ItemKind; itemId: string }[]) => {
      for (const { kind, itemId } of items) {
        const row = { id: onceId(id, `item:${kind}:${itemId}`), campaign_id: id, kind };
        if (db().inventory.some((i) => i.id === row.id)) continue;
        const slot = slotFor(kind, itemId);
        db().inventory.push({
          ...row,
          item_id: itemId,
          quantity: 1,
          slot,
          notes: null,
        } as CampaignInventoryItem);
      }
    },
    getStartingEvent: async (id: string, what: string) =>
      clone(db().events.find((e) => e.id === onceId(id, `event:${what}`)) ?? null),
    fileStartingEvent: async (id: string, what: string, row: Record<string, unknown>) => {
      const once = onceId(id, `event:${what}`);
      if (!db().events.some((e) => e.id === once))
        event({ ...clone(row), id: once, campaign_id: id });
    },
    fileStartingStandings: async (
      id: string,
      factions: { factionId: string; name: string; standing: number }[],
    ) => {
      for (const { factionId, name, standing } of factions)
        if (!db().factions.some((f) => f.faction_id === factionId))
          db().factions.push({
            id: `fac-${factionId}`,
            campaign_id: id,
            faction_id: factionId,
            name,
            standing,
            notes: null,
          } as unknown as CampaignFaction);
    },
    fileStartingCash: async (_id: string, had: number, now: number) => {
      if (db().vitals.eurobucks === had) db().vitals.eurobucks = now;
    },
    setNpcDisposition: async (rowId: string, disposition: number) => {
      const row = db().npcs.find((n) => n.id === rowId);
      if (row) row.disposition = disposition;
      return clone(row);
    },
    setNpcStatus: async (rowId: string, status: CampaignNpc["status"]) => {
      const row = db().npcs.find((n) => n.id === rowId);
      if (row) row.status = status;
      return clone(row);
    },
    // --- ledger -----------------------------------------------------------
    findSavedLifeCheck: async (_id: string, prompt: string) =>
      clone(
        db().events.find(
          (e) =>
            e.type === "skill_check" &&
            (e.data as { prompt_event_id?: string }).prompt_event_id === prompt,
        ) ?? null,
      ),
    legacyLifeFinds: async (_id: string, day: number) => clone(incomeRows(day)),
    lifeIncomeDay: async (_id: string, day: number) => clone(incomeRows(day)),
    async applyLifeIncome(p: LifeIncomeSave) {
      const { campaign, vitals, events } = db();
      const { income, check, receipt, scene, prompt } = p;
      if (
        events.some(
          (e) =>
            (e.type === "life_action" && readLifeIncome(e.data)?.requestId === income.requestId) ||
            (!check &&
              e.type === "check_prompt" &&
              readGmStakes(e.data)?.income?.requestId === income.requestId),
        )
      )
        return false;
      if (
        campaign.day !== income.day ||
        campaign.minute !== income.minute ||
        p.location !== campaign.location_key ||
        campaign.phase !== p.phase ||
        p.expected_cash !== vitals.eurobucks
      )
        throw new Error("Life changed");
      const today = incomeOn(incomeRows(income.day), income.day);
      if (check && today.pending?.requestId === income.requestId) delete today.pending;
      const refused = unavailable(today, income);
      if (refused) throw new Error(refused);
      if (check && !(await recordLifeCheck(check, check.expected_luck))) return false;
      if (scene) event(scene);
      if (prompt) event(prompt);
      if (receipt) {
        event(receipt);
        vitals.eurobucks += (receipt.data as { change: number }).change;
        Object.assign(campaign, endsAt(income));
        if (p.brief) event({ type: "day_began", summary: "Day " + campaign.day, data: p.brief });
      }
      return true;
    },
    recordLifeCheck,
    saveNetAction: netSave("net_action"),
    saveLifeNetAction: netSave("life_net_action"),
    saveJobAction: async (p: JobActionSave) => {
      const { events, vitals, campaign } = db();
      let seen = p.seen;
      if (p.kind === "trip") {
        if (
          events.some(
            (e) => e.type === "travelled" && (e.data as { jobTrip?: string }).jobTrip === p.request,
          )
        )
          return 0;
        if (p.fromScene) {
          const scene = events.find(
            (e) =>
              e.type === "life_narration" &&
              e.seq > seen &&
              (e.data as { jobRequest?: string }).jobRequest === p.request,
          );
          if (!scene) throw new Error("departure scene changed");
          seen = scene.seq;
        }
      }
      if (
        p.kind === "fight" &&
        events.some(
          (e) =>
            e.type === "life_fight_settled" &&
            (e.data as { encounterId: string }).encounterId ===
              (p.resolution.data as { encounterId: string }).encounterId,
        )
      )
        return 0;
      const row = p.kind === "check" ? p.check : null;
      const data = row?.data as
        | { prompt_event_id?: string; luck_spent?: number; standoff?: { fight: string; n: number } }
        | undefined;
      const pid = p.kind === "retract" ? p.retract : data?.prompt_event_id;
      if (
        p.kind === "scene" &&
        events.some(
          (e) =>
            e.type === "life_narration" &&
            (e.data as { jobRequest?: string })?.jobRequest === p.request,
        )
      )
        return 0;
      if (
        pid &&
        events.some(
          (e) =>
            ["skill_check", "check_retracted"].includes(e.type) &&
            (e.data as { prompt_event_id?: string })?.prompt_event_id === pid,
        )
      )
        return 0;
      if (
        data?.standoff &&
        events.some((e) => {
          const prev = (e.data as typeof data)?.standoff;
          return (
            e.type === "skill_check" &&
            prev &&
            prev.fight === data.standoff?.fight &&
            prev.n === data.standoff.n
          );
        })
      )
        return 0;
      const last = events
        .filter((e) =>
          ["mission_started", "job_moved", "story_moved", "net_action"].includes(e.type),
        )
        .at(-1);
      if (
        campaign.phase !== "job" ||
        campaign.current_mission_id !== p.mission ||
        p.seq !== last?.seq ||
        p.place !== campaign.location_key ||
        p.day !== campaign.day ||
        p.minute !== campaign.minute ||
        events.some(
          (e) =>
            e.seq > seen &&
            [
              "life_narration",
              "skill_check",
              "check_retracted",
              "check_prompt",
              "travelled",
              "encounter_started",
              "encounter_ended",
              "life_fight_settled",
            ].includes(e.type),
        )
      )
        throw new Error("job changed, refresh before continuing");
      if (
        "cash" in p &&
        p.cash &&
        (vitals.eurobucks !== p.expected_cash || vitals.eurobucks + p.cash < 0)
      )
        throw new Error("invalid job payment or changed balance");
      if (p.kind === "trip") {
        Object.assign(campaign, {
          day: p.after.day,
          minute: p.after.minute,
          location_key: p.after.place,
          known_places: clone(p.known),
        });
        if (p.input) event({ campaign_id: p.campaign, type: "player_input", summary: p.input });
        return event({ ...p.trip, data: { ...(p.trip.data as object), jobTrip: p.request } }).seq;
      }
      if (p.kind === "check") {
        const before = flagValue("home_ready")?.value as { id?: string; on?: string } | undefined;
        if (p.ready && (before?.id !== p.ready || before.on))
          throw new Error("preparation changed");
        const pool = vitals.luck_current ?? db().character.stats?.luck ?? 0;
        if (vitals.luck_current !== p.expected_luck || (data?.luck_spent ?? 0) > pool)
          throw new Error("invalid roll or changed Luck");
        if (data?.luck_spent) vitals.luck_current = pool - data.luck_spent;
        if (p.ready) setFlag("home_ready", { id: p.ready, on: p.mission });
      }
      if (p.kind === "scene")
        event({ ...p.scene, data: { ...(p.scene.data as object), jobRequest: p.request } });
      if ("prompt" in p && p.prompt) event(p.prompt);
      if (p.kind === "retract")
        event({
          campaign_id: p.campaign,
          type: "check_retracted",
          summary: "Took back the unrolled check.",
          data: { prompt_event_id: pid },
        });
      if (row) event(row);
      if (p.kind === "fight") {
        if (
          vitals.hp_current !== p.expected_hp ||
          vitals.eurobucks !== p.expected_cash ||
          vitals.eurobucks + p.adjustment < 0
        )
          throw new Error("fight changed");
        Object.assign(vitals, p.recovered ?? {}, { eurobucks: vitals.eurobucks + p.adjustment });
        Object.assign(campaign, {
          day: p.after.day,
          minute: p.after.minute,
          location_key: p.after.place,
        });
        event(p.resolution);
        for (const action of p.actions) event(action);
        if (p.move) event(p.move);
        if (p.morning) event(p.morning);
        return events.at(-1)!.seq;
      }
      const seq = "move" in p && p.move ? event(p.move).seq : p.seq;
      if ("cash" in p && p.cash) {
        vitals.eurobucks += p.cash;
        event({
          campaign_id: p.campaign,
          type: "life_action",
          summary: p.receipt,
          data: { amount: Math.abs(p.cash), jobCash: p.cash, moveSeq: seq },
        });
      }
      return seq;
    },
    appendCampaignEvent: async (row: Record<string, unknown>) => clone(event(row)),
    listCampaignEvents: async (_id: string, limit = 200) =>
      clone(
        db()
          .events.filter((e) => e.type !== "interaction_note")
          .slice(-limit),
      ),
    readFightOpening: async (_id: string, id: string) =>
      clone(
        db().events.filter(
          (e) =>
            e.id === id ||
            (e.type === "friend_came" && (e.data as { fight?: string }).fight === id),
        ),
      ),
    lastCampaignEventOfType: async (_id: string, type: string) =>
      clone([...db().events].reverse().find((e) => e.type === type) ?? null),
    listCampaignEventsOfTypes: async (_id: string, types: readonly string[]) =>
      clone(db().events.filter((e) => types.includes(e.type))),
    listLatestCampaignEventsOfTypes: async (
      _id: string,
      types: readonly string[],
      limit = 400,
      before: number | null = null,
    ) =>
      clone(
        db()
          .events.filter((e) => types.includes(e.type) && (before === null || e.seq < before))
          .slice(-limit),
      ),
    listCampaignEventsAfter: async (_id: string, after: number | null) =>
      clone(
        db().events.filter(
          (e) => e.type !== "interaction_note" && (after === null || e.seq > after),
        ),
      ),
    // --- situations, clocks, factions ------------------------------------
    listSituations: async () => clone(db().situations),
    upsertSituation: async (_id: string, input: SituationUpsert) => situationRow(input),
    upsertSituations: async (
      _id: string,
      inputs: SituationUpsert[],
      options?: { ignoreDuplicates: boolean },
    ) =>
      inputs
        .filter(
          (input) =>
            !options?.ignoreDuplicates ||
            !db().situations.some((s) => s.situation_key === input.situationKey),
        )
        .map(situationRow),
    markSituationShown: async (_id: string, key: string, day: number) => {
      const row = db().situations.find((s) => s.situation_key === key);
      if (row && (row.last_shown_day === null || row.last_shown_day < day))
        row.last_shown_day = day;
    },
    setSituationStatus: async (_id: string, key: string, status: string) => {
      const row = db().situations.find((s) => s.situation_key === key);
      if (row) row.status = status;
    },
    saveJobOffer: async (p: OfferSave) => {
      const { campaign, vitals, situations, events, missions } = db();
      const row = situations.find((s) => s.situation_key === p.key && s.status === "live");
      if (campaign.phase !== "hook" || !row) return false;
      const terms = row.data as {
        missionId: string;
        payout?: number;
        asked?: string[];
        learned?: string[];
        brokerName?: string;
        brokerKey?: string;
        brokerLine?: string;
      };
      if (terms.missionId !== p.mission) return false;
      const add = (type: string, summary: string, data: object) =>
        event({ campaign_id: campaign.id, type, summary, data });
      if (row.due_day != null && campaign.day >= row.due_day) {
        row.status = "expired";
        campaign.phase = "life";
        add("hook_expired", row.title + " offer expired.", { missionId: p.mission });
        return false;
      }
      if (
        campaign.day !== p.day ||
        (terms.payout ?? p.payout) !== p.payout ||
        JSON.stringify(terms.asked ?? []) !== JSON.stringify(p.asked) ||
        JSON.stringify(terms.learned ?? []) !== JSON.stringify(p.learned) ||
        events.some((e) => e.type === "hook_offered" && e.seq > p.seen)
      )
        throw new Error("The offer changed. Review the current terms.");
      const between = events.slice(events.map((e) => e.type).lastIndexOf("hook_offered") + 1);
      const pending = between
        .slice()
        .reverse()
        .find(
          (e) =>
            e.type === "check_prompt" &&
            (e.data as { negotiation?: { situationKey: string } })?.negotiation?.situationKey ===
              p.key &&
            !between.some(
              (r) =>
                ["skill_check", "check_retracted"].includes(r.type) &&
                (r.data as { prompt_event_id?: string })?.prompt_event_id === e.id,
            ),
        );
      if (p.kind === "retract") {
        if (!pending || pending.id !== p.id) return false;
        add("check_retracted", "Took back the question.", { prompt_event_id: p.id });
        return true;
      }
      if (p.kind === "ask") {
        if (pending) return false;
        event(p.prompt);
        return true;
      }
      const change = "person" in p ? p.person : null;
      const npc =
        change && db().npcs.find((n) => n.id === change.id && n.disposition === change.before);
      if (change && !npc) throw new Error("Your contact changed. Review the offer.");
      if (p.kind === "revise") {
        if (
          !pending ||
          pending.id !== (p.check.data as { prompt_event_id: string }).prompt_event_id
        )
          return false;
        if (campaign.minute !== p.minute) throw new Error("The question changed.");
        if (!(await recordLifeCheck(p.check, p.expected_luck))) return false;
        Object.assign(terms, {
          asked: p.terms.asked,
          learned: p.terms.learned,
          payout: p.terms.payout,
        });
        if (change && npc) npc.disposition = change.after;
        Object.assign(campaign, p.until);
        add("hook_negotiated", p.summary, {
          ask: p.terms.asked.at(-1),
          success: p.success,
          payout: p.terms.payout,
          situationKey: p.key,
          prompt_event_id: pending.id,
        });
        if (p.morning) event(p.morning);
        return true;
      }
      if (pending) throw new Error("Finish or take back the question first.");
      if (p.kind === "accept") {
        if (
          (p.credit && terms.brokerLine !== p.credit.standing) ||
          (terms.brokerKey && terms.brokerKey !== (p.credit?.key ?? p.brokerKey)) ||
          (terms.brokerName && terms.brokerName !== (p.credit?.name ?? p.brokerName))
        )
          throw new Error("invalid job opening");
        if (p.ready) {
          const held = flagValue("home_ready")?.value as
            { id: string; on: string | null } | undefined;
          if (held?.id !== p.ready || held.on) throw new Error("Your preparation changed.");
          setFlag("home_ready", { id: p.ready, on: p.mission });
        }
        Object.assign(campaign, { current_mission_id: p.mission, phase: "job", ip_awarded: null });
        const old = missions.find((m) => m.mission_id === p.mission);
        if (old) Object.assign(old, p.runtime);
        else missions.push(clone(p.runtime) as MissionProgress);
        setFlag("current_job_payout", p.payout);
        vitals.luck_current = p.luck;
        row.status = "resolved";
        add("mission_started", p.summary, {
          missionId: p.mission,
          payout: p.payout,
          brokerKey: p.brokerKey,
          brokerName: p.brokerName,
          learned: p.learned,
          day: p.day,
          openingCash: vitals.eurobucks,
        });
        event(p.opening);
        for (const e of p.preparation) event(e);
      } else {
        campaign.phase = "life";
        row.status = "expired";
        add("hook_declined", "Passed on " + row.title + ".", {
          reason: p.reason,
          title: row.title,
          missionId: p.mission,
          day: p.day,
        });
        if (change && npc) npc.disposition = change.after;
        if (p.remember) {
          const cold = (flagValue("declined_gigs")?.value ?? []) as {
            title: string;
            day: number;
          }[];
          if (!cold.some((g) => g.title === row.title))
            setFlag("declined_gigs", [...cold, { title: row.title, day: p.day }]);
        }
      }
      const key = p.kind === "accept" ? "jobsTaken" : "jobsDeclined";
      const tally = (flagValue("campaign_tally")?.value ?? {}) as Record<string, number>;
      setFlag("campaign_tally", { ...tally, [key]: (tally[key] ?? 0) + 1 });
      return true;
    },
    resolveTimedHook: async (_id: string, key: string) => {
      const row = db().situations.find((s) => s.situation_key === key && s.status === "live");
      if (!row || row.due_day === null || db().campaign.phase !== "hook") return "closed";
      if (db().campaign.day < row.due_day) return "open";
      row.status = "expired";
      db().campaign.phase = "life";
      event({
        campaign_id: db().campaign.id,
        type: "hook_expired",
        summary: `${row.title} offer expired.`,
      });
      return "expired";
    },
    listClocks: async () => clone(db().clocks),
    upsertClock: async (
      _id: string,
      input: {
        clockKey: string;
        label: string;
        filled: number;
        segments: number;
        hidden?: boolean;
        data?: Json;
      },
    ) => {
      const prior = db().clocks.find((c) => c.clock_key === input.clockKey);
      const row = {
        id: prior?.id ?? `clock-${input.clockKey}`,
        campaign_id: CAMPAIGN_ID,
        clock_key: input.clockKey,
        label: input.label,
        filled: input.filled,
        segments: input.segments,
        hidden: input.hidden ?? false,
        data: input.data ?? prior?.data ?? {},
        created_at: prior?.created_at ?? at(),
        updated_at: at(),
      } as unknown as CampaignClock;
      if (prior) Object.assign(prior, row);
      else db().clocks.push(row);
      return clone(row);
    },
    listCampaignFactions: async () => clone(db().factions),
    upsertFactionStanding: async (
      _id: string,
      input: { factionId: string; name: string; standing: number; notes?: string | null },
    ) => {
      const prior = db().factions.find((f) => f.faction_id === input.factionId);
      const row = {
        id: prior?.id ?? `fac-${input.factionId}`,
        campaign_id: CAMPAIGN_ID,
        faction_id: input.factionId,
        name: input.name,
        standing: Math.round(input.standing),
        notes: input.notes ?? prior?.notes ?? null,
      } as unknown as CampaignFaction;
      if (prior) Object.assign(prior, row);
      else db().factions.push(row);
      return clone(row);
    },
    // --- places, truths, scenes ------------------------------------------
    listCampaignPlaces: async () => clone(db().places),
    upsertCampaignPlace: async (
      _id: string,
      input: {
        placeKey: string;
        dials: Record<string, number>;
        flags: string[];
        visits: number;
        firstVisitDay: number | null;
        lastVisitDay: number | null;
      },
    ) => {
      const prior = db().places.find((p) => p.place_key === input.placeKey);
      const row = {
        id: prior?.id ?? `place-${input.placeKey}`,
        campaign_id: CAMPAIGN_ID,
        place_key: input.placeKey,
        dials: input.dials as unknown as Json,
        flags: input.flags,
        visits: input.visits,
        first_visit_day: input.firstVisitDay,
        last_visit_day: input.lastVisitDay,
        created_at: prior?.created_at ?? at(),
        updated_at: at(),
      } as unknown as CampaignPlace;
      if (prior) Object.assign(prior, row);
      else db().places.push(row);
      return clone(row);
    },
    listCampaignTruths: async () => ({
      available: !!db().truths,
      rows: (db().truths ?? []).map((truth_key) => ({ truth_key })),
    }),
    /** `move_house`: what it costs, where they live now, and the receipt, or none of it. */
    moveHouse: async ({ request_id: id, summary, expected, move }: MoveHousePayload) => {
      const [c, { eurobucks }] = [db().campaign, db().vitals];
      if (expected.eurobucks !== eurobucks || expected.day !== c.day)
        throw new Error("campaign changed");
      db().vitals.eurobucks -= move.deposit;
      Object.assign(c, {
        housing_id: move.to_housing,
        lifestyle_id: move.to_lifestyle,
        home_place_key: move.to_place,
        location_key: move.to_place,
        day: move.day_after,
        minute: move.minute_after,
      });
      const data = { ...move, day: move.day_after } as Json;
      event({ id, campaign_id: c.id, type: "moved_house", summary, data });
      return data;
    },
    recordTruthDiscovery: async () => null,
    readCampaignScene: async () => null,
  };
}

/** A reply as the model sends it; `lifeTurnFn` normalizes it as the server does. */
export function reply(over: Partial<LifeWireResponse> = {}): LifeWireResponse {
  return {
    situation: { title: "The market at night", description: "Rain on the stall roofs." },
    timeSpent: 15,
    resolution: "They look around.",
    proposedActions: [],
    deltas: [],
    observations: [],
    ...over,
  };
}
