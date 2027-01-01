import { payloadOf, readJobMoved } from "./ledger";
import { eventsForThisJob, type SettlementEvent } from "./settlement";

/** The settlement credits only the fee and any Media exclusive. A sale
 * or a cost already posted during play belongs on the receipt, never in
 * that transfer. Other cash changes can include unrelated errands. */
export type JobAccount = {
  sale: number;
  spent: number;
  /** Salvage and other awards already received on the street. */
  fightPay?: number;
  transfer: number;
  /** Balance change across the whole interval. Omit for older saves. */
  change: number | null;
  other: number | null;
};

type Entry = SettlementEvent & { seq?: number; summary?: string | null };
const integer = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n);
const amount = (n: unknown) => (integer(n) && n >= 0 ? n : null);
export function jobAccount(
  events: Entry[],
  beforePayment: number | undefined,
  transfer: number,
): JobAccount {
  const started = events.map((e) => e.type).lastIndexOf("mission_started");
  const opening = amount(payloadOf(events[started] ?? {})["openingCash"]);
  const inScope = eventsForThisJob(events);
  const last = inScope.at(-1);
  const linked = new Set(
    inScope.filter((e) => ["job_moved", "story_moved"].includes(e.type)).map((e) => e.seq),
  );
  const settled = new Set<number>();
  let sale = 0;
  let spent = 0;
  let fightPay = 0;
  const paidFights = new Set<string>();
  const after = started + 1 + inScope.length;
  for (const [i, event] of events.entries()) {
    if (i <= started) continue;
    const data = payloadOf(event);
    if (event.type === "life_fight_settled" && i < after) {
      const id = data["encounterId"];
      if (typeof id !== "string" || !id || paidFights.has(id)) continue;
      paidFights.add(id);
      const cash = payloadOf({ data: data["fightCash"] });
      fightPay += amount(cash["earned"]) ?? 0;
      spent += amount(cash["spent"]) ?? 0;
    }
    if (event.type !== "life_action") continue;
    const move = data["moveSeq"],
      delta = data["jobCash"];
    if (integer(move) && integer(delta)) {
      if (!linked.has(move) || settled.has(move)) continue;
      settled.add(move);
      if (delta < 0) spent -= delta;
      else if (last?.seq === move && readJobMoved(last.data)?.ended === "sold") sale = delta;
      continue;
    }
    // Legacy sales wrote a separate receipt directly after the decisive move.
    // Never infer cash from an ending on an interrupted save.
    const eb = amount(data["amount"]);
    if (!eb) continue;
    if (
      i === after &&
      last?.type === "job_moved" &&
      readJobMoved(last.data)?.ended === "sold" &&
      event.summary?.startsWith("Sold ")
    )
      sale = eb;
    if (i < after && (data["spent"] === true || event.summary?.startsWith(`Paid ${eb}eb —`)))
      spent += eb;
  }
  const change =
    opening !== null && amount(beforePayment) !== null ? beforePayment! + transfer - opening : null;
  return {
    sale,
    spent,
    ...(fightPay && { fightPay }),
    transfer,
    change,
    other: change === null ? null : change - transfer - sale - fightPay + spent,
  };
}

export function readJobAccount(data: unknown): JobAccount | null {
  const a = payloadOf({ data: payloadOf({ data })["account"] });
  const sale = amount(a["sale"]),
    spent = amount(a["spent"]),
    transfer = amount(a["transfer"]);
  const fightPay = amount(a["fightPay"]) ?? 0;
  const pay = fightPay ? { fightPay } : {};
  const change = a["change"],
    other = a["other"];
  if (sale === null || spent === null || transfer === null) return null;
  if (integer(change) && integer(other) && change === transfer + sale + fightPay - spent + other)
    return { sale, spent, ...pay, transfer, change, other };
  return { sale, spent, ...pay, transfer, change: null, other: null };
}
