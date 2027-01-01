import { jobMovedEventData, netActionEventData, readLifeNetAction } from "@/engine/ledger";
import {
  approach,
  readerAt,
  resumeRun,
  runnerKit,
  traceOf,
  resumeStadium,
  stadiumRun,
  stadiumTrace,
} from "@/engine/netrun/live";
import { jobAt, online, rules, validInterfaceRank, type Run } from "@/engine/netrun/afterHours";
import { perform } from "@/engine/netrun/turn";
import { liveRoleAbility } from "@/features/play/roleAbilityModel";
import { saveLifeNetAction, saveNetAction, type Json } from "@/lib/backend";
import type { LifeBundle } from "./lifeBundleOps";
import type { NetIntent } from "./netIntent";

export function atStadium({ campaign }: LifeBundle) {
  return (
    (campaign.phase === "life" || campaign.phase === "hook") &&
    campaign.location_key === rules.stadium.placeKey
  );
}

export type Reader = { run: Run; side: string; missing: string[]; crossed: boolean };

export function netReader(bundle: LifeBundle): Reader | null {
  const { job, campaign, character, vitals, inventory, cyberware, localNet } = bundle;
  if (character.character.role !== "netrunner") return null;
  const stadium = atStadium(bundle);
  if (!stadium && (!job?.net || job.net.stale || campaign.location_key !== job.file.placeKey))
    return null;

  const local = stadium && localNet ? readLifeNetAction(localNet.data) : null;
  if (stadium && localNet && !local) return null;
  const trace = stadium ? (local?.day === campaign.day ? local : null) : job?.net?.trace;
  if (trace) {
    if (trace.day !== campaign.day) return null;
    try {
      const run =
        trace.version === 2
          ? resumeStadium(campaign.id, trace)
          : resumeRun(job!.file, job!.moves, trace);
      if (!run || (!trace.ended && run.hp !== vitals.hp_current)) return null;
      return { run, side: "", missing: [], crossed: trace.version === 2 && trace.crossed };
    } catch {
      // An unreadable receipt must never trap the player in a modal.
      return null;
    }
  }
  const side = stadium
    ? rules.stadium.side
    : readerAt(job!.file, job!.moves, campaign.day, campaign.location_key);
  const rank = liveRoleAbility(character)?.rank;
  if (!side || !rank || !validInterfaceRank(rank) || vitals.hp_current < 1) return null;
  const { missing, programs } = runnerKit(
    inventory.filter((i) => i.quantity > 0 && i.condition !== "broken").map((i) => i.item_id),
    cyberware.map((i) => i.item_id),
  );
  const args = [campaign.day, rank, vitals.hp_current, programs] as const;
  return {
    side,
    missing,
    crossed: false,
    run: stadium ? stadiumRun(campaign.id, ...args) : approach(job!.file, job!.moves, ...args),
  };
}

export function crossingResult(run: Run) {
  const { lead, alarm } = jobAt(run);
  if (lead)
    return "You followed the blue pipe into the service passage between patrols. Nobody saw you cross.";
  return alarm
    ? "You reached the service passage. The alerted gate crew saw your face and radioed ahead."
    : "You reached the service passage in plain view of the gate crew.";
}

/** The GM gets no access to the guard file until Eye-Dee has saved it. */
export function readerStatus({ run, missing, crossed }: Reader) {
  const label = run.live!.file.room;
  if (missing.length) return `${label} · Bring ${missing.join(", ")} to connect.`;
  if (!run.exit) {
    if (online(run)) return `${label} · Deck connected. Use the deck to finish this run.`;
    return `${label} · Locked. Reader in reach. Scan to inspect it or jack in to connect.`;
  }
  const { door, lead, mood } = jobAt(run);
  const gate = run.live?.kind === "stadium";
  const state = `${gate ? "Service gate" : "Door"} ${door ? "open" : "locked"}.`;
  return [
    label + " · Link closed.",
    state,
    mood,
    lead,
    gate && (crossed ? crossingResult(run) : door && "You can cross the gate."),
    gate ? "Reader resets tomorrow." : "This job’s one connection has been used.",
  ]
    .filter(Boolean)
    .join(" ");
}

// One closure per mounted reader. The two event sequences never overlap.
export function netWriter(
  bundle: LifeBundle,
  persist = atStadium(bundle) ? saveLifeNetAction : saveNetAction,
) {
  const { campaign, job } = bundle;
  const stadium = atStadium(bundle);
  let seq = stadium ? (bundle.localNet?.seq ?? 0) : job!.net!.seq;
  const seen = stadium ? bundle.events.reduce((last, e) => Math.max(last, e.seq), seq) : 0;
  return async (before: Run, next: Run, request: string, cross = false) => {
    const nextSeq = await persist({
      campaign: campaign.id,
      place: campaign.location_key,
      minute: campaign.minute,
      seq,
      request,
      before: cross ? bundle.vitals.hp_current : before.hp,
      after: cross ? bundle.vitals.hp_current : next.hp,
      ...(stadium
        ? {
            phase: campaign.phase,
            seen,
            data: netActionEventData(stadiumTrace(next, cross)),
          }
        : {
            data: netActionEventData(traceOf(next)),
            moves: next.moves.slice(before.moves.length).map(jobMovedEventData),
          }),
      summary: cross ? crossingResult(next) : next.history.at(-1)!.message,
    } as unknown as Json);
    if (nextSeq) seq = nextSeq;
    return !!nextSeq;
  };
}

export type NetResponse = { notice: string; approach?: boolean };

function unavailable({ character, campaign, job }: LifeBundle) {
  if (character.character.role !== "netrunner")
    return "You need a Netrunner’s Interface to use the NET.";
  if (job?.net?.trace?.ended) return "Link closed. This job’s one connection has been used.";
  if (
    job &&
    campaign.location_key !== job.file.placeKey &&
    readerAt(job.file, job.moves, campaign.day, job.file.placeKey)
  )
    return "Out of range. Travel to the job site to approach its reader.";
  if (campaign.phase === "job") return "No usable access point here. Try another way in.";
  return "No usable access point here. Look for an Interface reader at Eagle Rock Stadium or on a retrieval.";
}

export async function netTurn(
  bundle: LifeBundle,
  intent: NetIntent,
  request: string,
): Promise<NetResponse | void> {
  const reader = netReader(bundle);
  if (!reader) return { notice: unavailable(bundle) };
  const { run, missing, crossed } = reader;
  if (intent === "cross") {
    if (!run.exit || crossed || !jobAt(run).door) return { notice: readerStatus(reader) };
    if (!(await netWriter(bundle)(run, run, request, true)))
      throw new Error("The gate changed. Reload your campaign.");
    return;
  }
  if (run.exit || missing.length || online(run)) return { notice: readerStatus(reader) };
  if (intent !== "jack") return { notice: readerStatus(reader), approach: true };
  if (!(await netWriter(bundle)(run, perform(run, "jack"), request)))
    throw new Error("The reader changed. Reload your campaign.");
}
