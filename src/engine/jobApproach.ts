import { LEDGER_EVENTS, readAttackEventData, readCoverAttacker } from "./ledger";
import { eventsForThisJob, settlementAttackCounts, type SettlementEvent } from "./settlement";

export function armorStoppedHit(hit: ReturnType<typeof readAttackEventData>) {
  return (
    hit?.hit === true &&
    hit.throughArmor === 0 &&
    hit.hpBefore !== null &&
    hit.hpBefore === hit.hpAfter &&
    !hit.criticalInjury &&
    !hit.bonusDamage
  );
}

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

/** Only call on a complete job. The GM's capped log may miss the opening
 * turns. Settlement already has the full ledger and saves this once. */
export function jobApproach(events: SettlementEvent[], playerName: string): string | null {
  let own = 0,
    other = 0,
    unknown = 0;
  let combat = false;
  const job = eventsForThisJob(events);
  for (const event of job) {
    if (event.type === "encounter_ended") combat = true;
    const author = attackAuthor(event, playerName);
    if (author === "player") own++;
    if (author === "other") other++;
    if (author === "unknown") unknown++;
  }
  if (!combat && !own && !other && !unknown) return null;
  const lines: string[] = [];
  if (unknown) lines.push("Some attacks could not be attributed.");
  else {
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
    const { shots, melee, cover } = settlementAttackCounts(job);
    if (cover || melee) {
      const parts = [
        shots === 1 ? "1 shot at a person" : shots + " shots at people",
        cover && (cover === 1 ? "1 attack on cover" : cover + " attacks on cover"),
        melee && (melee === 1 ? "1 melee attack" : melee + " melee attacks"),
      ];
      lines.push("All sides combined · " + parts.filter(Boolean).join(" · ") + ".");
    }
  }
  return lines.join(" ");
}
