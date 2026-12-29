import { describe, expect, it } from "vitest";
import { PORTRAIT_SIZE, buildPortraitPrompt, type PortraitFacts } from "../portraitPrompt";

const facts: PortraitFacts = {
  handle: "Static",
  pronouns: "she/her",
  gender: "female",
  age: 34,
  role: "Netrunner",
  facts: [{ label: "Hairstyle", value: "Shaved" }],
  build: null,
  wardrobe: [],
  chrome: [],
  armor: [],
  weapon: null,
  humanity: null,
};

describe("portrait prompt", () => {
  it("carries the character facts and the painterly house look", () => {
    const prompt = buildPortraitPrompt(facts);
    expect(prompt).toContain("Netrunner");
    expect(prompt).toContain("Hairstyle: Shaved");
    expect(prompt).toContain("a woman");
    expect(prompt).toContain("no logos");
    expect(prompt).toContain("digital oil painting");
    expect(prompt).toContain("Neon-noir palette");
  });

  it("never invents anything beyond the facts", () => {
    const bare = buildPortraitPrompt({ ...facts, facts: [] });
    expect(bare).not.toContain("Hairstyle");
    expect(bare).not.toContain("Armor:");
    expect(bare).not.toContain("Carries a");
    expect(bare).not.toContain("Visible cybernetics");
  });

  it("shows what the player actually bought and wore", () => {
    const prompt = buildPortraitPrompt({
      ...facts,
      build: "broad and powerfully built",
      wardrobe: ["Gangsta Jacket"],
      armor: ["Light Armorjack worn on the body"],
      chrome: ["Cybereye"],
      weapon: "Heavy Pistol",
      humanity: "visibly chromed; the expression has cooled",
    });
    expect(prompt).toContain("Gangsta Jacket");
    expect(prompt).toContain("Light Armorjack worn on the body");
    expect(prompt).toContain("Cybereye");
    expect(prompt).toContain("never pointed at the camera");
    expect(prompt).toContain("broad and powerfully built");
  });

  it("composes for the square crop the file shows it in", () => {
    const prompt = buildPortraitPrompt(facts);
    expect(prompt).toContain("headroom");
    expect(prompt).toContain("upper-third line");
    expect(prompt).toContain("2:3");
    expect(PORTRAIT_SIZE.height / PORTRAIT_SIZE.width).toBe(1.5);
  });

  it("draws a nonbinary person as one, and does not guess", () => {
    const prompt = buildPortraitPrompt({ ...facts, gender: "non-binary", pronouns: "they/them" });
    expect(prompt).toContain("androgynous, non-binary presentation");
    expect(prompt).toContain("they/them");
    expect(prompt).not.toMatch(/a (wo)?man\b/);
  });
});
