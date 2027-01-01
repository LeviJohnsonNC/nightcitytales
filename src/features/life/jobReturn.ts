import { callsFromWork, workAt } from "@/engine/jobAfter";
import { LEDGER_EVENTS, payloadOf } from "@/engine/ledger";
import type { LifeSituation } from "@/engine/life";
import type { CampaignEvent, CampaignNpc } from "@/lib/backend";

type Row = Pick<CampaignEvent, "type" | "seq" | "id" | "data">;

/** Look up a real, still live message in the ledger. Never preview a
 * future call. A newer job, another identity, or a death retires it. */
export function workMessage(
  situations: readonly LifeSituation[],
  receipts: readonly Row[] | undefined,
  npcs: readonly Pick<CampaignNpc, "npc_id" | "name" | "status">[],
  day: number,
) {
  const pending = situations.filter(
    (s) =>
      s.status === "live" &&
      s.data?.["why"] === "calls" &&
      s.npcKey &&
      (s.dueDay === undefined || day < s.dueDay),
  );
  if (!pending.length || !receipts) return null;
  const calls = callsFromWork(
    receipts.filter((e) => e.type === LEDGER_EVENTS.jobSettled).sort((a, b) => a.seq - b.seq),
  );
  for (const m of calls.reverse()) {
    if (
      !m.call ||
      day <= m.day ||
      !pending.some(
        (s) => s.key === `moved_${m.who}` && s.npcKey === m.who && s.data?.["matter"] === m.id,
      )
    )
      continue;
    if (!npcs.some((n) => n.status !== "dead" && n.npc_id === m.who && n.name === m.name)) continue;
    return {
      name: m.name,
      words: m.call,
      key: m.who,
      draft: `I call ${m.name} back about the message on my Agent. `,
    };
  }
  return null;
}

/** One detail on the actual trip back. Loading the end of a job, looking
 * at the map, and later turns at this address aren't new arrivals. */
export function backAtWorkplace(
  events: readonly Pick<Row, "type" | "data" | "seq">[],
  receipts: readonly Row[] | undefined,
  here: string,
) {
  let narrated = false;
  for (let i = events.length - 1; i >= 0; i--) {
    const row = events[i]!;
    if (row.type === "travelled") {
      if (payloadOf(row)["to"] !== here) return null;
      return workAt(
        receipts?.filter((r) => r.seq < row.seq),
        here,
      );
    }
    if (row.type === "life_narration" && !narrated) {
      narrated = true;
      continue;
    }
    if (
      [
        LEDGER_EVENTS.shopSeen,
        LEDGER_EVENTS.milestone,
        LEDGER_EVENTS.wantReached,
        LEDGER_EVENTS.grewCloser,
        LEDGER_EVENTS.peopleRemember,
        "life_options",
        "place_changed",
      ].some((t) => t === row.type)
    )
      continue;
    return null;
  }
  return null;
}
