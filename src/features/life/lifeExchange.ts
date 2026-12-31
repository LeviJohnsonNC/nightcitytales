import type { CampaignEvent } from "@/lib/backend";

type ExchangeEvent = Pick<CampaignEvent, "id" | "type" | "seq" | "summary"> & {
  data?: CampaignEvent["data"] | null;
};

/** Only the explicit job controls save a decision in place of player text. */
export function directJobDecision(event: ExchangeEvent) {
  if (event.type !== "life_narration") return null;
  const { decision, jobRequest } =
    (event.data as { decision?: unknown; jobRequest?: unknown } | null) ?? {};
  if ((decision !== "leave" && decision !== "deliver") || typeof jobRequest !== "string")
    return null;
  return jobRequest.startsWith(decision + "-") &&
    /^[1-9]\d*$/.test(jobRequest.slice(decision.length + 1))
    ? decision
    : null;
}

/** Keep a throw and the paid follow-up together. A new command, even a
 * free one, must not inherit the last command's costs. */
export function jobReceiptTurn(events: readonly ExchangeEvent[]) {
  for (let index = events.length - 1; index >= 0; index--) {
    const event = events[index]!;
    if (
      event.type === "player_input" ||
      event.type === "travelled" ||
      event.type === "check_retracted" ||
      SCENE_BOUNDARY.has(event.type) ||
      directJobDecision(event)
    )
      return event.id;
  }
  return undefined;
}

/** Suggested actions append an instruction for the GM to an otherwise ordinary
 * recorded player input. Remove that exact generated suffix when displaying it. */
export function playerWords(text: string): string {
  return text.replace(
    /\n\(ENGINE: this action leans on [a-z0-9_]+\. Propose a skill_check with that skillId and a DV from the published table, and stop\. Do not decide what it turns up\.\)$/,
    "",
  );
}

const SCENE_BOUNDARY = new Set([
  "day_began",
  "moved_house",
  "neighborhood_action",
  "phase_changed",
  "mission_started",
  "mission_completed",
  "encounter_started",
  "encounter_ended",
]);

/** Recover the words that actually preceded the visible reply, even when its
 * check was resolved in a second call. An unanswered request or an options
 * request cannot replace the preceding exchange. */
export function lifeExchange(
  events: readonly ExchangeEvent[],
  passage: ExchangeEvent | undefined,
  includesDeparture = false,
) {
  if (!passage || passage.type !== "life_narration" || directJobDecision(passage))
    return { player: null, earlier: [] };
  const prior = events.filter((event) => event.seq < passage.seq);
  let player: ExchangeEvent | null = null;
  const earlier: ExchangeEvent[] = [];
  let crossedTravel = false;
  for (let index = prior.length - 1; index >= 0; index--) {
    const event = prior[index]!;
    if (SCENE_BOUNDARY.has(event.type)) break;
    if (event.type === "travelled") {
      if (!includesDeparture || crossedTravel) break;
      crossedTravel = true;
      continue;
    }
    if (event.type === "player_input" && event.summary) {
      player = event;
      if (crossedTravel) break;
      // Everything before this input belongs to the earlier scene history.
      for (let j = index - 1; j >= 0; j--) {
        const previous = prior[j]!;
        if (SCENE_BOUNDARY.has(previous.type) || previous.type === "travelled") break;
        if (previous.type === "life_narration" || previous.type === "player_input")
          earlier.unshift(previous);
      }
      break;
    }
    if (event.type === "life_narration" && !crossedTravel) break;
  }

  // Only show a bounded, contiguous end of the exchange in the scene.
  // The Journal retains all of the history.
  // Failed requests may have a ledger input but never a reply. Only display
  // earlier inputs that were followed by narration, keeping an opening on its own.
  const history: ExchangeEvent[] = [];
  let waiting: ExchangeEvent | null = null;
  for (const event of earlier) {
    if (event.type === "player_input") waiting = event;
    else {
      if (waiting) history.push(waiting);
      history.push(event);
      waiting = null;
    }
  }
  const recent = history.slice(-4);
  return { player, earlier: recent };
}

/** A button saves the opening before the reply. A typed yes can save the
 * reply just before the opening. Neither puts a fixer in the room. */
export function atAgreement(events: readonly ExchangeEvent[], reply: string | undefined) {
  const started = events.map((e) => e.type).lastIndexOf("mission_started");
  if (started < 0) return false;
  const since = events.slice(started + 1);
  if (
    since.some((e) =>
      [
        "travelled",
        "day_began",
        "encounter_started",
        "player_input",
        "check_prompt",
        "mission_completed",
      ].includes(e.type),
    )
  )
    return false;
  const reactions = since.filter((e) => e.type === "life_narration");
  return !reactions.length || (reactions.length === 1 && reactions[0]?.id === reply);
}
