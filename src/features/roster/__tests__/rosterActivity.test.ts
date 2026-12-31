import { describe, expect, it } from "vitest";
import type { RosterEntry, RosterEvent } from "@/lib/backend";
import { playedLabel, recentOutcomes, rosterActivity } from "../rosterActivity";

const saved: RosterEntry = {
  character_id: "character",
  name: "Ren",
  handle: null,
  role: "tech",
  portrait_id: null,
  portrait_path: null,
  home_key: null,
  campaign_id: null,
  campaign_status: null,
  phase: null,
  day: null,
  location_key: null,
  wound_state: null,
  in_combat: null,
  opening_pending: null,
  hook_title: null,
  played_at: null,
  started_at: null,
  recent_events: [],
  has_history: false,
  restart_available: true,
};

describe("roster recent activity", () => {
  it("names the job and the paid amount, then falls back to the saved summary for old receipts", () => {
    const settlement: RosterEvent = {
      seq: 42,
      type: "job_settled",
      summary: "The broker paid up.",
      data: { frame: { title: "A Night at the Opera" }, payment: { paid: 800 } },
    };
    expect(recentOutcomes([settlement, { ...settlement, seq: 41, data: {} }])).toEqual([
      "Collected 800 eb for A Night at the Opera.",
      "The broker paid up.",
    ]);
  });

  it("collapses repeated records without replacing a concrete quiet outcome", () => {
    const move: RosterEvent = {
      seq: 5,
      type: "moved_house",
      summary: "Moved into a new apartment.",
      data: {},
    };
    expect(recentOutcomes([move, { ...move, seq: 4 }])).toEqual([move.summary]);
  });

  it("labels starting, pending openings, and active encounters separately", () => {
    expect(rosterActivity(saved).action).toBe("Start adventure");
    const active = {
      ...saved,
      campaign_id: "campaign",
      campaign_status: "active",
      opening_pending: true,
    };
    expect(rosterActivity(active)).toMatchObject({
      action: "Choose an opening",
      status: "Opening choice pending",
    });
    expect(rosterActivity({ ...active, in_combat: true, wound_state: "serious" })).toMatchObject({
      action: "Continue adventure",
      status: "Fight in progress",
      wound: "Seriously wounded",
    });
  });

  it("uses the calendar day for last played", () => {
    const last = new Date(2026, 10, 29, 23, 50);
    expect(playedLabel(last.toISOString(), new Date(2026, 10, 30, 0, 5))).toBe("Played yesterday");
  });
});
