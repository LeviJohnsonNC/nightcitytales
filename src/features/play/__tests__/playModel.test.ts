import { describe, expect, it } from "vitest";
import type { CampaignEvent, CampaignNpc, CampaignVitals, FullCharacter } from "@/lib/backend";
import { GUARDED_AT, SUSPICION_COOLS_AFTER_DAYS, generateCast, skillLevelFor } from "@/engine";
import {
  actorFor,
  localExpertIn,
  characterSummary,
  findNpcByKey,
  gmSkillList,
  npcDispositionAfter,
  keySkills,
  suggestionInput,
  jobOutcome,
  npcSummaries,
  recentEventLines,
} from "../playModel";

const full = {
  character: { name: "Vincent Kang", handle: "Switchblade", role: "solo" },
  stats: { ref: 8, body: 6, dex: 5, cool: 4, int: 6, tech: 4, will: 6, luck: 5, move: 6, emp: 4 },
  skills: [
    { skill_id: "handgun", level: 6 },
    { skill_id: "athletics", level: 2 },
    { skill_id: "brawling", level: 0 },
  ],
} as unknown as FullCharacter;

const vitals = {
  hp_current: 32,
  hp_max: 40,
  wound_state: "light",
  humanity_current: 44,
  humanity_max: 60,
  eurobucks: 1030,
} as unknown as CampaignVitals;

describe("actorFor", () => {
  it("extracts stats and skill levels", () => {
    const actor = actorFor(full);
    expect(actor.stats.ref).toBe(8);
    expect(actor.skills).toContainEqual({ skillId: "handgun", level: 6 });
  });
});

describe("keySkills", () => {
  it("lists trained skills as Skill+base, highest first, dropping level-0", () => {
    const skills = keySkills(full);
    expect(skills[0]).toEqual({ skill: "Handgun", id: "handgun", base: 14 }); // REF 8 + 6
    expect(skills.some((s) => s.skill === "Brawling")).toBe(false); // level 0 dropped
  });
});

/**
 * The same character, but a local somewhere: Little China cold, The Glen a
 * little, and a home district their Role package's "Your Home" line points at.
 */
const localExpert = {
  character: { name: "Mira Vance", handle: "Sparrow", role: "fixer" },
  stats: { ref: 5, body: 5, dex: 5, cool: 6, int: 7, tech: 4, will: 5, luck: 5, move: 5, emp: 5 },
  skills: [
    { skill_id: "local_expert", level: 6, specialization: "little_china" },
    { skill_id: "local_expert", level: 2, specialization: "the_glen" },
    { skill_id: "language", level: 4, specialization: "Mandarin" },
  ],
  finance: { home_district_key: "kabuki" },
} as unknown as FullCharacter;

const liveContext = (districtKey: string | null) => ({
  vitals,
  inventory: [],
  cyberware: [],
  districtKey,
});

describe("a place-scoped Skill in the model's own list", () => {
  it("is named for the ground underfoot and worth its Level there", () => {
    const here = keySkills(localExpert, 8, liveContext("little_china"));
    expect(here).toContainEqual({
      skill: "Local Expert (Little China)",
      id: "local_expert",
      base: 13, // INT 7 + 6
    });
  });

  /**
   * The whole point. Shown "Local Expert +13" in a district the character has
   * never set foot in, the model calls for the check on the strength of it and
   * the engine then rolls INT alone — so the list has to say 7, here.
   */
  it("is worth nothing in a neighbourhood they are not a local in", () => {
    const away = keySkills(localExpert, 8, liveContext("pacifica_playground"));
    expect(away).toContainEqual({
      skill: "Local Expert (Pacifica Playground)",
      id: "local_expert",
      base: 7, // INT 7 + nothing
    });
  });

  it("appears once, however many neighbourhoods they know", () => {
    const listed = keySkills(localExpert, 8, liveContext("little_china")).filter(
      (s) => s.id === "local_expert",
    );
    expect(listed).toHaveLength(1);
  });

  it("matches what the engine will actually roll", () => {
    for (const districtKey of ["little_china", "the_glen", "pacifica_playground"]) {
      const context = liveContext(districtKey);
      const listed = keySkills(localExpert, 8, context).find((s) => s.id === "local_expert");
      const actor = actorFor(localExpert, context);
      const int = actor.stats.int ?? 0;
      expect(listed?.base).toBe(int + skillLevelFor(actor, "local_expert", districtKey));
    }
  });

  it("names the standing district even for a character who is a local nowhere", () => {
    const list = gmSkillList(full, 40, liveContext("kabuki"));
    // Local Expert is a Basic Skill: everyone has it at 0, somewhere.
    expect(list).toContainEqual({
      skill: "Local Expert (Kabuki)",
      id: "local_expert",
      base: 6, // INT 6, no Level
    });
  });

  it('resolves a Role package\'s "Your Home" through the home district', () => {
    const starting = {
      ...localExpert,
      skills: [{ skill_id: "local_expert", level: 4, specialization: "Your Home" }],
    } as unknown as FullCharacter;
    expect(keySkills(starting, 8, liveContext("kabuki"))).toContainEqual({
      skill: "Local Expert (Kabuki)",
      id: "local_expert",
      base: 11, // INT 7 + 4, at home
    });
    expect(keySkills(starting, 8, liveContext("downtown"))).toContainEqual({
      skill: "Local Expert (Downtown)",
      id: "local_expert",
      base: 7,
    });
  });
});

describe("localExpertIn", () => {
  it("is the Level for that district, and zero everywhere else", () => {
    expect(localExpertIn(localExpert, "little_china")).toBe(6);
    expect(localExpertIn(localExpert, "the_glen")).toBe(2);
    expect(localExpertIn(localExpert, "pacifica_playground")).toBe(0);
    expect(localExpertIn(localExpert, null)).toBe(0);
  });

  it("resolves a Role package's placeholder through the saved home district", () => {
    const starting = {
      ...localExpert,
      skills: [{ skill_id: "local_expert", level: 4, specialization: "Your Home" }],
      finance: { home_district_key: "kabuki" },
    } as unknown as FullCharacter;
    expect(localExpertIn(starting, "kabuki")).toBe(4);
    expect(localExpertIn(starting, "downtown")).toBe(0);
  });

  it("is zero for a character with no Local Expert at all", () => {
    expect(localExpertIn(full, "little_china")).toBe(0);
  });
});

describe("a specialized Skill that is not place-scoped", () => {
  it("is named with its specialization and untouched by the district", () => {
    for (const districtKey of ["little_china", "pacifica_playground"]) {
      expect(keySkills(localExpert, 8, liveContext(districtKey))).toContainEqual({
        skill: "Language (Mandarin)",
        id: "language",
        base: 11, // INT 7 + 4, wherever they are standing
      });
    }
  });
});

describe("characterSummary", () => {
  it("merges sheet and live vitals", () => {
    const s = characterSummary(full, vitals);
    expect(s).toMatchObject({
      name: "Vincent Kang",
      handle: "Switchblade",
      role: "solo",
      hp: 32,
      hpMax: 40,
      woundState: "light",
      humanity: 44,
      eurobucks: 1030,
    });
  });
});

describe("npcSummaries & recentEventLines", () => {
  it("maps NPCs and recent events to compact forms", () => {
    const npcs = npcSummaries(
      [
        {
          name: "The Master",
          disposition: 1,
          status: "alive",
          location: "Symphony Hall",
        } as CampaignNpc,
      ],
      1,
    );
    expect(npcs[0]).toMatchObject({
      name: "The Master",
      disposition: 1,
      notes: "at Symphony Hall",
    });

    const lines = recentEventLines([
      { summary: "Campaign started in Night City.", type: "campaign_started" } as CampaignEvent,
      { summary: null, type: "beat_advanced" } as CampaignEvent,
    ]);
    expect(lines).toEqual(["Campaign started in Night City.", "beat_advanced"]);
  });

  it("leaves the prompt rows out of the window it hands the GM", () => {
    // A prompt is the row a dice card is rendered from, not a thing that
    // happened in the fiction — and clicking three people on the board writes
    // three of them. The window is eight lines wide, so left in they push the
    // narration out of it and the GM starts the next turn having forgotten the
    // scene. What actually happened arrives as the roll that resolves them.
    const row = (type: string, summary: string) => ({ type, summary }) as CampaignEvent;
    const lines = recentEventLines([
      row("gm_narration", "The alley goes quiet."),
      row("attack_prompt", "Attack Scav at 12m"),
      row("attack_prompt", "Attack Booster at 9m"),
      row("check_prompt", "Roll Perception"),
      row("death_save_prompt", "Vela must roll a Death Save"),
      row("attack", "Vela attacks Scav: HIT."),
    ]);
    expect(lines).toEqual(["The alley goes quiet.", "Vela attacks Scav: HIT."]);
  });
});

describe("jobOutcome", () => {
  it("is null while the job is still being played", () => {
    expect(jobOutcome("active", "active")).toBeNull();
    expect(jobOutcome("active", null)).toBeNull();
  });

  it("reports a completed job from the mission, not the campaign", () => {
    // The campaign stays active across jobs — it is the character's run, so the
    // job's own status is the only thing that says the job is done.
    expect(jobOutcome("active", "completed")).toBe("completed");
  });

  it("reports death from the campaign, which death does close", () => {
    expect(jobOutcome("lost", "active")).toBe("died");
  });

  it("treats death as final even on a job that reached its Resolution", () => {
    expect(jobOutcome("lost", "completed")).toBe("died");
  });

  it("does not treat a failed or abandoned job as finished", () => {
    expect(jobOutcome("active", "failed")).toBeNull();
    expect(jobOutcome("active", "abandoned")).toBeNull();
  });

  it("only recognises statuses the campaigns table actually permits", () => {
    // 'completed' and 'dead' were written here once; both violate the CHECK on
    // campaigns.status, so neither may ever mean anything again.
    expect(jobOutcome("completed", "active")).toBeNull();
    expect(jobOutcome("dead", "active")).toBeNull();
  });
});

describe("gmSkillList", () => {
  it("lists trained skills and the Basic Skills they are untrained in", () => {
    const list = gmSkillList(full);
    expect(list[0]).toEqual({ skill: "Handgun", id: "handgun", base: 14 });
    // Persuasion was never bought, but everyone rolls it at Level 0 (COOL 4).
    expect(list).toContainEqual({ skill: "Persuasion", id: "persuasion", base: 4 });
  });

  it("never lists a skill twice", () => {
    const ids = gmSkillList(full).map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("suggestionInput", () => {
  it("sends an untagged suggestion as its plain label", () => {
    expect(suggestionInput({ label: "Case the side entrance", skill: null })).toBe(
      "Case the side entrance",
    );
  });

  it("carries a tagged suggestion's skill back as an engine note", () => {
    const sent = suggestionInput({ label: "Talk the guard down", skill: "persuasion" });
    expect(sent).toContain("Talk the guard down");
    expect(sent).toContain("persuasion");
    expect(sent).toContain("skill_check");
  });
});

describe("findNpcByKey", () => {
  const npcs = [
    { npc_id: "trace-santiago", name: "Trace Santiago" },
    { npc_id: null, name: "The Doorman" },
  ] as unknown as CampaignNpc[];

  it("finds an NPC by the key the GM was shown", () => {
    expect(findNpcByKey(npcs, "trace-santiago")?.name).toBe("Trace Santiago");
  });

  it("falls back to the name when the GM retyped the key", () => {
    // A new key for a face the campaign already knows must not read as a
    // stranger with fresh numbers.
    expect(findNpcByKey(npcs, "trace_santiago", "Trace Santiago")?.npc_id).toBe("trace-santiago");
  });

  it("matches a name case- and space-insensitively", () => {
    expect(findNpcByKey(npcs, "doorman", "  the doorman ")?.name).toBe("The Doorman");
  });

  it("returns null for someone the campaign has never met", () => {
    expect(findNpcByKey(npcs, "unknown-fixer", "Unknown Fixer")).toBeNull();
  });
});

describe("npcSummaries", () => {
  it("carries the stable key so the GM can name it back", () => {
    const summaries = npcSummaries(
      [
        { npc_id: "trace-santiago", name: "Trace Santiago", disposition: 1, status: "alive" },
      ] as unknown as CampaignNpc[],
      1,
    );
    expect(summaries[0]).toMatchObject({ name: "Trace Santiago", key: "trace-santiago" });
  });
});

describe("npcDispositionAfter", () => {
  it("moves an NPC the campaign already knows", () => {
    expect(npcDispositionAfter({ disposition: 1 }, -2)).toEqual({ disposition: -1, isNew: false });
  });

  it("starts a stranger from neutral", () => {
    expect(npcDispositionAfter(null, 2)).toEqual({ disposition: 2, isNew: true });
  });

  it("bottoms out at hostile rather than running away", () => {
    // A run of bad turns cannot drive someone to -12.
    expect(npcDispositionAfter({ disposition: -3 }, -5).disposition).toBe(-3);
  });

  it("tops out at devoted", () => {
    expect(npcDispositionAfter({ disposition: 3 }, 4).disposition).toBe(3);
  });
});

describe("oracle rolls stay out of the rolling summary", () => {
  const event = (type: string, summary: string): CampaignEvent =>
    ({ type, summary }) as unknown as CampaignEvent;

  it("keeps a secret roll out of what the GM is told happened recently", () => {
    const lines = recentEventLines([
      event("gm_narration", "The corridor is empty."),
      event("oracle_secret", "Complication: 1d6(1) → The employer lied about something material."),
      event("gm_narration", "A door closes somewhere below."),
    ]);
    expect(lines).toEqual(["The corridor is empty.", "A door closes somewhere below."]);
  });

  it("keeps an open roll out too — it is dice trace, not fiction", () => {
    const lines = recentEventLines([
      event("oracle_roll", "The street tonight: 1d6(2) = 2 → Nothing happens."),
      event("life_narration", "Rain on the window."),
    ]);
    expect(lines).toEqual(["Rain on the window."]);
  });
});

/**
 * A job used to reduce everyone in the room to a name, a number and a status,
 * so a fixer the character had spent a week reading arrived on a job as a
 * stranger. It carries the same public half Life does now — and no more.
 */
describe("what a job is told about the people in the room", () => {
  const member = generateCast({ seed: 0x9a1 })[0]!;

  const rowFor = (over: Record<string, unknown> = {}): CampaignNpc =>
    ({
      npc_id: member.key,
      name: member.name,
      disposition: member.disposition,
      status: "alive",
      data: {
        role: member.role,
        standing: member.standing,
        tie: member.tie,
        dossier: member.dossier,
        known: [],
        ...over,
      },
    }) as unknown as CampaignNpc;

  it("carries who they are and nothing they have not earned", () => {
    const summary = npcSummaries([rowFor()], 1)[0]!;
    expect(summary.standing).toBe(member.standing);
    const rendered = JSON.stringify(summary);
    expect(rendered).not.toContain(member.dossier.wants);
    expect(rendered).not.toContain(member.dossier.fear);
    expect(rendered).not.toContain(member.dossier.secret);
    expect(rendered).not.toContain(member.dossier.breakingPoint);
  });

  it("carries exactly what has been learned, once it is learned", () => {
    const summary = npcSummaries([rowFor({ known: ["wants"] })], 1)[0]!;
    expect(summary.known).toHaveLength(1);
    expect(JSON.stringify(summary)).toContain(member.dossier.wants);
    expect(JSON.stringify(summary)).not.toContain(member.dossier.fear);
  });

  it("says they are guarded, and never how guarded", () => {
    const summary = npcSummaries(
      [rowFor({ suspicion: { points: GUARDED_AT + 3, onDay: 4 } })],
      4,
    )[0]!;
    expect(summary.guarded).toBe(true);
    expect(JSON.stringify(summary)).not.toContain(String(GUARDED_AT + 3));
  });

  it("lets suspicion cool between the ask and the job", () => {
    const row = rowFor({ suspicion: { points: GUARDED_AT, onDay: 0 } });
    expect(npcSummaries([row], 0)[0]!.guarded).toBe(true);
    expect(
      npcSummaries([row], SUSPICION_COOLS_AFTER_DAYS * GUARDED_AT)[0]!.guarded,
    ).toBeUndefined();
  });
});
