/**
 * Improvement Points over "everything since the last award".
 *
 * Two halves. The pure helpers in `ipAward.ts` — where the window opens, what
 * the judge reads, how many rolls it saw — and the contract with
 * `award_improvement_points`, whose payload is read inside a SQL string that the
 * type checker never sees. The second reads the newest definition of the
 * function and holds the keys it reads to `AwardImprovementPointsPayload`, the
 * same way `skillRaised.test.ts` holds `spend_ip_on_skill`.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  jobApproach,
  ipAwardedEventData,
  readSettlement,
  LAST_CALL_CREW,
  LAST_CALL_SITES,
  lastCallId,
  attackEventData,
  coverAttackerData,
} from "@/engine";
import type { AwardImprovementPointsPayload, CampaignEvent } from "@/lib/backend";

// The judgement is a paid server call; nothing here makes one.
vi.mock("@/features/gm/ipJudgement.server", () => ({ ipJudgementFn: vi.fn() }));

const io = vi.hoisted(() => ({
  commitIpAward: vi.fn(),
  lastCampaignEventOfType: vi.fn(),
  listCampaignEventsAfter: vi.fn(),
}));
vi.mock("@/lib/backend", () => io);
const { ipJudgementFn } = await import("@/features/gm/ipJudgement.server");
const { judgementLog, lastAwardFrom, rollsIn, judgeAndAward } = await import("../ipAward");

let seq = 0;
function event(type: string, summary: string | null, data: unknown = {}): CampaignEvent {
  seq += 1;
  return {
    id: `e${seq}`,
    campaign_id: "c",
    seq,
    type,
    summary,
    data,
    beat_id: null,
    roll: null,
    created_at: "2026-10-02T00:00:00Z",
  } as CampaignEvent;
}

describe("lastAwardFrom", () => {
  it("opens the first window at the campaign's start", () => {
    expect(lastAwardFrom(null)).toEqual({ seq: null, day: null, playstyles: null });
  });

  it("carries the award's seq, day and the playstyles declared", () => {
    const e = event(
      "ip_awarded",
      "30 I.P.",
      ipAwardedEventData({
        award: { ip: 30, source: "explorer", descriptor: "", fromStandout: false },
        judgement: {},
        playstyles: { primary: "explorer", secondary: "roleplayer" },
        kind: "life",
        day: 22,
      }),
    );
    expect(lastAwardFrom(e)).toEqual({
      seq: e.seq,
      day: 22,
      playstyles: { primary: "explorer", secondary: "roleplayer" },
    });
  });

  it("drops a declared playstyle the table does not print", () => {
    const e = event("ip_awarded", "x", {
      award: { ip: 10, source: "group" },
      playstyles: { primary: "hacker", secondary: "warrior" },
    });
    expect(lastAwardFrom(e).playstyles).toBeNull();
  });
});

describe("what the judge reads", () => {
  const window = [
    event("life_narration", "Rent day. Kiro does not pick up."),
    event("skill_check", "Persuasion vs DV 15: success"),
    event("encounter_state", null),
    event("attack", "Handgun → ganger: hit", { attacker: "River", target: "Ganger" }),
    event("life_narration", "   "),
  ];

  it("is one line per event that says something, oldest first", () => {
    expect(judgementLog(window, false, "River")).toEqual([
      "[life_narration] Rent day. Kiro does not pick up.",
      "PLAYER [skill_check] Persuasion vs DV 15: success",
      "PLAYER [attack] Handgun → ganger: hit",
    ]);
  });

  it("says so when the old end of a long stretch was cut", () => {
    expect(judgementLog(window, true, "River")[0]).toMatch(/not shown/);
  });

  it("counts personal checks and attacks", () => {
    expect(rollsIn(window, "River")).toBe(2);
    const many = Array.from({ length: 30 }, () => event("skill_check", "x"));
    expect(rollsIn(many, "River")).toBe(30);
  });
});

/** The last migration that defines this function — the one that is deployed. */
function newestDefinitionOf(fn: string): string {
  const dir = join(process.cwd(), "supabase/migrations");
  let body: string | null = null;
  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    const sql = readFileSync(join(dir, file), "utf8");
    const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${fn}`);
    if (start === -1) continue;
    const end = sql.indexOf("$$;", start);
    if (end !== -1) body = sql.slice(start, end);
  }
  if (!body) throw new Error(`No migration defines ${fn}.`);
  return body;
}

describe("award_improvement_points reads the payload the client sends", () => {
  // Every key of the type, so renaming one there is a type error here.
  const sent: Record<keyof AwardImprovementPointsPayload, true> = {
    campaign_id: true,
    kind: true,
    ip: true,
    summary: true,
    data: true,
    expected_last_award_seq: true,
  };

  it("reads exactly those keys", () => {
    const body = newestDefinitionOf("award_improvement_points");
    const read = new Set([...body.matchAll(/payload\s*->>?\s*'([a-z_]+)'/g)].map((m) => m[1]));
    expect([...read].sort()).toEqual(Object.keys(sent).sort());
  });

  it("writes the award as the ledger type the engine reads back", () => {
    expect(newestDefinitionOf("award_improvement_points")).toContain("'ip_awarded'");
  });
});

describe("who earned the credit", () => {
  const incoming = event("attack", "Roll vs DV", {
    attacker: "Lookout",
    target: "River",
    hit: false,
  });
  const own = event(
    "attack",
    "Roll vs DV",
    attackEventData({
      attacker: "River",
      target: "Enforcer",
      hit: false,
      margin: -2,
      playerAttack: true,
    }),
  );
  const cover = event("cover_damaged", "Miss", coverAttackerData("Lookout", false));
  const start = event("mission_started", null);
  it.each([
    [[incoming, incoming, incoming], 0],
    [[incoming, own, cover], 1],
    [[own, own], 2],
    [
      [event("attack", "Same name", { attacker: "River", target: "Runner", player_attack: false })],
      0,
    ],
    [
      [event("attack", "Old name", { attacker: "Renamed", target: "Guard", player_attack: true })],
      1,
    ],
    [
      [
        event("attack", "Unknown"),
        event("attack", "Ambiguous", { attacker: "River", target: "River" }),
      ],
      0,
    ],
    [[event("cover_damaged", "Cover", coverAttackerData("River", true))], 1],
  ] as const)("counts only personal attempts in %o", (rows, count) => {
    expect(rollsIn([...rows], "River")).toBe(count);
  });
  it("does not infer restraint from an unreadable receipt", () => {
    expect(jobApproach([event("attack", "Unknown")], "River")).toMatch(/could not be attributed/);
  });

  it("reconciles the attack account with the cost of a mixed encounter", () => {
    const events = [own, cover, start, incoming, incoming, incoming, cover];
    expect(jobApproach(events, "River")).toContain(
      "You made no attacks. Others made 4 attacks. All sides combined · 3 shots at people · 1 attack on cover.",
    );
    const melee = event(
      "attack",
      "Melee",
      attackEventData({
        attacker: "River",
        target: "Lookout",
        hit: false,
        margin: -1,
        playerAttack: true,
        attackStyle: "melee",
      }),
    );
    events.push(melee);
    expect(jobApproach(events, "River")).toContain(
      "You made one attack. Others made 4 attacks. All sides combined · 3 shots at people · 1 attack on cover · 1 melee attack.",
    );
    expect(readSettlement({ events, playerName: "River" })).toContainEqual(
      expect.objectContaining({ observation: "loud", because: "3 shots at people" }),
    );
    expect(jobApproach([...events, event("attack", "Unknown")], "River")).not.toContain(
      "All sides combined",
    );
  });

  it("keeps the crew and separate exits, prices all the noise, and grounds even a hostile model assessment", async () => {
    const site = LAST_CALL_SITES.find((s) => s.recipe === "warehouse")!;
    const crew = LAST_CALL_CREW.map((person) => ({
      ...person,
      safe: { via: "Loading dock", round: 3 },
    }));
    const end = event("encounter_ended", "Shift rescued", {
      origin: { missionId: lastCallId(site) },
      sceneResult: {
        version: 1,
        battlefield: site.name,
        actors: crew.map((p) => ({
          entityId: p.id,
          name: p.name,
          isPlayer: false,
          hp: 20,
          woundState: "none",
          disposition: "withdrawn",
        })),
        rescue: { crew, outcome: "escaped", leftVia: "Receiving" },
      },
    });
    const call = (kind: string) => {
      const data = JSON.parse(JSON.stringify(end.data));
      data.sceneResult.rescue.radio = { kind, pickup: "Receiving" };
      return event("encounter_ended", "Shift rescued", data);
    };
    expect(jobApproach([start, call("fooled")], "River")).toContain(
      "The enforcer bought your false call for Receiving. Ren, Kit and Val made it out via Loading dock.",
    );
    expect(jobApproach([start, call("exposed")], "River")).toContain("saw through the false call");
    expect(jobApproach([start, call("reported")], "River")).not.toContain("false call");
    expect(jobApproach([start, own, end], "River")).not.toContain("without making an attack");
    expect(jobApproach([start, event("attack", "Unknown"), end], "River")).not.toContain(
      "without making an attack",
    );
    const events = [own, start, incoming, incoming, incoming, end];
    const approach = jobApproach(events, "River");
    expect(approach).toBe(
      "Ren, Kit and Val made it out via Loading dock. You left via Receiving. You got the whole shift out without making an attack. Others made 3 attacks.",
    );
    expect(readSettlement({ events, playerName: "River" })).toContainEqual(
      expect.objectContaining({ observation: "loud", because: "3 shots at people" }),
    );
    io.lastCampaignEventOfType.mockResolvedValue(null);
    // The complete job account survives even when the prompt only sees the tail.
    io.listCampaignEventsAfter.mockResolvedValue([
      ...Array(120).fill(incoming),
      event("job_settled", "3 shots at people", { approach }),
    ]);
    io.commitIpAward.mockResolvedValue(40);
    vi.mocked(ipJudgementFn).mockResolvedValue({
      primaryIp: 20,
      secondaryIp: 20,
      groupIp: 40,
      reason: "Your shooting was frequent.",
      standout: { ip: 20, playstyle: "warrior", reason: "You fired repeatedly." },
    });
    const tally = await judgeAndAward({
      playerName: "River",
      campaignId: "c",
      day: 2,
      kind: "job",
      title: "Last Call",
      finished: true,
      outcome: "escaped",
      objectives: [],
      playstyles: { primary: "warrior", secondary: "roleplayer" },
    });
    expect(ipJudgementFn).toHaveBeenCalledWith({
      data: {
        userPrompt: expect.stringMatching(
          /PLAYER CHECKS AND ATTACKS IN SHOWN WINDOW: 0[\s\S]+whole shift out without making an attack[\s\S]+OTHER \[attack\][\s\S]+WHOLE SCENE/,
        ),
      },
    });
    expect(tally.award.ip).toBe(40);
    expect(tally.base).toEqual({ source: "group", ip: 40 });
    expect(tally.standout).toEqual({ source: "warrior", ip: 20 });
    expect(tally.judgement.reason).toBe(approach);
    expect(io.commitIpAward).toHaveBeenCalledOnce();
    expect(JSON.stringify(io.commitIpAward.mock.calls)).not.toMatch(/shooting|fired repeatedly/);
  });
});
