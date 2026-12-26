import { lastCallSite, GARAGE_HOLDOUT, garagePayment, manifestPayment } from "@/engine";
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
  applyObservations,
  closingFrame,
  findMission,
  clampDisposition,
  clampStanding,
  describePayment,
  describeSettlement,
  getFaction,
  readMechanicalCost,
  jobApproach,
  jobApproachData,
  readSettlement,
  reportsFrom,
  rollPayment,
  investigationPayment,
  stableKey,
  type EvidenceEnding,
  type Investigation,
  survivorsFrom,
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
  listCampaignFactions,
  listCurrentJobEvents,
  listClocks,
  settleJob,
  type CampaignEvent,
  type Json,
  type SettleJobPayload,
} from "@/lib/backend";
import { applyPlaceObservations } from "./placeState";
import { tallyFrom, type CampaignTally } from "./tally";

export const SETTLEMENT_EVENT = "job_settled";
export const GRUDGE_DUE_DAYS = 6;
export const SURVIVOR_DISPOSITION = -3;

export type AftermathInput = {
  campaignId: string;
  missionId: string;
  playerName: string;
  agreed: number;
  messy: boolean;
  authoredObjectiveMet?: boolean;
  retrievalItem?: string;
  extractionContact?: string;
  evidence?: { ending: EvidenceEnding; inquiry: Investigation };
  /** Set on a job that was played out in Life, where every fight and every slip was paid
   * for as it happened: this tells it again and charges for none of it. */
  lived?: JobClosing;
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
  evidenceEnding?: EvidenceEnding;
  payment: PaymentOutcome;
  mechanical: JobMechanicalCost;
  survivors: string[];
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
  story?: StoryEnd;
  approach?: string;
};

/** A stable key for somebody the ledger only knows by name. */
export function survivorKey(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "") || "survivor"
  );
}

/** Only non-derived residue is persisted. HP and armor are derived in Life. */
export function scarsFor(day: number, survivors: string[]) {
  return survivors.map((name) => ({
    situation_key: `grudge_${survivorKey(name)}`,
    category: "pressure",
    title: `${name} is still out there`,
    summary: `${name} walked away from a fight with you and did not forget it.`,
    npc_key: survivorKey(name),
    severity: 3,
    due_day: day + GRUDGE_DUE_DAYS,
  }));
}

function jobStartFor(events: CampaignEvent[]): CampaignEvent | null {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    if (events[i]?.type === "mission_started") return events[i] ?? null;
  }
  return null;
}

function nextTally(current: CampaignTally, bodies: number): CampaignTally {
  return {
    ...current,
    jobsFinished: current.jobsFinished + 1,
    bodies: current.bodies + Math.max(0, Math.trunc(bodies)),
  };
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

  const story = input.lived?.story;
  // Whatever a story ends as is known, however quietly it was gone about.
  const findings = readSettlement({ events: live, playerName: input.playerName }).filter(
    (f) => !story || f.observation !== "clean",
  );
  const mechanical = readMechanicalCost({ events: live, playerName: input.playerName });
  const evidence = input.evidence;
  const item = input.retrievalItem;
  const contact = input.extractionContact;
  const authoredPayment = input.missionId === GARAGE_HOLDOUT.id ? garagePayment : manifestPayment;
  const payment =
    input.authoredObjectiveMet !== undefined
      ? {
          ...authoredPayment(input.agreed, input.authoredObjectiveMet),
          ...(lastCallSite(input.missionId)
            ? {
                text: input.authoredObjectiveMet
                  ? "The whole shift got out."
                  : "The whole shift had to make it out for the fee.",
              }
            : item
              ? {
                  text: input.authoredObjectiveMet
                    ? `The client paid for ${item}.`
                    : `${item[0]!.toUpperCase() + item.slice(1)} stayed behind.`,
                }
              : contact
                ? {
                    text: input.authoredObjectiveMet
                      ? `The fixer paid for getting ${contact} out alive.`
                      : `${contact} did not make it out with you.`,
                  }
                : {}),
          ...(input.lived?.pays !== undefined
            ? {
                agreed: Math.max(input.agreed, input.lived.pays),
                paid: input.lived.pays,
                withheld: Math.max(0, input.agreed - input.lived.pays),
              }
            : {}),
          ...(input.lived
            ? {
                brokerStanding: input.lived.brokerStanding,
                ...(input.lived.payment ? { text: input.lived.payment } : {}),
              }
            : {}),
        }
      : evidence
        ? investigationPayment(input.agreed, evidence.ending)
        : rollPayment({ agreed: input.agreed, messy: input.messy });
  // Somebody with a score to settle after a fight in Life has it already.
  const survivors = input.lived
    ? []
    : survivorsFrom({ events: live, playerName: input.playerName }).map((s) => s.name);
  // Nobody ever hears about a clean job until it is over, so that is the one thing left.
  const unpriced = input.lived ? findings.filter((f) => f.observation === "clean") : findings;
  const brokerKey = brokerKeyFor(live);

  const npcPlans = new Map<string, SettleJobPayload["npcs"][number]>();
  const people: NpcReceipt[] = [];
  for (const name of survivors) {
    const key = survivorKey(name);
    const existing = full.npcs.find((npc) => npc.npc_id === key);
    const after = existing ? clampDisposition(existing.disposition - 1) : SURVIVOR_DISPOSITION;
    npcPlans.set(key, {
      ...(existing ? { id: existing.id } : {}),
      npc_key: key,
      name,
      disposition: after,
      ...(!existing
        ? {
            data: {
              promotedFrom: "survived_a_job",
              note: "Walked away from a fight with the character, and remembers it.",
            } as unknown as Json,
          }
        : {}),
    });
    people.push({ key, name, before: existing?.disposition ?? null, after });
  }

  if (brokerKey && payment.brokerStanding !== 0) {
    const existing = full.npcs.find((npc) => npc.npc_id === brokerKey);
    if (existing) {
      const priorPlan = npcPlans.get(brokerKey);
      const before = priorPlan?.disposition ?? existing.disposition;
      const after = clampDisposition(before + payment.brokerStanding);
      npcPlans.set(brokerKey, {
        id: existing.id,
        npc_key: brokerKey,
        name: existing.name,
        disposition: after,
      });
      const receipt = people.find((person) => person.key === brokerKey);
      if (receipt) receipt.after = after;
      else
        people.push({ key: brokerKey, name: existing.name, before: existing.disposition, after });
    }
  }

  // Whoever they came out of a story knowing, who is somebody to ring from now on.
  for (const { id, name, by, is, look, at } of story?.keeps ?? []) {
    const existing = full.npcs.find((npc) => npc.npc_id === id);
    if (existing?.status === "dead") continue;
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
  for (const change of pressureChange.standings) {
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

  const situations: SettleJobPayload["situations"] = scarsFor(full.campaign.day, survivors);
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
  if (evidence?.ending === "buried") {
    const name = evidence.inquiry.source;
    const key = stableKey(name);
    const existing = full.npcs.find((npc) => npc.npc_id === key);
    if (existing?.status !== "dead") {
      const before = npcPlans.get(key)?.disposition ?? existing?.disposition ?? 0;
      const after = clampDisposition(before + 1);
      npcPlans.set(key, {
        ...(existing ? { id: existing.id } : { data: { lastSeenDay: full.campaign.day } }),
        npc_key: key,
        name,
        disposition: after,
      });
      const person = people.find((change) => change.key === key);
      if (person) person.after = after;
      else people.push({ key, name, before: existing?.disposition ?? null, after });
      const day = full.campaign.day + 7;
      situations.push({
        situation_key: `evidence_call_${jobStart.id}`,
        category: "people",
        npc_key: key,
        severity: 4,
        due_day: null,
        title: `${name} left a number`,
        summary: `A message from ${name}: “You kept my signature off that file about ${evidence.inquiry.subject}. I'm on a safe line now. Call me.”`,
        data: { availableFromDay: day },
      });
    }
  }
  const tally = nextTally(
    tallyFrom(full.flags),
    unpriced.find((finding) => finding.observation === "killed")?.count ?? 0,
  );
  const receipt: AftermathReport = {
    ...jobApproachData(jobApproach(live, input.playerName)),
    findings,
    ...(evidence ? { evidenceEnding: evidence.ending } : {}),
    ...(story && {
      story: {
        id: story.id,
        title: story.title,
        after: story.after,
        ...(story.news && { news: story.news }),
      },
    }),
    payment,
    mechanical,
    survivors,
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
      thread: { survivors, clocks: frameClocks, people, brokerKey },
    }),
  };

  const result = await settleJob(
    {
      campaign_id: input.campaignId,
      job_event_id: jobStart.id,
      mission_id: input.missionId,
      summary: `${describePayment(payment)} ${describeSettlement(findings)}`,
      roll: (payment.roll?.roll ?? null) as unknown as Json,
      receipt: receipt as unknown as Json,
      completion: {
        summary: input.completion.summary,
        beat_id: input.completion.beatId,
        data: input.completion.data,
      },
      payment: { agreed: payment.agreed, paid: payment.paid },
      npcs: [...npcPlans.values()],
      situations,
      clocks,
      factions,
      tally: tally as unknown as Json,
    },
    evidence ? "settle_investigation" : "settle_job",
  );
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
