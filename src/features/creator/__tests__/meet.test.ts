/** Who is in the room at the start, and that they are who the city turns out to have in it. */
import { describe, expect, it } from "vitest";
import content from "@/data/cast/cast-content.json";
import { fixerCandidates, FIXERS_AT_THE_MEET, generateCast, readCastPlan } from "@/engine";
import { findNpc } from "@/features/cast/npcDirectory";
import { fixerShortName, fixerVoice, INTERVIEW_FIXERS } from "@/features/chargen/interview";
import { fixerPictures } from "../pictures";
import { ROLE_IDS } from "../roleCards";

const POOL = (content as unknown as Record<string, { names: string[] }>)["fixer"]!.names;

describe("the fixers", () => {
  it("have a voice, a face, a bio and a place of their own", () => {
    expect([...INTERVIEW_FIXERS].sort()).toEqual([...POOL].sort());
    for (const name of POOL) {
      expect(findNpc(name)?.bio, name).toBeTruthy();
      const { sitting, venue } = fixerPictures(name);
      expect(sitting, name).toBeTruthy();
      expect(venue, name).toBeTruthy();
    }
    const venues = INTERVIEW_FIXERS.map((name) => fixerVoice(name)!.venue);
    expect(new Set(venues).size).toBe(venues.length);
  });

  it("have something to say about every Role, with no number and no em dash in it", () => {
    for (const name of INTERVIEW_FIXERS) {
      const { where, roles } = fixerVoice(name)!;
      expect(Object.keys(roles).sort()).toEqual([...ROLE_IDS].sort());
      for (const line of [where, ...Object.values(roles)]) {
        expect(line.trim(), name).not.toBe("");
        expect(line, line).not.toMatch(/\d|—/);
      }
    }
  });

  it("are called what people call them", () => {
    expect(fixerShortName('Marcus "Tally" Oyelaran')).toBe("Tally");
    expect(fixerShortName("Kit Mwangi")).toBe("Kit");
  });
});

describe("the room", () => {
  it("is the same for the same draft, every fixer real and none twice", () => {
    for (let seed = 1; seed < 200; seed += 7) {
      const room = fixerCandidates(seed);
      expect(room).toEqual(fixerCandidates(seed));
      expect(room).toHaveLength(FIXERS_AT_THE_MEET);
      expect(new Set(room).size).toBe(room.length);
      for (const name of room) expect(POOL).toContain(name);
    }
    const rooms = new Set(Array.from({ length: 40 }, (_, i) => fixerCandidates(i * 977).join()));
    expect(rooms.size).toBeGreaterThan(5);
  });

  it("makes whoever was picked the campaign's fixer, and moves nobody else", () => {
    for (let seed = 3; seed < 400; seed += 37) {
      const drawn = generateCast({ seed });
      for (const pick of fixerCandidates(seed)) {
        const cast = generateCast({ seed, picks: { fixer: pick } });
        expect(cast.find((m) => m.role === "fixer")!.name).toBe(pick);
        expect(cast.map((m) => m.dossier)).toEqual(drawn.map((m) => m.dossier));
        expect(cast.filter((m) => m.role !== "fixer")).toEqual(
          drawn.filter((m) => m.role !== "fixer"),
        );
      }
    }
  });

  it("reads a stored plan back, and drops a pick that is nobody", () => {
    const plan = { seed: 42, picks: { fixer: "Kit Mwangi" } };
    expect(readCastPlan(plan)).toEqual(plan);
    expect(readCastPlan({ seed: 42, picks: { fixer: "Somebody Invented" } })).toEqual({
      seed: 42,
      picks: {},
    });
    expect(readCastPlan({ picks: {} })).toBeNull();
    expect(readCastPlan(null)).toBeNull();
  });
});
