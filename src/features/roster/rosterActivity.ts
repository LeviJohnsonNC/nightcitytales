import {
  describePosition,
  findMission,
  getPlace,
  isOpeningChoice,
  OPENING_FALLBACK,
  payloadOf,
  readJobSettledMeta,
} from "@/engine";
import type { RosterEntry, RosterEvent } from "@/lib/backend";

export const ROSTER_RECAP_EVENTS = [
  "opening_selected",
  "mission_started",
  "job_settled",
  "hook_declined",
  "campaign_ended",
  "encounter_ended",
  "travelled",
  "neighborhood_action",
  "cast_approached",
  "cyberware_installed",
  "moved_house",
  "purchase",
  "sold",
  "downtime_rest",
  "downtime_bills",
  "downtime_purchase",
  "downtime_repair",
  "downtime_speedheal",
  "skill_raised",
  "role_rank_raised",
] as const;

function recap(event: RosterEvent): string {
  const data = payloadOf(event);
  if (event.type === "opening_selected" && isOpeningChoice(data["choice"])) {
    return `Chose “${OPENING_FALLBACK[data["choice"]].label}.”`;
  }
  if (event.type === "job_settled") {
    const title = payloadOf({ data: data["frame"] })["title"];
    const job =
      typeof title === "string" && title.trim()
        ? title.trim()
        : findMission(readJobSettledMeta(data).missionId)?.title;
    const paid = payloadOf({ data: data["payment"] })["paid"];
    if (job && typeof paid === "number" && Number.isFinite(paid)) {
      return paid > 0
        ? `Collected ${paid.toLocaleString()} eb for ${job}.`
        : `Closed out ${job} without a payout.`;
    }
  }
  return event.summary.replace(/\s+/g, " ").trim();
}

export function recentOutcomes(events: readonly RosterEvent[]): string[] {
  return [...new Set(events.map(recap).filter(Boolean))];
}

export function playedLabel(iso: string | null, now = new Date()): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const civilDay = (value: Date) =>
    Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()) / 86_400_000;
  const days = Math.max(0, civilDay(now) - civilDay(date));
  if (days === 0) return "Played today";
  if (days === 1) return "Played yesterday";
  if (days < 7) return `Played ${days} days ago`;
  return `Played ${new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  }).format(date)}`;
}

export function needsOpening(entry: RosterEntry) {
  return entry.campaign_status === "active" && entry.opening_pending && !entry.in_combat;
}

export function rosterActivity(entry: RosterEntry) {
  const place = entry.location_key ?? (entry.campaign_id ? null : entry.home_key);
  const location = place ? describePosition(place) : null;
  const wound =
    entry.wound_state === "mortal"
      ? "Mortally wounded"
      : entry.wound_state === "serious"
        ? "Seriously wounded"
        : null;
  const latest = recentOutcomes(entry.recent_events)[0];
  let status: string | null = null;
  if (entry.campaign_status === "lost") status = "Adventure ended";
  else if (entry.in_combat) status = "Fight in progress";
  else if (entry.opening_pending) status = "Opening choice pending";
  else if (entry.phase === "hook")
    status = entry.hook_title ? `Offer pending · ${entry.hook_title}` : "Job offer pending";
  else if (entry.phase === "aftermath") status = "In Aftermath";
  else if (entry.phase === "job") status = "On a job";
  else if (entry.campaign_status === "active" && !location) status = "Between jobs";

  return {
    location,
    locationName: (place && getPlace(place)?.name) || location,
    status,
    wound: entry.campaign_status === "active" ? wound : null,
    played: playedLabel(entry.played_at),
    recap:
      entry.opening_pending && !entry.in_combat
        ? "Your first night is ready."
        : (latest ?? (entry.campaign_id ? null : "Ready for a first night in Night City.")),
    action:
      entry.campaign_status !== "active"
        ? "Start adventure"
        : needsOpening(entry)
          ? "Choose an opening"
          : "Continue adventure",
  };
}
