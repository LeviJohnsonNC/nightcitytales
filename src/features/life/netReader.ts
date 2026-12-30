import { jobMovedEventData, netActionEventData } from "@/engine/ledger";
import { approach, readerAt, resumeRun, runnerKit, traceOf } from "@/engine/netrun/live";
import type { Run } from "@/engine/netrun/afterHours";
import { liveRoleAbility } from "@/features/play/roleAbilityModel";
import { saveNetAction, type Json } from "@/lib/backend";
import type { LifeBundle } from "./lifeBundleOps";

export function netReader({ job, campaign, character, vitals, inventory, cyberware }: LifeBundle) {
  if (
    !job?.net ||
    character.character.role !== "netrunner" ||
    campaign.location_key !== job.file.placeKey
  )
    return null;
  const { file, moves, net } = job;
  const { trace } = net;
  if (net.stale) return null;
  if (trace) {
    if (trace.day !== campaign.day) return null;
    try {
      const run = resumeRun(file, moves, trace);
      if (!run || (!trace.ended && run.hp !== vitals.hp_current)) return null;
      return { run, side: "", missing: [] };
    } catch {
      // A changed job or unreadable receipt must never trap the player in a modal.
      return null;
    }
  }
  const side = readerAt(file, moves, campaign.day, campaign.location_key);
  const rank = liveRoleAbility(character)?.rank;
  if (!side || !rank || vitals.hp_current < 1) return null;
  const { missing, programs } = runnerKit(
    inventory.filter((i) => i.quantity > 0 && i.condition !== "broken").map((i) => i.item_id),
    cyberware.map((i) => i.item_id),
  );
  return {
    side,
    missing,
    run: approach(file, moves, campaign.day, rank, vitals.hp_current, programs),
  };
}

// One closure per mounted reader. A second tab cannot advance an old sequence.
export function netWriter(bundle: LifeBundle, persist = saveNetAction) {
  const { campaign, job } = bundle;
  let seq = job!.net!.seq;
  return async (before: Run, next: Run, request: string) => {
    const nextSeq = await persist({
      campaign: campaign.id,
      place: campaign.location_key,
      minute: campaign.minute,
      seq,
      request,
      before: before.hp,
      after: next.hp,
      data: netActionEventData(traceOf(next)),
      moves: next.moves.slice(before.moves.length).map(jobMovedEventData),
      summary: next.history.at(-1)!.message,
    } as unknown as Json);
    if (nextSeq) seq = nextSeq;
    return !!nextSeq;
  };
}
