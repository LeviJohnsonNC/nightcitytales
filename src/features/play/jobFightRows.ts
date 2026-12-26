/** A job's fight that has not started, read back off the ledger.
 *
 * The narration it came up in holds it (`jobFightEventData`), and it stays there until the
 * player fights or finds another way. Nothing else is kept: where it stands is folded out of
 * the rolls, and who is still in the way out of the receipts. Pure. */
import { DEFAULT_START, listed, standoffAfter } from "@/engine";
import { readJobFight, readLifeFightMarks, readLifeFightSettled } from "@/engine/ledger";
import {
  promptOf,
  standoffId,
  standoffTries,
  type Row as RollRow,
} from "@/features/life/gm/standoffRows";
import type { Facing } from "@/features/life/gm/standoffOps";
import type { CampaignEvent } from "@/lib/backend";

type Row = RollRow & Pick<CampaignEvent, "beat_id">;
export type JobFacing = Facing & { job: NonNullable<Facing["job"]> };
export type PendingJobFight = JobFacing | { stage: "tell"; report: string; rolled: string | null };

function heldIn(row: Row | undefined): Omit<JobFacing, "stage" | "standoff"> | null {
  const held = row?.type === "gm_narration" ? readJobFight(row.data) : null;
  if (!row || !held) return null;
  const at = (row.data as { at?: unknown } | null)?.at;
  return {
    id: row.id,
    at: typeof at === "string" ? at : DEFAULT_START,
    where: "",
    room: null,
    fight: held.fight,
    job: { held, beatId: row.beat_id },
  };
}
const now = (rows: readonly Row[], held: NonNullable<ReturnType<typeof heldIn>>) =>
  standoffAfter(held.fight, standoffTries(rows, held.id));
/** Which held fight a receipt is for. */
const heldFor = (rows: readonly Row[], receipt: Row) => {
  const filed = readLifeFightSettled(receipt.data)?.encounterId;
  return heldIn(rows.find((e) => standoffId(e.id) === filed));
};

/** What a job is waiting on before it goes any further, or null. */
export function pendingJobFight(rows: readonly Row[]): PendingJobFight | null {
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i]!;
    if (["encounter_started", "beat_advanced", "job_settled", "mission_started"].includes(row.type))
      return null;
    if (row.type === "life_fight_settled") {
      const held = heldFor(rows, row);
      const settled = held && readLifeFightSettled(row.data);
      // When a roll is what got them out of it, the next scene is what came of that roll.
      const last =
        held && now(rows, held).end && rows.filter((e) => e.type === "skill_check").at(-1);
      return (
        settled && { stage: "tell", report: settled.report, rolled: last ? promptOf(last) : null }
      );
    }
    if (row.type !== "gm_narration") continue;
    const held = heldIn(row);
    if (!held) return null;
    const standoff = now(rows, held);
    return { ...held, stage: standoff.end ? "calm" : "start", standoff };
  }
  return null;
}

export type JobOpposition = {
  /** Whoever thought better of it while the player was still talking. */
  gone: ReadonlySet<string>;
  /** The player has walked away from the rest of them once already. */
  again: boolean;
  /** Nobody is in the way any more: who they were, in words. */
  cleared: string | null;
};

/** Who is still in the way at this point of the job, after every fight there nobody had. */
export function jobOpposition(rows: readonly Row[], beatId: string | null): JobOpposition {
  const gone = new Set<string>();
  let again = false;
  let cleared: string | null = null;
  for (const row of rows) {
    const marks = row.type === "life_fight_settled" ? readLifeFightMarks(row.data) : null;
    if (!marks || marks.undone) continue;
    const held = heldFor(rows, row);
    if (!held || held.job.beatId !== beatId) continue;
    const standoff = now(rows, held);
    for (const p of standoff.gone) gone.add(p.id);
    if (marks.stayed) for (const p of standoff.against) gone.add(p.id);
    again = !marks.stayed;
    cleared = marks.stayed ? listed(held.fight.against.map((p) => p.name)) : null;
  }
  return { gone, again, cleared };
}
