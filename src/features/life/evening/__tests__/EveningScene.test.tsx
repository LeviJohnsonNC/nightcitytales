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

const pending = { token: "signed-quote", reply: "One more?", confirm: "Spend €5" };

function panel(view: EveningView, draft = "", busy = false) {
  return renderToStaticMarkup(
    <EveningPanel
      view={view}
      draft={draft}
      proposal="Another soda."
      busy={busy}
      feedback={null}
      onDraft={vi.fn()}
      onSay={vi.fn()}
      onConfirm={vi.fn()}
      onChoice={vi.fn()}
      onCancel={vi.fn()}
    />,
  );
}

describe("the evening in Life", () => {
  it("keeps the last receipt in view and the earlier exchange behind a disclosure", () => {
    const html = panel(scene);
    expect(html).toMatch(/Xanadu.*Rubber wheels.*Olin.*behind the bar.*On hand · Soda/);
    expect(html).toMatch(/Earlier here.*One stool is free.*<\/details>.*Buy a soda/);
    expect(html).toMatch(/The can is warm.*3 min · −€5.*What do you do\?/);
    expect(html).not.toMatch(/Suggest actions|private-version|Another soda|Cancel|evening-confirm/);
    const history = Array.from({ length: 7 }, (_, index) => ({
      ...scene.history[0]!,
      action: `Exchange ${index}`,
    }));
    const recent = panel({ ...scene, history });
    expect(recent).not.toContain("Exchange 0");
    expect(recent).toMatch(/Exchange 1.*Exchange 5.*<\/details>.*Exchange 6/);
  });

  it("shows one private proposal, without exposing the signed token or version", () => {
    const html = panel({ ...scene, pending });
    expect(html).toMatch(
      /Review before confirming.*Another soda.*One more.*evening-confirm.*Spend €5.*Cancel/,
    );
    expect(html).not.toMatch(/signed-quote|private-version/);
    expect(panel({ ...scene, pending }, "", true)).toMatch(/evening-confirm[^>]*disabled/);
  });

  it("leaves questions and unsent changes unconfirmable", () => {
    const question = panel({ ...scene, pending: { ...pending, confirm: null } });
    expect(question).toMatch(/Nothing committed.*One more.*Cancel.*life-intent/);
    expect(question).not.toContain("evening-confirm");
    for (const edit of ["Two instead.", " "]) {
      const revised = panel({ ...scene, pending }, edit);
      expect(revised).toContain("Send your changes");
      expect(revised).not.toContain("evening-confirm");
    }
    expect(panel(scene, "x".repeat(801))).toContain("800 characters");
  });

  it("shows the cost and witnesses, hides gestures while editing or reviewing", () => {
    const sceneWithChoice = {
      ...scene,
      offer: "Olin offers a look.",
      choice: { accept: "Look only", minutes: 5, observers: ["Merle"] },
    };
    expect(panel(sceneWithChoice)).toMatch(/Olin offers a look.*5 min.*Merle.*Look only.*Decline/);
    expect(panel(sceneWithChoice, " ")).not.toContain("Look only");
    expect(panel({ ...sceneWithChoice, pending })).not.toContain("Look only");
    expect(panel(sceneWithChoice, "", true)).toMatch(/disabled="">Look only.*disabled="">Decline/);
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
