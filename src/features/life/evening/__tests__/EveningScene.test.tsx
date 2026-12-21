import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { atArrival } from "../../lifeArrival";
import { EveningPanel } from "../EveningScene";
import type { EveningView } from "../types";

vi.mock("../eveningTurn.server", () => ({ eveningTurnFn: vi.fn() }));

const scene: EveningView = {
  version: "private-version",
  venue: "Xanadu",
  area: "The bar",
  description: "Rubber wheels hammer the boards.",
  people: [{ name: "Olin", appearance: "behind the bar" }],
  held: ["Soda"],
  history: [
    { action: "Find a seat.", reply: "One stool is free.", minutes: 2, cost: 0 },
    { action: "Buy a soda.", reply: "The can is warm.", minutes: 3, cost: 5 },
  ],
};

function panel(view: EveningView, draft = "", busy = false) {
  return renderToStaticMarkup(
    <EveningPanel
      view={view}
      draft={draft}
      busy={busy}
      feedback={null}
      onDraft={vi.fn()}
      onSay={vi.fn()}
      onChoice={vi.fn()}
    />,
  );
}

describe("the evening in Life", () => {
  it("introduces the room once, then leads with what just happened", () => {
    const arriving = panel({ ...scene, history: [] });
    expect(arriving).toMatch(/Rubber wheels.*Olin.*behind the bar/);
    expect(arriving).not.toContain("<details");
    const html = panel(scene);
    expect(html).toMatch(
      /The can is warm.*3 min · −€5.*On hand · Soda.*<details><summary>The room.*Rubber wheels.*<\/details>.*Earlier here.*One stool is free.*What do you do\?/,
    );
    expect(html).not.toContain("private-version");
  });

  it("sets a scene in paragraphs", () => {
    const html = panel({
      ...scene,
      history: [{ action: "Hi", reply: "“Hey.”\n\nHe nods.", minutes: 0, cost: 0 }],
    });
    expect(html).toContain("<p>“Hey.”</p><p>He nods.</p>");
    expect(html).toContain("No time passed");
  });

  it("keeps only recent scenes within reach", () => {
    const history = Array.from({ length: 7 }, (_, index) => ({
      ...scene.history[0]!,
      action: `Exchange ${index}`,
    }));
    const html = panel({ ...scene, history });
    expect(html).not.toContain("Exchange 0");
    expect(html).toMatch(/Exchange 6.*Earlier here.*Exchange 1.*Exchange 5/);
  });

  it("has nothing to confirm, whatever the player is typing", () => {
    for (const draft of ["", "order a beer and chili fries"])
      expect(panel(scene, draft)).not.toMatch(
        /confirm|review|nothing committed|cancel|go ahead|send your changes/i,
      );
    expect(panel(scene, "x".repeat(801))).toContain("800 characters");
  });

  it("offers a quick answer to somebody's offer, with its price, until they type one", () => {
    const offered = {
      ...scene,
      offer: "Olin offers a look.",
      choice: { accept: "Cover the slip", cost: 100 },
    };
    const html = panel(offered);
    expect(html).toMatch(/Olin offers a look.*Cover the slip · €100.*Decline.*in your own words/);
    expect(panel(offered, " ")).toMatch(/disabled="">Cover the slip.*disabled="">Decline/);
    // The scene already said it. Don't say it twice.
    const told = panel({
      ...offered,
      history: [{ ...scene.history[0]!, reply: "He leans in.\n\nOlin offers a look." }],
    });
    expect(told.match(/Olin offers a look/g)).toHaveLength(1);
  });

  it("puts the Roll button and the odds where the offer would be", () => {
    const html = panel({
      ...scene,
      choice: { accept: "Roll Bribery", roll: true, chance: 45, cost: 20 },
    });
    expect(html).toMatch(
      /Make the roll.*Roll Bribery · 45% · €20.*Let it go.*Or do something else/,
    );
    expect(html).not.toContain("Respond to the offer");
  });

  it("shows how a roll fell, with the arithmetic one click away", () => {
    const roll = {
      skill: "Persuasion",
      against: "Olin Soto",
      total: 17,
      theirs: 12,
      success: true,
      formula: "1d10(7) + COOL(6) + Persuasion(4) = 17",
      theirFormula: "1d10(1) + COOL(6) + Persuasion(5) = 12",
    };
    const html = panel({ ...scene, history: [{ ...scene.history[1]!, rolls: [roll] }] });
    expect(html).toMatch(
      /The can is warm.*<details class="evening-roll"><summary>.*Persuasion 17 against Olin Soto 12 · it works<\/summary><p>You: 1d10\(7\)/,
    );
  });

  it("does not open an extra Life turn on a saved evening, even after a shelf visit", () => {
    const data = {
      at: "t10",
      eveningRevision: 1,
      eveningRequestId: "a0d7650b-5828-4e64-a754-8ddb60099811",
      minutes: 3,
      cost: 5,
    };
    const turn = { type: "life_action", data };
    expect(atArrival([turn, { type: "shop_seen" }])).toBe(true);
    expect(atArrival([{ ...turn, data: { ...data, eveningRequestId: "" } }])).toBe(false);
    expect(atArrival([{ ...turn, data: { ...data, eveningRevision: 0 } }])).toBe(false);
    expect(atArrival([turn, { type: "life_action" }])).toBe(false);
  });
});
