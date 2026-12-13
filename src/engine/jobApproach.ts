import { dispatchDebrief } from "./battlefieldResult";
import {
  LEDGER_EVENTS,
  readAttackEventData,
  readCoverAttacker,
  readEncounterRecap,
  readRescueCombatEnd,
} from "./ledger";
import { eventsForThisJob, type SettlementEvent } from "./settlement";

/** A hit, miss or attack on cover is one attempt. New receipts identify
 * the side explicitly, even when a character shares an opponent's name.
 * Never infer authorship from the weapon, summary or whose HP changed. */
export function attackAuthor(event: SettlementEvent, playerName: string) {
  const row =
    event.type === LEDGER_EVENTS.attack
      ? readAttackEventData(event.data)
      : event.type === LEDGER_EVENTS.coverDamage
        ? readCoverAttacker(event.data)
        : undefined;
  if (row === undefined) return null;
  if (!row?.attacker?.trim()) return "unknown";
  if (row.playerAttack !== undefined) return row.playerAttack ? "player" : "other";
  if (!playerName.trim() || ("target" in row && row.target === row.attacker)) return "unknown";
  return row.attacker === playerName ? "player" : "other";
}

function decision(data: unknown) {
  const rescue = readRescueCombatEnd(data);
  if (rescue) {
    const exits = new Map<string, string[]>();
    for (const { name, safe } of rescue.crew) {
      if (!safe) continue;
      const names = exits.get(safe.via) ?? [];
      names.push(name.split(" ")[0]!);
      exits.set(safe.via, names);
    }
    const lines = Array.from(exits, ([exit, names]) => {
      const who =
        names.length === 1 ? names[0] : names.slice(0, -1).join(", ") + " and " + names.at(-1);
      return who + " made it out via " + exit + ".";
    });
    if (!lines.length) lines.push("Nobody from the shift reached a pickup.");
    if (rescue.leftVia) lines.push("You left via " + rescue.leftVia + ".");
    return lines.join(" ");
  }
  const recap = readEncounterRecap(data);
  const office = recap && dispatchDebrief(recap.evidence, recap.actors);
  return office ? [office.highlight?.text, office.headline].filter(Boolean).join(" ") : null;
}

/** Only call on a complete job. The GM's capped log may miss the opening
 * turns. Settlement already has the full ledger and saves this once. */
export function jobApproach(events: SettlementEvent[], playerName: string): string | null {
  let own = 0,
    other = 0,
    unknown = 0;
  let moment: string | null = null;
  let combat = false;
  for (const event of eventsForThisJob(events)) {
    if (event.type === "encounter_ended") {
      combat = true;
      moment = decision(event.data) ?? moment;
    }
    const author = attackAuthor(event, playerName);
    if (author === "player") own++;
    if (author === "other") other++;
    if (author === "unknown") unknown++;
  }
  if (!combat && !own && !other && !unknown) return null;
  const lines = moment ? [moment] : [];
  if (unknown) lines.push("Some attacks could not be attributed.");
  else if (own || other || !moment) {
    lines.push(
      own === 0
        ? "You made no attacks."
        : own === 1
          ? "You made one attack."
          : "You made " + own + " attacks.",
    );
    if (other)
      lines.push(
        other === 1 ? "Someone else made one attack." : "Others made " + other + " attacks.",
      );
  }
  return lines.join(" ");
}
