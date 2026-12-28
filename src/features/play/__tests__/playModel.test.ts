import { describe, expect, it } from "vitest";
import type { CampaignNpc, CampaignVitals, FullCharacter } from "@/lib/backend";
import { skillLevelFor } from "@/engine";
import {
  actorFor,
  localExpertIn,
  characterSummary,
  findNpcByKey,
  gmSkillList,
  keySkills,
  suggestionInput,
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
    expect(suggestionInput({ label: "Case the side entrance" })).toBe("Case the side entrance");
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
