import {
  AGENT_CALL_ENDED,
  hourAt,
  placeKeyOf,
  placeOpenGround,
  readCashFound,
  readJobMoved,
  readPurchaseEventData,
  readSoldEventData,
  resolvePosition,
  type AgentCall,
} from "@/engine";
import type { CampaignEvent } from "@/lib/backend";
import { isOutdoorSceneArea } from "../sceneArea";
import { arrivalMode } from "../sceneEnvironment";
import { lastSceneWhereabouts } from "../sceneWhereabouts";

export type Bed = "home" | "street-day" | "street-night" | "bodega" | "atlantis" | "xanadu";
export type Space = { bed: Bed; muffled?: boolean };
export type Cue =
  | "incoming"
  | "connect"
  | "hangup"
  | "cab"
  | "foot"
  | "debit"
  | "credit"
  | "reply"
  | "repair"
  | "handoff";

/** Keep the room through portrait changes, withheld room names and views through windows. */
export function lifeSpace(
  events: readonly CampaignEvent[],
  location: string,
  atHome: boolean,
  minute: number,
): Space {
  const where = lastSceneWhereabouts(events, location, atHome);
  const place = placeKeyOf(location);
  const area = where && "area" in where ? where.area.id : undefined;
  const street: Bed = hourAt(minute) === "day" ? "street-day" : "street-night";
  if (where && "ground" in where) return { bed: street };
  if (area && isOutdoorSceneArea(location, area))
    return { bed: street, muffled: area === "courtyard" };
  if (where && "room" in where) {
    return { bed: where.room.kind === "diner" ? "bodega" : "home" };
  }
  if (place === "t9" && area === "bodega") return { bed: "bodega" };
  if (place === "g6") return { bed: "atlantis", muffled: area === "alcove" };
  if (place === "t10") return { bed: "xanadu", muffled: area === "booth" };
  const district = resolvePosition(location);
  if (
    !where &&
    !atHome &&
    ((place && placeOpenGround(place)) || (district && !district.placeKey && !district.landmarkKey))
  )
    return { bed: street };
  return { bed: "home", muffled: !atHome };
}

function receipt(event: CampaignEvent, location: string): Cue | undefined {
  const data = event.data as Record<string, unknown> | null;
  switch (event.type) {
    case "travelled":
      return arrivalMode(location, event)?.mode;
    case "purchase":
      if ((readPurchaseEventData(data)?.cost ?? 0) > 0) return "debit";
      break;
    case "sold":
      if ((readSoldEventData(data)?.paid ?? 0) > 0) return "credit";
      break;
    case "life_action":
      if (readCashFound(data) || Number(data?.["repaid"]) > 0) return "credit";
      if (typeof data?.["jobCash"] === "number" && data["jobCash"] < 0) return "debit";
      // A bare amount can also be a job sale. Its typed job receipt decides that case.
      break;
    case "downtime_bills":
      if (Number(data?.["total"]) > 0) return "debit";
      break;
    case "downtime_repair":
      if (Number(data?.["restoredSp"]) > 0) return "repair";
      break;
    case "job_moved": {
      const job = readJobMoved(data);
      if (job?.ended === "delivered") return "handoff";
      if (job?.ended === "sold") return "credit";
      break;
    }
    case "inventory_changed":
      if (data?.["mode"] === "give" && Number(data["quantity"]) > 0) return "handoff";
  }
  return undefined;
}

type Visit = {
  events: readonly CampaignEvent[];
  location: string;
  call: AgentCall | null;
  waiting: boolean;
  held: boolean;
  cash: number;
};

/** Only sound newly committed facts. The initial snapshot establishes a baseline, as
 * does returning to a campaign, unmuting, recovering visibility or leaving a fight. */
export function lifeCues() {
  let last: { seq: number; call: AgentCall | null; cash: number } | undefined;
  let waitingSince: number | undefined;
  let quietUntil = 0;
  return (visit: Visit | null, now: number): Cue | undefined => {
    if (!visit) {
      quietUntil = 0;
      last = undefined;
      waitingSince = undefined;
      return;
    }
    const { events, call, location, waiting, cash, held } = visit;
    const seq = events.at(-1)?.seq ?? 0;
    const prior = last;
    if (prior && seq < prior.seq) return;

    const began = waitingSince;
    waitingSince = waiting && !held ? (began ?? now) : undefined;
    last = { seq, call, cash };
    if (!prior || held || seq === prior.seq) return;
    const fresh = events.filter((e) => e.seq > prior.seq);
    const narration = fresh.some((e) => e.type === "life_narration");
    if (
      fresh.some(
        (e) => e.type === "skill_check" || e.type === "oracle_roll" || e.type === "encounter_ended",
      )
    ) {
      quietUntil = now + 1800;
      return;
    }
    if (now < quietUntil) return;
    let cue: Cue | undefined;
    if (call && narration && call.contactKey !== prior.call?.contactKey)
      cue = call.direction === "incoming" ? "incoming" : "connect";
    else if (
      prior.call &&
      !call &&
      (fresh.some((e) => e.type === AGENT_CALL_ENDED) ||
        (narration && !fresh.some((e) => e.type === "travelled")))
    )
      cue = "hangup";
    else {
      for (const event of fresh) {
        const effect = receipt(event, location);
        if (effect) cue = effect;
      }
      if (
        !cue &&
        cash !== prior.cash &&
        fresh.some((event) => {
          const data = event.data as { amount?: unknown } | null;
          return (
            event.type === "life_action" && typeof data?.amount === "number" && data.amount > 0
          );
        })
      )
        cue = cash > prior.cash ? "credit" : "debit";
      if (!cue && began !== undefined && now - began >= 4000 && narration) cue = "reply";
    }
    if (cue) quietUntil = now + 850;
    return cue;
  };
}
