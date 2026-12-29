import { beforeEach, describe, expect, it } from "vitest";
import {
  AGE_FIRST,
  fixerCandidates,
  matchingPreset,
  PRESET_ROLES,
  presetsFor,
  roleOpening,
  seededRng,
} from "@/engine";
import standoff from "@/data/rules/standoff.json";
import skirmish from "@/data/rules/skirmish.json";
import { fixerVoice, INTERVIEW_FIXERS } from "@/features/chargen/interview";
import { useChargenStore } from "@/features/chargen/store";
import {
  faceNow,
  lookBasis,
  lookLike,
  outfitNow,
  readYou,
  sitWith,
  walkIn,
  workAs,
} from "../answers";
import { decide } from "../dice";
import { saidTo } from "../lines";
import { roleCard, ROLE_IDS } from "../roleCards";
import { ANSWERED, answered, askOf, furthest, PAGES, SCENES } from "../scenes";
import { jobsNow } from "../street";
import { toldSoFar } from "../told";

const store = () => useChargenStore.getState();
const showing = {
  role: "solo",
  photographed: false,
  developing: false,
  morning: false,
  filed: false,
  account: false,
  pin: null,
  came: false,
  back: false,
  card: 0,
  turned: false,
  looking: false,
};
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

beforeEach(() => {
  store().reset();
  store().patch({ method: "complete_package", castPlan: { seed: 41, picks: {} } });
});

/** Answer everything before a scene the way a player would. */
function sitDown(roleId = "medtech") {
  const [fixer] = fixerCandidates(41);
  store().patch(sitWith(store(), fixer!));
  store().patch({ handle: "Ember", ...walkIn(store(), { sex: "female" }) });
  store().selectRole(roleId);
  store().patch(workAs(store(), presetsFor(roleId)[0]!.id));
}

/** The rest of it, off the dice. */
function answerAll() {
  const rng = seededRng(5);
  for (const page of ANSWERED.slice(ANSWERED.indexOf("way")))
    store().patch(decide(page, store(), rng).patch);
}

describe("the road", () => {
  it("has fifteen scenes, and it is all read back before the last four", () => {
    expect(SCENES).toHaveLength(15);
    expect(PAGES).toHaveLength(16);
    expect(PAGES.slice(PAGES.indexOf("night"))).toEqual([
      ...["night", "end", "chrome", "carry", "home", "file"],
    ]);
  });

  it("opens one scene at a time, and says what is missing until it has it", () => {
    expect(furthest(store(), false)).toBe("meet");
    expect(askOf("meet", store(), showing)).toEqual({
      ready: false,
      label: "Pick who to sit down with",
    });
    store().patch(sitWith(store(), fixerCandidates(41)[0]!));
    expect(askOf("meet", store(), showing).label).toMatch(/^Sit down with \S+$/);
    expect(furthest(store(), false)).toBe("who");
    expect(askOf("who", store(), showing).label).toBe("Say what they call you");
    store().patch({ handle: "   " });
    expect(askOf("who", store(), showing).ready).toBe(false);
    store().patch({ handle: "Ember" });
    expect(askOf("who", store(), showing).label).toBe("Pick a gender");
    store().patch(walkIn(store(), { sex: "nonbinary" }));
    expect(store().pronouns).toBe("they/them");
    expect(furthest(store(), false)).toBe("role");
    store().selectRole("media");
    expect(furthest(store(), false)).toBe("way");
    store().patch(workAs(store(), "stringer"));
    expect(furthest(store(), false)).toBe("look");
    expect(furthest(store(), true)).toBe("from");
  });

  it("keeps every button short enough for a phone", () => {
    for (const role of ROLE_IDS)
      expect(askOf("role", store(), { ...showing, role }).label.length).toBeLessThanOrEqual(16);
    for (const fixer of INTERVIEW_FIXERS) {
      store().patch(sitWith(store(), fixer));
      expect(askOf("meet", store(), showing).label.length).toBeLessThanOrEqual(26);
    }
  });
});

describe("what an answer writes", () => {
  it("spends the Skills of every way there is", () => {
    for (const roleId of PRESET_ROLES)
      for (const way of presetsFor(roleId)) {
        store().selectRole(roleId);
        store().patch(workAs(store(), way.id));
        const { skills, lifepath } = store();
        expect(matchingPreset({ method: "complete_package", roleId, entries: skills })?.id).toBe(
          way.id,
        );
        expect(readYou(lifepath.general).way).toBe(way.id);
      }
  });

  it("dresses the Role until the player picks, and files the look in the book's tables", () => {
    sitDown("nomad");
    expect(outfitNow(store())).toBe("nomad_leathers");
    store().patch(lookLike(store(), { outfit: "asia_pop", face: { hair: "mohawk" } }));
    store().patch(lookLike(store(), { manner: "watchful" }));
    const entries = store().lifepath.general["entries"] as Record<string, { value: string }>;
    expect(entries["clothing_style"]!.value).toMatch(/^Asia Pop/);
    expect(entries["hairstyle"]!.value).toBe("Mohawk");
    expect(entries["personality"]!.value).toBe("Sneaky and deceptive");
    expect(outfitNow(store())).toBe("asia_pop");
  });

  it("keeps a face that has been worked on when who walked in changes", () => {
    sitDown();
    store().patch(lookLike(store(), { face: { hair: "mohawk", scar: "cheek" } }));
    store().patch(walkIn(store(), { sex: "male" }));
    expect(faceNow(store())).toMatchObject({ hair: "mohawk", scar: "cheek", frame: "straight" });
    store().patch(walkIn(store(), { age: 71 }));
    expect(faceNow(store())).toMatchObject({ hair: "mohawk", age: "weathered", frame: "straight" });
  });

  it("knows a picture of somebody else when the look has moved on", () => {
    sitDown();
    const before = lookBasis(store());
    store().patch(lookLike(store()));
    expect(lookBasis(store())).toBe(before);
    store().patch(lookLike(store(), { face: { hair: "bald" } }));
    expect(lookBasis(store())).not.toBe(before);
  });
});

describe("the dice", () => {
  it("can answer every scene for every Role and every way", () => {
    const rng = seededRng(3);
    const ways = new Set<string>();
    for (let round = 0; round < 20; round += 1)
      for (const roleId of ROLE_IDS) {
        store().reset();
        store().patch({ method: "complete_package", castPlan: { seed: round, picks: {} } });
        for (const page of ANSWERED) {
          const { dice, patch, role } = decide(page, store(), rng);
          // Clothes that took all the money leave the doc nothing to throw for.
          const broke = page === "chrome" && jobsNow(store()).every((job) => job.locked);
          expect(dice.length > 0, page).toBe(!broke);
          for (const d of dice) expect([6, 8, 10]).toContain(d.sides);
          store().patch(patch);
          if (page === "role") {
            expect(ROLE_IDS).toContain(role);
            store().selectRole(roleId);
          } else expect(answered(page, store(), true)).toBe(true);
        }
        ways.add(`${roleId}:${readYou(store().lifepath.general).way}`);
        expect(toldSoFar(store(), true)).toHaveLength(ANSWERED.length);
      }
    expect(ways.size).toBe(30);
  });
});

describe("the Role cards", () => {
  it("names moves the engine runs, and shows no numbers and no excuses", () => {
    for (const id of PRESET_ROLES) {
      const card = roleCard(id)!;
      const [fight, before] = card.things;
      expect(fight!.name).toBe(skirmish.roleMoves[card.id].name);
      expect(before!.name).toBe(
        (standoff.roles as unknown as Record<string, { name: string }>)[id]!.name,
      );
      const text = [card.line, ...card.things.flatMap((t) => [t.name, t.does])].join(" ");
      expect(text).not.toMatch(/\d|—|another role/i);
      expect(words(text)).toBeLessThanOrEqual(48);
      expect(roleOpening(id, 4)).toBeTruthy();
    }
  });
});

describe("what the fixer says", () => {
  it("has a line for every scene, in as few words as a phone can hold", () => {
    for (const fixer of INTERVIEW_FIXERS) {
      const { sitdown } = fixerVoice(fixer)!;
      expect(words(sitdown.hook)).toBeLessThanOrEqual(8);
      for (const line of Object.values(sitdown)) {
        expect(words(line)).toBeLessThanOrEqual(24);
        expect(line).not.toMatch(/\d|—/);
      }
      sitDown("exec");
      store().patch(sitWith(store(), fixer));
      answerAll();
      for (const page of PAGES) {
        const { text } = saidTo(page, store(), showing);
        expect(text).not.toMatch(/[{}]/);
        expect(text.length).toBeGreaterThan(0);
      }
    }
  });

  it("does not call a name being typed a new line", () => {
    sitDown();
    const first = saidTo("who", store(), showing);
    store().patch({ handle: "Embers" });
    const next = saidTo("who", store(), showing);
    expect(next.text).not.toBe(first.text);
    expect(next.key).toBe(first.key);
  });
});

it("starts everybody at an age somebody could be", () => {
  expect(AGE_FIRST).toBeGreaterThan(17);
});
