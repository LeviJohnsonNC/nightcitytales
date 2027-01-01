import { LEDGER_EVENTS, lifeFightId, payloadOf } from "@/engine";
import {
  listLatestCampaignEventsOfTypes,
  readFightOpening,
  type CampaignEvent,
} from "@/lib/backend";

const MOVES = [
  "mission_started",
  "hook_offered",
  "hook_negotiated",
  "travelled",
  LEDGER_EVENTS.jobMoved,
  LEDGER_EVENTS.netAction,
  LEDGER_EVENTS.storyMoved,
];

/** The current job's opening carries the negotiated terms. A long investigation or
 * a long NET run can push it out of even the filtered window. Keep the fast first
 * read and only page backwards when the opening is missing. */
export async function jobHistory(id: string) {
  const rows = await listLatestCampaignEventsOfTypes(id, MOVES);
  while (rows.length && !rows.some((e) => e.type === "mission_started")) {
    const before = rows[0]!.seq;
    const older = await listLatestCampaignEventsOfTypes(id, MOVES, 400, before);
    if (!older.length || older.at(-1)!.seq >= before) break;
    rows.unshift(...older);
  }
  // An older accepted story did not copy earned intel onto mission_started.
  // Fetch just the negotiation if its offer fell outside the final page.
  const first = rows.map((r) => r.type).lastIndexOf("mission_started");
  if (
    first >= 0 &&
    !Array.isArray(payloadOf(rows[first]!)["learned"]) &&
    !rows.slice(0, first).some((r) => r.type === "hook_offered")
  ) {
    const negotiation = await listLatestCampaignEventsOfTypes(
      id,
      ["hook_offered", "hook_negotiated"],
      4,
      rows[first]!.seq,
    );
    return [...negotiation, ...rows.slice(first)];
  }
  return rows;
}

/** Only follow an outstanding encounter. An old brawl must never interrupt a new scene. */
export function fightBoundary(row: Pick<CampaignEvent, "type" | "data">) {
  return (
    [
      "encounter_ended",
      "encounter_started",
      "travelled",
      "gm_narration",
      "life_fight_settled",
    ].includes(row.type) ||
    (row.type === "life_narration" && !payloadOf(row)["sceneId"])
  );
}

/** After a long encounter, restore the opening and the friend answering a call.
 * The usual 200-row turn budget stays unchanged for every other scene. */
export async function recoverFight(id: string, events: CampaignEvent[]) {
  const last = events.slice().reverse().find(fightBoundary);
  if (last?.type !== "encounter_ended") return events;
  const data = payloadOf(last);
  const from = !data["calledOff"] && lifeFightId(data["origin"]);
  if (!from || events.some((e) => e.id === from)) return events;
  const opening = await readFightOpening(id, from);
  const first = events[0]!.seq;
  return [...opening.filter((e) => e.seq < first), ...events];
}
