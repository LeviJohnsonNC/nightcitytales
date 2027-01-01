/**
 * Reading the settlement back out of the ledger, for the wrap-up screen.
 *
 * The point of showing this is that a number which silently changed teaches
 * the player nothing. Seeing "2 died · 5 shots exchanged → Militech
 * Investigation 2/6 → 5/6" is what makes the pressure feel earned rather than
 * arbitrary, and it is the same argument as showing the oracle rolls: the
 * engine's reasoning should be inspectable.
 *
 * Pure: the ledger row in, a shape the screen can render out.
 */
import {
  LEDGER_EVENTS,
  OBSERVATION_MEANINGS,
  readJobApproach,
  readJobAfter,
  readJobAccount,
  type JobAccount,
  eventsForThisJob,
  isObservation,
  type JobMechanicalCost,
  type Observation,
} from "@/engine";
import { readLifeFightMarks } from "@/engine/ledger";
import { SETTLEMENT_EVENT as SETTLED } from "@/features/campaign/aftermath";
import type { CampaignEvent } from "@/lib/backend";

export { SETTLEMENT_EVENT } from "@/features/campaign/aftermath";

export type SettlementLine = {
  observation: Observation;
  count: number;
  /** What the engine read, in its own words. */
  because: string;
  /** What that word means, so the vocabulary explains itself. */
  meaning: string;
};

export type SettlementView = {
  approach: string | null;
  account: JobAccount | null;
  broker: string | null;
  outcome: string | null;
  brokerKey: string | null;
  lines: SettlementLine[];
  payment: { key: string; agreed: number; paid: number; text?: string } | null;
  /** What the story of it sold for, and how many things were in it. */
  sold: { things: number; eb: number } | null;
  /** Whether it came to a fight in Life, which was charged for the moment it was over. */
  fought: boolean;
  mechanical: JobMechanicalCost;
  pressure: Array<{
    kind: "clock" | "standing";
    key: string;
    label: string;
    before: number;
    after: number;
  }>;
  people: Array<{ key: string; name: string; before: number | null; after: number; cost?: string }>;
};

/** Older receipts used hospital wording for any injury that got through armor. */
export function settlementWoundText(text: string): string {
  return text.replace(/\b(\d+) put in hospital\b/g, "$1 wounded");
}

function bag(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function number(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function mechanicalFrom(value: unknown): JobMechanicalCost {
  const raw = bag(value);
  const hp = bag(raw["hp"]);
  const hpBefore = number(hp["before"]);
  const hpAfter = number(hp["after"]);
  const armor = Array.isArray(raw["armor"])
    ? raw["armor"].flatMap((entry) => {
        const row = bag(entry);
        const location = row["location"];
        const before = number(row["before"]);
        const after = number(row["after"]);
        const ablated = number(row["ablated"]);
        return (location === "head" || location === "body") &&
          before !== null &&
          after !== null &&
          ablated !== null
          ? [{ location: location as "head" | "body", before, after, ablated }]
          : [];
      })
    : [];
  const ammunition = Array.isArray(raw["ammunition"])
    ? raw["ammunition"].flatMap((entry) => {
        const row = bag(entry);
        const inventoryId = row["inventoryId"];
        const weapon = row["weapon"];
        const before = number(row["before"]);
        const after = number(row["after"]);
        const spent = number(row["spent"]);
        return typeof inventoryId === "string" &&
          typeof weapon === "string" &&
          before !== null &&
          after !== null &&
          spent !== null
          ? [{ inventoryId, weapon, before, after, spent }]
          : [];
      })
    : [];
  return {
    hp:
      hpBefore !== null && hpAfter !== null
        ? { before: hpBefore, after: hpAfter, lost: number(hp["lost"]) ?? 0 }
        : null,
    armor,
    ammunition,
    criticalInjuries: number(raw["criticalInjuries"]) ?? 0,
  };
}

function changesFrom(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const row = bag(entry);
    const kind = row["kind"];
    const key = row["key"];
    const label = row["label"];
    const before = number(row["before"]);
    const after = number(row["after"]);
    return (kind === "clock" || kind === "standing") &&
      typeof key === "string" &&
      typeof label === "string" &&
      before !== null &&
      after !== null
      ? [{ kind: kind as "clock" | "standing", key, label, before, after }]
      : [];
  });
}

function peopleFrom(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const row = bag(entry);
    const key = row["key"];
    const name = row["name"];
    const after = number(row["after"]);
    const before = row["before"] === null ? null : number(row["before"]);
    return typeof key === "string" && typeof name === "string" && after !== null
      ? [{ key, name, before, after }]
      : [];
  });
}

const foughtInLife = (events: readonly CampaignEvent[]): boolean => {
  // One that never came to blows is not one that was fought.
  const types = events
    .filter(
      (e) => !(e.type === LEDGER_EVENTS.lifeFightSettled && readLifeFightMarks(e.data)?.quiet),
    )
    .map((e) => e.type);
  return types.lastIndexOf(LEDGER_EVENTS.lifeFightSettled) > types.lastIndexOf("mission_started");
};

/**
 * The most recent settlement, or null when this campaign has not finished a job.
 *
 * Read from the ledger rather than held in memory so the wrap-up screen shows
 * the same thing after a reload, and so it cannot disagree with what was
 * actually written.
 */
export function settlementFrom(events: CampaignEvent[]): SettlementView | null {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i];
    if (event?.type === "mission_started") return null;
    if (event?.type !== SETTLED) continue;
    const data = bag(event.data);

    const lines: SettlementLine[] = [];
    const findings = data["findings"];
    if (Array.isArray(findings)) {
      for (const raw of findings) {
        const finding = bag(raw);
        const observation = finding["observation"];
        const count = finding["count"];
        if (!isObservation(observation)) continue;
        lines.push({
          observation,
          count: typeof count === "number" && count > 0 ? count : 1,
          because:
            typeof finding["because"] === "string"
              ? observation === "wounded"
                ? settlementWoundText(finding["because"])
                : finding["because"]
              : "",
          meaning: OBSERVATION_MEANINGS[observation],
        });
      }
    }

    const contacts = readJobAfter(data)?.contacts;
    const payment = bag(data["payment"]);
    const sale = bag(data["sold"]);
    const [things, eb] = [number(sale["things"]), number(sale["eb"])];

    const broker = data["brokerName"],
      brokerKey = data["brokerKey"],
      outcome = data["outcome"];
    return {
      account: readJobAccount(data),
      broker: typeof broker === "string" ? broker : null,
      brokerKey: typeof brokerKey === "string" ? brokerKey : null,
      outcome: typeof outcome === "string" ? outcome : null,
      lines,
      approach: readJobApproach(data),
      payment:
        typeof payment["paid"] === "number"
          ? {
              key:
                payment["paid"] > 0 && payment["key"] === "forgone"
                  ? "paid"
                  : typeof payment["key"] === "string"
                    ? payment["key"]
                    : "paid",
              ...(typeof payment["text"] === "string" && { text: payment["text"] }),
              agreed: typeof payment["agreed"] === "number" ? payment["agreed"] : 0,
              paid: payment["paid"],
            }
          : null,
      sold: things && eb ? { things, eb } : null,
      fought: foughtInLife(eventsForThisJob(events.slice(0, i))),
      mechanical: mechanicalFrom(data["mechanical"]),
      pressure: changesFrom(data["pressure"]),
      people: peopleFrom(data["people"]).map((p) => {
        const cost = contacts?.find((c) => c.key === p.key)?.cost;
        return cost ? { ...p, cost } : p;
      }),
    };
  }
  return null;
}

/** True when the money did not all arrive. */
export function wasShorted(view: SettlementView): boolean {
  return (
    view.payment !== null &&
    view.payment.key !== "forgone" &&
    view.payment.paid < view.payment.agreed
  );
}
