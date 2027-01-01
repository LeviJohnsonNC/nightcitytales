import { formatTimeOfDay } from "@/engine/clock";
import {
  readAttackEventData,
  readFirstNight,
  readInteraction,
  readLifeNetAction,
  readNetAction,
  readSkillCheckEventData,
  readStandoffRolled,
  readTurnProvenance,
  type TurnProvenance,
} from "@/engine/ledger";
import type { LogRow } from "@/lib/backend/logPages";
import { directJobDecision, playerWords } from "../life/lifeExchange";

// Only player-facing receipts. In particular, never dump data, roll, flags,
// hidden clocks, encounter plans, oracle results or GM notes.
export const LOG_TYPES = [
  "player_input",
  "interaction_note",
  "life_narration",
  "gm_narration",
  "life_options",
  "check_prompt",
  "skill_check",
  "check_retracted",
  "action_refused",
  "travelled",
  "life_action",
  "inventory_changed",
  "shop_browsed",
  "purchase",
  "sold",
  "reload",
  "cyberware_installed",
  "hook_offered",
  "hook_negotiated",
  "hook_declined",
  "hook_expired",
  "mission_started",
  "mission_completed",
  "job_moved",
  "story_moved",
  "job_settled",
  "day_began",
  "phase_changed",
  "moved_house",
  "neighborhood_action",
  "agent_call_ended",
  "encounter_started",
  "attack",
  "cover_damaged",
  "morale",
  "death_save",
  "encounter_ended",
  "life_fight_settled",
  "net_action",
  "life_net_action",
  "ip_awarded",
  "skill_raised",
  "role_rank_raised",
];
const visible = new Set(LOG_TYPES);

type Line = { type: string; text: string; provenance?: TurnProvenance };
type Entry = {
  seq: number;
  time: string;
  day?: number;
  minute?: number;
  place?: string;
  phase?: string;
  source?: string;
  player?: string;
  retryOf?: number;
  lines: Line[];
};
export type LogRange = { last: number } | { day: number } | "all";

const transitions: Record<string, string> = {
  hook_offered: "hook",
  hook_declined: "life",
  hook_expired: "life",
  mission_started: "job",
  mission_completed: "aftermath",
  phase_changed: "life",
};

function receipt(row: LogRow) {
  const text = row.summary ?? "";
  if (row.type === "skill_check") {
    const result = readSkillCheckEventData(row.data);
    if (result?.success != null && !/SUCCESS|FAILURE/i.test(text))
      return text + (result.success ? " · success" : " · failure");
  }
  if (row.type === "attack") {
    const hit = readAttackEventData(row.data);
    if (hit?.hpBefore != null && hit.hpAfter != null)
      return text + ` · HP ${hit.hpBefore} → ${hit.hpAfter}`;
  }
  return text;
}

/** One campaign, oldest first. Request and prompt links beat proximity.
 * Old saves lack some links, so preserve the observed order without inventing
 * a failure for an input that has no recorded reply. */
export function campaignLog(rows: readonly LogRow[], range: LogRange = "all") {
  const entries: Entry[] = [];
  const requests = new Map<string, Entry>();
  const checks = new Map<string, Entry>();
  let current: Entry | undefined;
  let day: number | undefined, place: string | undefined, phase: string | undefined;
  for (const row of rows) {
    const { type, data, summary, seq } = row;
    if (!visible.has(type)) continue;
    const meta = readInteraction(data);
    const narration = type === "life_narration" || type === "gm_narration";
    const options = type === "life_options";
    const note = type === "interaction_note";
    const input = type === "player_input";
    const net =
      type === "life_net_action"
        ? readLifeNetAction(data)
        : type === "net_action"
          ? readNetAction(data)
          : null;
    const first = readFirstNight(data);
    const decision = directJobDecision(row);
    const standoff = type === "check_prompt" && readStandoffRolled(data);
    const key = net ? row.id : (meta.requestId ?? (input ? row.id : null));
    const button = meta.source === "button" && !input;
    const tripFromButton =
      button && type === "travelled" && current?.player && !current.source && !current.lines.length;
    const standoffChoice = button && type === "life_fight_settled";
    const prior = key ? requests.get(key) : undefined;
    const linked =
      (meta.checkId && checks.get(meta.checkId)) ||
      (note && key && checks.get(key)) ||
      (!input && prior);
    const retry = input && prior;
    const text = receipt(row);
    day = net?.day ?? meta.day ?? day;
    if (type === "day_began") {
      current = undefined;
      continue;
    }
    if (narration || options || input || note || first) place = meta.at ?? place;
    phase = meta.phase ?? phase;
    const separate =
      input ||
      options ||
      first ||
      decision ||
      net ||
      (note && (meta.source || key || meta.failed === "options")) ||
      (standoff && (current?.source !== "standoff" || current.lines.length > 0)) ||
      (button &&
        !tripFromButton &&
        !(standoffChoice && current?.source === "standoff" && !current.lines.length)) ||
      type === "neighborhood_action" ||
      (type === "attack" && readAttackEventData(data)?.playerAttack);
    if (linked) current = linked;
    else if (
      !current ||
      separate ||
      (narration &&
        !meta.checkId &&
        (current.source === "options" || current.lines.some((l) => l.type === "failed")))
    ) {
      current = { seq, time: row.created_at, lines: [], ...(retry && { retryOf: retry.seq }) };
      entries.push(current);
    }
    if (day !== undefined) current.day ??= day;
    if (meta.minute !== null) current.minute ??= meta.minute;
    if (button) {
      current.source ??= "button";
      if (standoffChoice && meta.choice) current.player ??= meta.choice;
    }
    if (place) current.place ??= place;
    if (phase) current.phase ??= phase;
    if (key) requests.set(key, current);
    if (type === "check_prompt") checks.set(row.id, current);
    const lines = current.lines;
    if (first) {
      if (first.lead) lines.push({ type: "opening", text: first.lead });
      current.player = first.label;
      current.source = "button";
    }
    if (decision || options) {
      current.player = decision ?? "Suggest actions";
      current.source = options ? "options" : "button";
    }
    if (standoff && !current.player) {
      current.player = standoff.idea?.said ?? standoff.move;
      current.source = "standoff";
    }
    if (net) {
      current.source = "net";
      current.player = "crossed" in net && net.crossed ? "cross" : (net.actions.at(-1) ?? "NET");
    }
    if (input || note) {
      if (summary) current.player = playerWords(summary);
      if (meta.source) current.source = meta.source;
      if (meta.reply) lines.push({ type: "reply", text: meta.reply });
      if (meta.failed) lines.push({ type: "failed", text: meta.failed });
      continue;
    }
    const provenance = (narration || options) && readTurnProvenance(data);
    if (text) lines.push({ type, text, ...(provenance && { provenance }) });
    if (options && meta.labels.length)
      lines.push({ type: "choices", text: meta.labels.join(" | ") });
    if (type === "travelled") place = meta.destination ?? undefined;
    phase = transitions[type] ?? phase;
  }
  const log = entries.filter((e) => e.player || e.lines.length);
  if (range === "all") return log;
  return "day" in range ? log.filter((e) => e.day === range.day) : log.slice(-range.last);
}

const marks: Record<string, string> = {
  life_narration: "GM>",
  gm_narration: "GM>",
  opening: "GM>",
  life_options: "GM>",
  check_prompt: "?",
  failed: "!",
  action_refused: "!",
  reply: "→",
};

export function formatCampaignLog(log: Entry[], format: "txt" | "jsonl" = "txt") {
  if (format === "jsonl") return log.map((e) => JSON.stringify(e)).join("\n");
  let previous = "";
  return log
    .map((e) => {
      const header = [
        `#${e.seq}`,
        e.time,
        e.day !== undefined && "Day " + e.day,
        e.minute !== undefined && formatTimeOfDay(e.minute),
        e.phase,
        e.place,
        e.source,
        e.retryOf && "retry of #" + e.retryOf,
      ]
        .filter(Boolean)
        .join(" · ");
      const out = [header];
      const line = (prefix: string, text: string) =>
        out.push(prefix + " " + text.replace(/\r?\n/g, "\n   "));
      if (e.player) line("P>", e.player);
      for (const { type, text, provenance: p } of e.lines) {
        if (p) {
          const stamp = [
            p.narrator,
            p.promptVersion,
            p.model,
            p.servedModel && p.servedModel !== p.model && "→ " + p.servedModel,
          ]
            .filter(Boolean)
            .join(" ");
          if (stamp !== previous) line("@", stamp);
          previous = stamp;
        }
        line(marks[type] ?? "+", text);
      }
      return out.join("\n");
    })
    .join("\n\n");
}
