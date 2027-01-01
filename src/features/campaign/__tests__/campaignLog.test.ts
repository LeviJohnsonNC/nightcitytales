import { describe, it, expect } from "vitest";
import { campaignLog, formatCampaignLog, LOG_TYPES } from "../campaignLog";
import { readLogPages, type LogRow } from "@/lib/backend/logPages";
import { fetchCampaignLog } from "../../../../evals/ledgerSource";
import { turnProvenanceData } from "@/engine/ledger";

const id = "c01dcafe-1234-1234-1234-123456789012";
function row(seq: number, type: string, summary: string, data: LogRow["data"] = {}): LogRow {
  return {
    id: "e" + seq,
    campaign_id: id,
    seq,
    created_at: "2026-11-03T16:04:00Z",
    type,
    summary,
    data,
  };
}

describe("private campaign transcript", () => {
  it("links checks, automatic results and the reply across an options request without exposing the packet", () => {
    const log = campaignLog([
      row(1, "player_input", "Open the door.", {
        requestId: "a",
        source: "typed",
        phase: "life",
        at: "p4",
        day: 4,
      }),
      row(2, "life_narration", "It’s locked.", {
        requestId: "a",
        gm_notes: { hidden: "SECRET" },
        ...turnProvenanceData({
          narrator: "gm",
          model: "m",
          promptVersion: "v1",
          servedModel: "m2",
        }),
      }),
      row(3, "check_prompt", "Pick Lock DV13", { requestId: "a", lose: "SECRET" }),
      row(4, "life_options", "Try something?", {
        actions: [{ label: "Walk away", extra: "SECRET" }],
      }),
      row(5, "skill_check", "18 vs 13", {
        auto: true,
        prompt_event_id: "e3",
        skill_id: "pick",
        success: true,
      }),
      row(6, "life_narration", "Click.\nThe door opens.", { resolvedCheckId: "e3" }),
      row(7, "people_remember", "SECRET"),
      row(8, "oracle_roll", "SECRET"),
    ]);
    expect(log).toHaveLength(2);
    expect(log[0]?.lines.map((l) => l.text)).toEqual([
      "It’s locked.",
      "Pick Lock DV13",
      "18 vs 13 · success",
      "Click.\nThe door opens.",
    ]);
    expect(log[1]?.lines.at(-1)?.text).toBe("Walk away");
    const txt = formatCampaignLog(log);
    expect(txt).toContain("@ gm v1 m → m2");
    expect(txt).toContain("P> Open the door.");
    const jsonl = formatCampaignLog(log, "jsonl");
    expect(jsonl.split("\n").map((line) => JSON.parse(line))).toEqual(log);
    expect(txt + jsonl).not.toMatch(/SECRET|campaign_id|requestId|c01dcafe/);
  });
  it("keeps retries distinct, strips only the generated suggestion instruction and keeps travel together", () => {
    const input =
      "Go downtown.\n(ENGINE: this action leans on stealth. Propose a skill_check with that skillId and a DV from the published table, and stop. Do not decide what it turns up.)";
    const rows = [
      row(10, "player_input", input, { source: "suggestion", requestId: "q", day: 2 }),
      row(11, "interaction_note", "", { failed: "turn", requestId: "q", error: "SECRET" }),
      row(12, "player_input", input, { source: "suggestion", requestId: "q", day: 2 }),
      row(13, "life_narration", "You leave.", { requestId: "q" }),
      row(14, "travelled", "Travelled downtown (15 min)."),
      row(15, "life_narration", "You arrive.", { requestId: "q", at: "d2" }),
      row(16, "day_began", "Day 3", { day: 3 }),
      row(17, "player_input", "I wait."),
    ];
    const log = campaignLog(rows, { day: 2 });
    expect(log).toHaveLength(2);
    expect(log[0]?.lines).toEqual([{ type: "failed", text: "turn" }]);
    expect(log[1]).toMatchObject({ source: "suggestion", retryOf: 10, player: "Go downtown." });
    expect(log[1]?.lines).toHaveLength(3);
    expect(campaignLog(rows, { last: 1 })).toMatchObject([
      { day: 3, player: "I wait.", lines: [] },
    ]);
    expect(formatCampaignLog(log)).not.toMatch(/SECRET|ENGINE/);
  });
  it("keeps historical prose, direct job controls, standoff ideas, NET and combat receipts", () => {
    const rows = [
      row(1, "player_input", "Look around."),
      row(2, "gm_narration", "Empty."),
      row(3, "life_narration", "You walk away.", { decision: "leave", jobRequest: "leave-2" }),
      row(4, "interaction_note", "Talk to me.", { source: "standoff", reply: "I’m listening." }),
      row(5, "life_net_action", "Online.", {
        net: {
          version: 2,
          day: 5,
          place: "x3",
          device: "south_gate",
          actions: ["jack"],
          hp: 20,
          rank: 4,
          programs: [],
          ended: false,
          crossed: false,
        },
      }),
      row(6, "interaction_note", "I jack in.", { requestId: "e5", source: "net" }),
      row(7, "attack", "You hit.", {
        attacker: "You",
        target: "Guard",
        player_attack: true,
        hp_before: 30,
        hp_after: 25,
      }),
    ];
    const log = campaignLog(rows);
    expect(log.map((e) => e.player)).toEqual([
      "Look around.",
      "leave",
      "Talk to me.",
      "I jack in.",
      undefined,
    ]);
    expect(formatCampaignLog(log)).toContain("HP 30 → 25");
  });
  it("counts whole interactions, not the 200-row play window", async () => {
    const rows = Array.from({ length: 1200 }, (_, i) =>
      row(i + 1, i % 2 ? "life_narration" : "player_input", String(i)),
    );
    const paged = await readLogPages(id, async (before) =>
      rows.filter((r) => !before || r.seq < before).slice(-137),
    );
    expect(paged).toEqual(rows);
    const recent = await readLogPages(
      id,
      async (before) => rows.filter((r) => !before || r.seq < before).slice(-137),
      20,
    );
    expect(recent).toHaveLength(137);
    expect(campaignLog(recent, { last: 20 })).toEqual(campaignLog(rows, { last: 20 }));
    const log = campaignLog(paged, { last: 20 });
    expect(log).toHaveLength(20);
    expect(log[0]?.player).toBe("1160");
    expect(log.at(-1)?.lines[0]?.text).toBe("1199");
  });
  it("scopes each developer read and rejects mixed campaigns and a stuck cursor", async () => {
    const pages = [[row(3, "player_input", "Third")], [row(1, "player_input", "First")], []];
    const env = {
      SUPABASE_URL: "https://example.invalid",
      SUPABASE_ACCESS_TOKEN: "token",
      SUPABASE_PUBLISHABLE_KEY: "pk",
    };
    const calls: string[] = [];
    const result = await fetchCampaignLog(id, LOG_TYPES, undefined, env, async (url) => {
      calls.push(String(url));
      return Response.json(pages.shift());
    });
    expect(result.map((r) => r.seq)).toEqual([1, 3]);
    expect(calls).toHaveLength(3);
    for (const url of calls) expect(new URL(url).searchParams.get("campaign_id")).toBe("eq." + id);
    await expect(readLogPages(id, async () => [row(1, "player_input", "Oops")])).rejects.toThrow(
      "sequence",
    );
    await expect(
      readLogPages("other", async () => [row(1, "player_input", "Oops")]),
    ).rejects.toThrow("campaign");
    await expect(fetchCampaignLog("", LOG_TYPES, undefined, env)).rejects.toThrow("UUID");
  });
});
