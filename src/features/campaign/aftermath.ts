/**
 * The trip home from a job.
 *
 * The engine reads the immutable job ledger and prepares the consequences. A
 * single purpose-built database function then applies payment, people,
 * pressure, persistent situations, tallies and the phase transition together.
 * Combat HP, wound state, armor and ammunition are already canonical by this
 * point; settlement reports those costs but does not create a second copy.
 */
import {
  CARD_DOES,
  LEDGER_EVENTS,
  applyObservations,
  cardsTaken,
  closingFrame,
  findMission,
  foundOut,
  clampDisposition,
  clampStanding,
  describePayment,
  describeSettlement,
  jobPayment,
  jobAccount,
  jobAfter,
  type JobAfter,
  payloadOf,
  type JobAccount,
  settlementTransfer,
  eventsForThisJob,
  getFaction,
  NOTICED,
  readMechanicalCost,
  jobApproach,
  jobApproachData,
  readSettlement,
  reportsFrom,
  tickClock,
  type ClosingFrame,
  type FactionId,
  type JobClosing,
  type StoryEnd,
  type ThreadInput,
  type JobMechanicalCost,
  type PaymentOutcome,
  type SettlementFinding,
} from "@/engine";
import {
  getCampaign,
  listCampaignEventsOfTypes,
  listCampaignFactions,
  listCurrentJobEvents,
  listClocks,
  settleJob,
  type CampaignEvent,
  type Json,
  type FullCharacter,
  type SettleJobPayload,
} from "@/lib/backend";
import { callsOf } from "./fromBefore";
import { rememberNoticed } from "./people";
import { applyPlaceObservations } from "./placeState";
import { tallyFrom } from "./tally";
import { noticedInside } from "./wants";

export const SETTLEMENT_EVENT = "job_settled";

export type AftermathInput = {
  campaignId: string;
  character: Pick<FullCharacter, "lifepath">;
  missionId: string;
  playerName: string;
  agreed: number;
  /** Whether they did what they were asked to. */
  met: boolean;
  /** What they went to get, on a job about a thing. */
  item?: string | undefined;
  /** How it ended. Every fight and every slip was paid for as it happened, so this tells them
   * again and charges for none of it. */
  closing: JobClosing;
  factionId: FactionId | null;
  completion: { summary: string; beatId: string | null; data: Json };
};

export type PressureReceipt = {
  kind: "clock" | "standing";
  key: string;
  label: string;
  before: number;
  after: number;
};

export type NpcReceipt = {
  key: string;
  name: string;
  before: number | null;
  after: number;
};

export type AftermathReport = {
  findings: SettlementFinding[];
  payment: PaymentOutcome;
  account?: JobAccount;
  jobAfter?: JobAfter;
  brokerName?: string;
  outcome?: string;
  mechanical: JobMechanicalCost;
  scars: { title: string; dueDay: number | null }[];
  brokerKey: string | null;
  pressure: PressureReceipt[];
  people: NpcReceipt[];
  /**
   * When and where the job was, kept on the receipt so the Screamsheet can say
   * which morning and which address without looking the job up again
   * (`readJobSettledMeta`). Absent on a receipt written before they were kept.
   */
  day: number;
  missionId: string;
  placeKey: string | null;
  /**
   * The one moment of the job worth keeping and the one thing still open, picked
   * from the job's own ledger. Null on a quiet job, and absent on a receipt
   * written before this existed — both read as "nothing to tell".
   */
  frame: ClosingFrame | null;
  /** How a story ended, and what became of everybody in it. */
  story?: StoryEnd & { keeps?: { id: string }[] };
  approach?: string;
  /** What a Media got for the story of it, over and above what the job paid (`exclusive`). */
  sold?: { things: number; eb: number };
};

function jobStartFor(events: CampaignEvent[]): CampaignEvent | null {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    if (events[i]?.type === "mission_started") return events[i] ?? null;
  }
  return null;
}

/** The broker who owes for this job, recovered from its opening ledger event. */
export function brokerKeyFor(events: CampaignEvent[]): string | null {
  const start = jobStartFor(events);
  const key = (start?.data as { brokerKey?: unknown } | null)?.brokerKey;
  return typeof key === "string" && key ? key : null;
}

/** True when the current job already has a closeout marker. */
export function alreadySettled(events: CampaignEvent[]): boolean {
  const startedAt = events.map((e) => e.type).lastIndexOf("mission_started");
  const thisJob = startedAt === -1 ? events : events.slice(startedAt + 1);
  return thisJob.some((e) => e.type === SETTLEMENT_EVENT);
}

/** Read fresh canonical state, prepare one closeout, and commit it exactly once. */
export async function settleAftermath(input: AftermathInput): Promise<AftermathReport | null> {
  const [full, live, clockRows, factionRows] = await Promise.all([
    getCampaign(input.campaignId),
    // The whole job, exactly — not a window that a long job can outgrow.
    listCurrentJobEvents(input.campaignId),
    listClocks(input.campaignId),
    listCampaignFactions(input.campaignId),
  ]);
  if (!full?.vitals) throw new Error("Campaign state is unavailable for settlement.");
  if (alreadySettled(live)) return null;
  const jobStart = jobStartFor(live);
  if (!jobStart) throw new Error("This job has no mission_started boundary.");

  const story = input.closing.story;
  const earned = eventsForThisJob(live);
  // Whatever a story ends as is known, however quietly it was gone about.
  const findings = readSettlement({ events: live, playerName: input.playerName }).filter(
    (f) => !story || f.observation !== "clean",
  );
  const mechanical = readMechanicalCost({ events: live, playerName: input.playerName });
  const payment = jobPayment(input);
  const cards = cardsTaken(
    await listCampaignEventsOfTypes(input.campaignId, [LEDGER_EVENTS.cardTaken]),
  );
  const things = cards.includes("exclusive") ? foundOut(earned, input.missionId) : 0;
  const sold = things ? { things, eb: things * CARD_DOES.exclusive.each } : null;
  // Nobody ever hears about a clean job until it is over, so that is the one thing left.
  const unpriced = findings.filter((f) => f.observation === "clean");
  const brokerKey = brokerKeyFor(live);

  const npcPlans = new Map<string, SettleJobPayload["npcs"][number]>();
  const people: NpcReceipt[] = [];

  if (brokerKey && payment.brokerStanding !== 0) {
    const existing = full.npcs.find((npc) => npc.npc_id === brokerKey);
    if (existing) {
      const after = clampDisposition(existing.disposition + payment.brokerStanding);
      npcPlans.set(brokerKey, {
        id: existing.id,
        npc_key: brokerKey,
        name: existing.name,
        disposition: after,
      });
      people.push({ key: brokerKey, name: existing.name, before: existing.disposition, after });
    }
  }

  // The first job they finish for a second fixer is the one the first fixer hears about.
  const ringer = brokerKey ? full.npcs.find((npc) => npc.npc_id === brokerKey) : undefined;
  const behind = ringer && callsOf(ringer)?.behind;
  const fixer = behind ? full.npcs.find((npc) => npc.npc_id === behind) : undefined;
  if (ringer && fixer && fixer.status !== "dead" && payment.brokerStanding > 0) {
    const settled = await listCampaignEventsOfTypes(input.campaignId, [SETTLEMENT_EVENT]);
    const paidBefore = settled.some((e) => {
      const { brokerKey: by, payment: was } = (e.data ?? {}) as Partial<AftermathReport>;
      return by === brokerKey && (was?.brokerStanding ?? 0) > 0;
    });
    if (!paidBefore) {
      const after = clampDisposition(fixer.disposition + NOTICED.by);
      npcPlans.set(behind!, {
        id: fixer.id,
        npc_key: behind!,
        name: fixer.name,
        disposition: after,
      });
      people.push({ key: behind!, name: fixer.name, before: fixer.disposition, after });
      await rememberNoticed(input.campaignId, fixer, ringer.name, full.campaign.day);
    }
  }

  // Whoever they came out of a story knowing, who is somebody to ring from now on.
  for (const { id, name, by, is, look, at } of story?.keeps ?? []) {
    const existing = full.npcs.find((npc) => npc.npc_id === id);
    // A story ID can overlap an older save's contact. Don't change that
    // person's standing or let them speak for someone they never were.
    if (existing && (existing.status === "dead" || existing.name !== name)) continue;
    const after = clampDisposition((existing?.disposition ?? 0) + by);
    npcPlans.set(id, {
      ...(existing ? { id: existing.id } : {}),
      npc_key: id,
      name,
      disposition: after,
      ...(!existing && {
        data: {
          lastSeenDay: full.campaign.day,
          met: { is, was: { who: id, at }, day: full.campaign.day, look },
        } as unknown as Json,
      }),
    });
    people.push({ key: id, name, before: existing?.disposition ?? null, after });
  }

  const pressure: PressureReceipt[] = [];
  const frameClocks: ThreadInput["clocks"] = [];
  const clocks: SettleJobPayload["clocks"] = [];
  const factions: SettleJobPayload["factions"] = [];
  const pressureChange = applyObservations(reportsFrom(unpriced, input.factionId));
  for (const change of pressureChange.ticks) {
    const row = clockRows.find((clock) => clock.clock_key === change.definition.key);
    const before = row?.filled ?? 0;
    const after = tickClock(
      {
        key: change.definition.key,
        label: change.definition.label,
        filled: before,
        segments: change.definition.segments,
        hidden: change.definition.hidden,
      },
      change.delta,
    );
    clocks.push({
      clock_key: after.key,
      label: change.definition.label,
      filled: after.filled,
      segments: after.segments,
      hidden: after.hidden,
      data: {
        kind: change.definition.kind,
        factionId: change.definition.factionId,
      } as unknown as Json,
    });
    pressure.push({
      kind: "clock",
      key: after.key,
      label: change.definition.label,
      before,
      after: after.filled,
    });
    frameClocks.push({
      label: change.definition.label,
      before,
      filled: after.filled,
      segments: after.segments,
      hidden: after.hidden === true,
    });
  }
  const standings = pressureChange.standings.map((s) => ({ ...s }));
  // Whoever they want in with has been watching how they work.
  const inside = noticedInside({ ...input, flags: full.flags, against: input.factionId });
  if (inside) {
    const already = standings.find((s) => s.factionId === inside.factionId);
    if (already) already.delta += inside.delta;
    else standings.push(inside);
  }
  for (const change of standings) {
    const row = factionRows.find((faction) => faction.faction_id === change.factionId);
    const before = row?.standing ?? 0;
    const after = clampStanding(before + change.delta);
    const faction = getFaction(change.factionId);
    factions.push({ faction_id: change.factionId, name: faction.name, standing: after });
    pressure.push({
      kind: "standing",
      key: change.factionId,
      label: faction.name,
      before,
      after,
    });
  }

  const situations: SettleJobPayload["situations"] = [];
  for (const { key, title, summary, who, days } of story?.leaves ?? [])
    situations.push({
      situation_key: key,
      category: "pressure",
      title,
      summary,
      npc_key: who && (npcPlans.has(who) || full.npcs.some((n) => n.npc_id === who)) ? who : null,
      severity: 3,
      due_day: full.campaign.day + days,
    });
  const before = tallyFrom(full.flags);
  const tally = { ...before, jobsFinished: before.jobsFinished + 1 };
  const transfer = settlementTransfer(payment, sold?.eb ?? 0);
  const brokerName = payloadOf(jobStart)["brokerName"];
  const broker = brokerKey ? full.npcs.find((p) => p.npc_id === brokerKey) : null;
  const after = jobAfter({
    closing: input.closing,
    item: input.item,
    broker:
      brokerKey && broker && broker.status !== "dead" && brokerName === broker.name
        ? { key: brokerKey, name: broker.name }
        : null,
    people,
  });
  const receipt: AftermathReport = {
    ...(after && { jobAfter: after }),
    account: jobAccount(live, full.vitals.eurobucks, transfer.paid),
    ...(typeof brokerName === "string" && brokerName && { brokerName }),
    outcome: input.completion.summary,
    ...jobApproachData(jobApproach(earned, input.playerName)),
    findings,
    ...(story && {
      story: {
        id: story.id,
        title: story.title,
        after: story.after,
        // readFinishedWith uses this list for a shared job. Someone whose
        // number we just got did not necessarily work alongside us.
        ...(story.beside && { keeps: [{ id: story.beside }] }),
        ...(story.news && { news: story.news }),
        ...(story.home && { home: true as const }),
        ...(story.there && { there: true as const }),
      },
    }),
    payment,
    ...(sold && { sold }),
    mechanical,
    scars: situations.map((situation) => ({
      title: situation.title,
      dueDay: situation.due_day ?? null,
    })),
    brokerKey,
    pressure,
    people,
    day: full.campaign.day,
    missionId: input.missionId,
    placeKey: findMission(input.missionId)?.offer?.placeKey ?? null,
    // Computed here, from the whole job ledger, and stored with the receipt: the
    // Aftermath screen and the next Life screen both read it back rather than
    // go looking for the job's rows in a window that may no longer hold them.
    frame: closingFrame({
      title: findMission(input.missionId)?.title ?? null,
      events: live,
      playerName: input.playerName,
      thread: {
        clocks: frameClocks,
        people: people.map((p) => {
          const memory = after?.contacts.find((c) => c.key === p.key && c.name === p.name);
          return memory ? { ...p, shared: memory.fact } : p;
        }),
        brokerKey,
        known: story?.keeps.map((p) => p.id) ?? [],
        wasThere: !!story?.there,
      },
    }),
  };

  const result = await settleJob({
    campaign_id: input.campaignId,
    job_event_id: jobStart.id,
    mission_id: input.missionId,
    summary: [
      describePayment(payment),
      sold && `${sold.eb}eb more for the story of it.`,
      after?.contacts.find((p) => p.cost)?.cost,
      describeSettlement(findings),
    ]
      .filter(Boolean)
      .join(" "),
    roll: (payment.roll?.roll ?? null) as unknown as Json,
    receipt: receipt as unknown as Json,
    completion: {
      summary: input.completion.summary,
      beat_id: input.completion.beatId,
      data: input.completion.data,
    },
    payment: transfer,
    npcs: [...npcPlans.values()],
    situations,
    clocks,
    factions,
    tally: tally as unknown as Json,
  });
  if (result.alreadySettled) return null;

  // The job happened somewhere, and that somewhere remembers it. Applied AFTER
  // the settlement transaction rather than inside it: settle_job is the
  // idempotent money-and-pressure commit, and a place's dials are neither.
  // Worst case on a failure here is a building that does not know what happened
  // in it, which is recoverable; a half-applied payout is not.
  const jobPlace = findMission(input.missionId)?.offer?.placeKey;
  if (jobPlace) {
    await applyPlaceObservations({
      campaignId: input.campaignId,
      placeKey: jobPlace,
      observations: unpriced.map((finding) => finding.observation),
      day: full.campaign.day,
    });
  }
  return receipt;
}
