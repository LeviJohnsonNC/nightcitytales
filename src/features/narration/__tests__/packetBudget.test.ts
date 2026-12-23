import { describe, expect, it } from "vitest";
import { NIGHT_AT_THE_OPERA, getBeat } from "@/engine";
import { PLACE_DOSSIERS, dossierForPrompt } from "@/features/atlas/placeDossiers";
import {
  buildGmContext,
  renderGmUserPrompt,
  type GmCharacterSummary,
} from "@/features/gm/gmContext";
import { renderLifeUserPrompt, type LifeContext } from "@/features/life/lifeContext";
import { PACKET_BUDGET, clipDossier, withinBudget } from "../packetBudget";

/**
 * The token accounting, such as it is.
 *
 * Nothing counted before this. The packet was whatever the renderers emitted,
 * several of its lists grew with play, and no test anywhere would have noticed
 * a section doubling. The ceiling below is that test: it builds a packet more
 * extreme than play should ever produce and asserts it still fits.
 *
 * When it fails, the fix is one of two things and never a third:
 *   - the new section is bigger than it needs to be, so trim it; or
 *   - it genuinely earns the room, so raise the number HERE, in one edit,
 *     having looked at what that costs per turn.
 * What it must not become is a number nudged up whenever it goes red.
 */

const character: GmCharacterSummary = {
  name: "Vela Ruiz",
  handle: "Ratchet",
  role: "solo",
  hp: 34,
  hpMax: 40,
  woundState: "light",
  eurobucks: 1030,
  stats: { ref: 8, body: 6 },
  // Forty skills is more than a character has; the point is that the cap holds
  // for a sheet fuller than play produces.
  keySkills: Array.from({ length: 40 }, (_, i) => ({
    skill: `Skill ${i}`,
    id: `skill_${i}`,
    base: 10,
  })),
};

const longest = Object.values(PLACE_DOSSIERS).sort((a, b) => b.text.length - a.text.length)[0]!;

/** Everything at once, each list past its cap. Play should never reach this. */
function worstCaseGmPacket(): string {
  const beat = getBeat(NIGHT_AT_THE_OPERA, "empty_office_hours");
  return renderGmUserPrompt(
    buildGmContext({
      mission: NIGHT_AT_THE_OPERA,
      beat,
      availableExits: beat.exits,
      character,
      objectives: Array.from({ length: 20 }, (_, i) => ({
        id: `o${i}`,
        text: `An objective that is still open, number ${i}`,
        status: "active" as const,
      })),
      npcsPresent: Array.from({ length: 20 }, (_, i) => ({
        name: `Person ${i}`,
        key: `person_${i}`,
        disposition: 0,
        status: "alive",
        notes: "Something about them that runs on for a while, as notes do",
        // The longest a look line gets: the one that has to say the sex is open.
        seenAs: "young, no he or she has been fixed for them, go by the name",
        known: Array.from({ length: 10 }, (_, k) => `A fact the player worked out, ${k}`),
      })),
      recentEvents: Array.from({ length: 8 }, (_, i) => `Something that happened, ${i}`),
      chronicle: Array.from({ length: 16 }, (_, i) => `Campaign memory, line ${i}.`),
      capabilities: Array.from({ length: 60 }, (_, i) => `A weapon or a piece of kit, ${i}`),
      clock: "Day 2, 19:10",
      place: {
        where: "Mister Rice Guy",
        district: "Rancho Coronado",
        area: "Heywood",
        security: "NCPD (in theory)",
        blurb: "A conveyor-belt sushi place with a virtual mascot.",
        dossier: clipDossier(longest.text),
        // The staff and regulars the place has: as many as a place can name
        // (MAX_ALSO_HERE), so the largest this block gets.
        alsoHere: [
          '"corpo-lobby-receptionist" (Corpo Lobby Receptionist): woman, in their prime; the character knows them as Marguerite Oyelaran-Bright',
          '"braindance-parlor-host" (Braindance Parlor Host): man, middle-aged; the character knows them as Bartholomew Nakamura-Reyes',
        ],
        gangs: ["6th Street"],
        combatZone: false,
        nearby: Array.from({ length: 20 }, (_, i) => `Nearby place ${i}`),
        neighbours: Array.from({ length: 20 }, (_, i) => `District ${i}, north, 20 minutes`),
        familiarity: {
          visits: 9,
          standing: "known",
          since: " over three weeks",
          known: Array.from({ length: 30 }, (_, i) => `Something standing here taught them, ${i}`),
        },
      },
    }),
    "I look around.",
  );
}

function worstCaseLifePacket(): string {
  const ctx: LifeContext = {
    clock: { day: 3, minute: 21 * 60 + 40 },
    character: {
      name: "Vela Ruiz",
      role: "Solo",
      hp: 34,
      hpMax: 40,
      woundState: "light",
      eurobucks: 1030,
      stats: { ref: 8, cool: 6 },
      skills: Array.from({ length: 40 }, (_, i) => ({
        skill: `Skill ${i}`,
        id: `skill_${i}`,
        base: 10,
      })),
    },
    situation: null,
    otherSituations: [],
    clocks: [],
    people: Array.from({ length: 20 }, (_, i) => ({
      name: `Person ${i}`,
      key: `person_${i}`,
      disposition: 0,
      status: "alive",
      notes: "Something about them that runs on for a while, as notes do",
      seenAs: "young, no he or she has been fixed for them, go by the name",
      known: Array.from({ length: 10 }, (_, k) => `A fact the player worked out, ${k}`),
    })),
    recentEvents: Array.from({ length: 6 }, (_, i) => `Something that happened, ${i}`),
    chronicle: Array.from({ length: 16 }, (_, i) => `Campaign memory, line ${i}.`),
    capabilities: Array.from({ length: 60 }, (_, i) => `A weapon or a piece of kit, ${i}`),
    // Who is standing here and who sells here, which is where the faces are
    // announced. Two of each is as many as a place has (MAX_ALSO_HERE, and the
    // one counter a place can have), so this is the largest those lines get.
    place: {
      where: "Mister Rice Guy",
      district: "Rancho Coronado",
      area: "Heywood",
      security: "NCPD (in theory)",
      gangs: [],
      combatZone: false,
      nearby: [],
      alsoHere: [
        '"corpo-lobby-receptionist" (Corpo Lobby Receptionist): woman, in their prime; the character knows them as Marguerite Oyelaran-Bright',
        '"braindance-parlor-host" (Braindance Parlor Host): man, middle-aged; the character knows them as Bartholomew Nakamura-Reyes',
      ],
      sellers: [
        "Torrell and Chiang's (deals in armor, gear), run by Torrell and Chiang (a man and a woman, both older): He measures, she decides.",
      ],
    },
    // The job they are on, as whoever suggests what to do next is told it.
    job: Array.from(
      { length: 12 },
      (_, i) =>
        `Something in the way of the crate of unlogged medical stock in the equipment room, ${i}.`,
    ),
    // A follow-up that carries the player's words: the largest shape a Life
    // turn takes, since the carry-through instruction rides on the result.
    resolved: "The character has ARRIVED. They travelled from one place to another on foot.",
    said: "Go find a bar, sit down at the counter and order a drink.",
  };
  return renderLifeUserPrompt(ctx, "I go out and find somewhere to eat.");
}

describe("the packet has a ceiling", () => {
  /**
   * Characters, not tokens. A tokenizer would be a dependency the repo does not
   * have, for a number that only has to be stable; four characters to the token
   * is close enough to reason about, so these are roughly 3,250 and 1,800
   * tokens of context on top of the system prompt.
   *
   * Set deliberately tight — the fixtures render to 12,450 and 8,234 today, so
   * there is about four percent of slack. That is the point. The fixtures are
   * deterministic, so any movement at all is a real change to what the model is
   * sent, and a change worth making is worth noticing.
   *
   * Life moved from 7,600 on purpose: a follow-up turn now carries the player's
   * own words and the instruction to finish them, about 960 characters, because
   * without it "walk to the bar and sit down at the counter" stopped at the door.
   *
   * Both moved again for the faces. Every portrait is fixed, so the narrator is
   * now told what each one shows: a "Seen as" line under each person, at most 73
   * characters. A Job turn goes 12,450 to 13,034 (eight people present, 584). A
   * Life turn goes 8,073 to 10,190: 730 for ten people, 492 for the "Also here"
   * block and its rule, which only Life had at that point, and 895 for a place, which the Life
   * fixture never had and so never measured sellers or that block. The 895 is
   * not new weight on the packet; the 1,222 beside it is, about 300 tokens.
   *
   * The Job packet then took the "Also here" block too (a place's staff, with the
   * note that the beat decides whether any are in the scene): 13,034 to 13,709, so
   * 675 characters, about 170 tokens, with its two lines at their cap.
   *
   * A walk-on the character has learned the name of says so on its line ("; the
   * character knows them as <name>"), so the narrator keeps using it. The fixtures'
   * two lines carry a name at the longest the wire accepts (40 characters is the
   * cap, these are 26 each), 56 characters each: Job 13,709 to 13,821 and Life
   * 10,190 to 10,302, inside both ceilings without moving them.
   *
   * A job Life runs is told to whoever writes "Suggest actions", six lines of it at
   * most: Life 10,302 to 10,857, only while they are on one.
   */
  const GM_CEILING = 14_300;
  const LIFE_CEILING = 11_200;

  it("holds for a Job turn with every list past its cap", () => {
    const packet = worstCaseGmPacket();
    expect(packet.length, `GM packet is ${packet.length} chars`).toBeLessThan(GM_CEILING);
  });

  it("holds for a Life turn with every list past its cap", () => {
    const packet = worstCaseLifePacket();
    expect(packet.length, `Life packet is ${packet.length} chars`).toBeLessThan(LIFE_CEILING);
  });

  it("is actually bounded, not merely small — the caps are what hold it", () => {
    // Without this, the ceilings above would pass just as happily on a renderer
    // that had quietly stopped capping anything, as long as the fixture stayed
    // small. Twenty people at ten facts each must not all arrive.
    const packet = worstCaseGmPacket();
    expect(packet).toContain("Person 0");
    expect(packet).not.toContain(`Person ${PACKET_BUDGET.npcsPresent}`);
    expect(packet).toContain("A weapon or a piece of kit, 0");
    expect(packet).not.toContain(`A weapon or a piece of kit, ${PACKET_BUDGET.capabilities}`);
  });
});

describe("clipping a dossier", () => {
  it("leaves one that already fits exactly alone", () => {
    const short = "One paragraph, and not a long one.";
    expect(clipDossier(short)).toBe(short);
  });

  it("cuts whole paragraphs off the end rather than mid-sentence", () => {
    const text = ["A".repeat(500), "B".repeat(500), "C".repeat(500)].join("\n\n");
    const clipped = clipDossier(text, 1100);
    expect(clipped).toBe(["A".repeat(500), "B".repeat(500)].join("\n\n"));
  });

  it("keeps the first paragraph however long it is", () => {
    // A place with nothing said about it is worse than one described at length:
    // the fault this canon exists to fix was a narrator inventing a greasy
    // noodle counter for an automated sushi place.
    const huge = "A".repeat(9000);
    expect(clipDossier(`${huge}\n\nmore`, 100)).toBe(huge);
  });

  it("fits every real dossier inside the budget, bar a long opening", () => {
    const overs = Object.entries(PLACE_DOSSIERS)
      .map(([key, entry]) => [key, clipDossier(entry.text).length] as const)
      .filter(([, len]) => len > PACKET_BUDGET.dossierChars);
    // Any over-budget entry must be a single paragraph that could not be cut
    // further, never a failure to cut.
    for (const [key] of overs) {
      const clipped = clipDossier(PLACE_DOSSIERS[key]!.text);
      expect(clipped.includes("\n\n"), `${key} is over budget with more than one paragraph`).toBe(
        false,
      );
    }
  });

  it("never reduces a real dossier to nothing", () => {
    for (const [key, entry] of Object.entries(PLACE_DOSSIERS)) {
      expect(clipDossier(entry.text).length, key).toBeGreaterThan(0);
    }
  });
});

describe("dossierForPrompt", () => {
  it("hands the narrator the clipped text, not the whole page", () => {
    // The atlas screen shows a reader the whole thing; the model gets what the
    // packet can afford.
    const key = Object.entries(PLACE_DOSSIERS).find(
      ([, e]) => e.text.length > PACKET_BUDGET.dossierChars,
    )?.[0];
    expect(key, "expected at least one dossier over budget").toBeDefined();
    const forPrompt = dossierForPrompt(key!, null);
    expect(forPrompt?.text.length).toBeLessThanOrEqual(PACKET_BUDGET.dossierChars);
    expect(forPrompt?.text.length).toBeLessThan(PLACE_DOSSIERS[key!]!.text.length);
  });
});

describe("withinBudget", () => {
  it("returns a short list unchanged and a long one cut to the cap", () => {
    expect(withinBudget([1, 2, 3], 5)).toEqual([1, 2, 3]);
    expect(withinBudget([1, 2, 3, 4, 5], 3)).toEqual([1, 2, 3]);
  });

  it("copies rather than aliasing, so a caller cannot mutate the source", () => {
    const source = [1, 2, 3];
    withinBudget(source, 5).push(4);
    expect(source).toEqual([1, 2, 3]);
  });
});
