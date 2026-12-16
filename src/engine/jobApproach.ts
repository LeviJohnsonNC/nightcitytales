import { dispatchDebrief } from "./battlefieldResult";
import { rescueRadioCall } from "./evacuation";
import {
  LEDGER_EVENTS,
  readAttackEventData,
  readCoverAttacker,
  readContactEvent,
  readAppealEventData,
  readIntervention,
  readEncounterId,
  readEncounterRecap,
  readRescueCombatEnd,
} from "./ledger";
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

/** Opening attacks may precede encounter_started. Match the actual fight and
 * victim, never the order in the log, a display name or a final HP total. */
export function armorDebrief(events: readonly SettlementEvent[], ending: unknown) {
  const encounterId = readEncounterId(ending);
  if (!encounterId) return "";
  const stops = events.filter((e) => {
    if (e.type !== LEDGER_EVENTS.attack || readEncounterId(e.data) !== encounterId) return false;
    const hit = readAttackEventData(e.data);
    return hit?.playerTarget && armorStoppedHit(hit);
  });
  if (!stops.length) return "";
  return stops.length === 1
    ? "Your armor stopped one hit."
    : "Your armor stopped " + stops.length + " hits.";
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
    if (rescue.radio && rescue.radio.kind !== "reported")
      lines.unshift(rescueRadioCall(rescue.radio));
    if (rescue.leftVia) lines.push("You left via " + rescue.leftVia + ".");
    return { text: lines.join(" "), rescued: rescue.outcome === "escaped" };
  }
  const recap = readEncounterRecap(data);
  const office = recap && dispatchDebrief(recap.evidence, recap.actors);
  if (!office) return null;

  // Follow a confirmed opening through the exchange, even if the next
  // trick failed. The courier's actual fate always comes from the headline.
  const { moments, highlight, headline } = office;
  const exchange = moments.find((m) => m.move === "handoff");
  let story = [highlight?.text];
  if (exchange) {
    const opening = moments.find((m) => m.round < exchange.round && m.reaction);
    const followUp = moments.find(
      (m) => m.round > exchange.round && (m.reaction || m.move === "bluff"),
    );
    story = [opening?.text, exchange.text, followUp?.text];
  }
  return { text: [...story, headline].filter(Boolean).join(" "), rescued: false };
}

/** Only call on a complete job. The GM's capped log may miss the opening
 * turns. Settlement already has the full ledger and saves this once. */
export function jobApproach(events: SettlementEvent[], playerName: string): string | null {
  let own = 0,
    other = 0,
    unknown = 0;
  let moment: ReturnType<typeof decision> = null;
  let combat = false;
  let contactAttempt = false;
  const contact = new Set<string>();
  const job = eventsForThisJob(events);
  for (const event of job) {
    if (event.type === "encounter_ended") {
      combat = true;
      moment = decision(event.data) ?? moment;
    }
    if (event.type === LEDGER_EVENTS.skillCheck) {
      const appeal = readAppealEventData(event.data);
      if (appeal)
        contact.add(
          "You asked " +
            appeal.listeners.map((p) => p.name).join(" and ") +
            " to walk away. " +
            (appeal.success ? "They heard you out." : "They refused."),
        );
      const play = readIntervention(event.data);
      if (play?.success) {
        const effect = play.intercept
          ? "called off the interception at " + play.intercept
          : play.watch
            ? "dropped the watch at " + play.watch
            : play.bargain
              ? "agreed to give ground if you kept your distance"
              : play.standstill
                ? "agreed to hold position"
                : "turned their attention to you";
        contact.add(
          (play.bargain
            ? "You struck a conditional bargain. "
            : play.standstill
              ? "You negotiated a pause. "
              : "You bought time for " + play.person + ". ") +
            play.target +
            " " +
            effect +
            ".",
        );
      }
    }
    if (event.type === LEDGER_EVENTS.combatContact) {
      const row = readContactEvent(event.data);
      if (row) {
        contactAttempt = true;
        if (row.success) {
          if (row.kind === "yield") contact.add(row.target + " surrendered.");
          else if (row.kind === "restrain") contact.add("You restrained " + row.target + " alive.");
          else if (row.kind === "assist") contact.add("You pulled " + row.target + " clear.");
          else if (row.watchBroken) contact.add("You broke " + row.target + "’s watch.");
        }
      }
    }
    const author = attackAuthor(event, playerName);
    if (author === "player") own++;
    if (author === "other") other++;
    if (author === "unknown") unknown++;
  }
  if (!combat && !own && !other && !unknown) return null;
  const lines = moment ? [moment.text] : [];
  lines.push(...contact);
  if (unknown) lines.push("Some attacks could not be attributed.");
  else if (own || other || !moment || moment.rescued) {
    lines.push(
      !own && contactAttempt
        ? "You made no weapon or unarmed strikes."
        : !own && moment?.rescued
          ? "You got the whole shift out without making an attack."
          : own === 0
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
