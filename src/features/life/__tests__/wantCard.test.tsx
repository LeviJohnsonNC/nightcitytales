/** What they want, as the player sees it: the strip under their face and the card. */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FACTIONS, WANTS, wantNow, type WantFacts } from "@/engine";
import { WantCard, WantStrip } from "../WantCard";

const facts: WantFacts = {
  reputation: 3,
  cash: 12_400,
  home: { first: "cargo_container", granted: false, since: [] },
  enemy: {
    name: "Mirela Ionescu",
    ended: false,
    keeps: ["Afterlife"],
    next: { place: "Afterlife", placeKey: "g6", when: "tomorrow evening" },
  },
  door: null,
  truths: { found: 2, districts: [{ name: "Little Europe", found: 2, all: 5 }] },
  people: {
    closest: { name: "Gio Katz", disposition: 2 },
    allHome: false,
    open: 2,
    kept: 1,
  },
};
const now = (id: string, rungs: number[] = [], over: Partial<WantFacts> = {}) =>
  wantNow(
    WANTS.find((w) => w.id === id)!,
    { ...facts, ...over },
    rungs.map((rung) => ({ want: id, rung, day: rung + 2 })),
  )!;
const card = (want: ReturnType<typeof now>, insideWith: "arasaka" | null = null) =>
  renderToStaticMarkup(
    <WantCard want={want} insideWith={insideWith} onPick={() => {}} busy={false} />,
  );

describe("the card", () => {
  it("says what it is, what is done and the one thing next, for every want", () => {
    for (const { id, name, rungs } of WANTS) {
      const want = now(id);
      const html = card(want);
      expect(html).toContain(name);
      for (const rung of rungs) expect(html).toContain(rung.replace(/'/g, "&#x27;"));
      expect(html).not.toMatch(/undefined|null|NaN|[{}]/);
      const strip = renderToStaticMarkup(<WantStrip want={want} onOpen={() => {}} />);
      expect(strip).toContain(`${want.at} of 3 done.`);
    }
  });
  it("counts what can be counted", () => {
    expect(card(now("name"))).toContain("Reputation 3 of 5");
    expect(card(now("door", [0]))).toContain("12,400 of 15,000eb");
    expect(card(now("truth"))).toContain("2 of 5 found");
    expect(card(now("nobody", [0, 1]))).toContain("1 of 3");
  });
  it("points at the place on the map when there is one", () => {
    expect(card(now("blood"))).not.toContain("On the map");
    expect(card(now("blood", [0]))).toContain("On the map");
  });
  it("asks whose door it is until somebody says", () => {
    const html = card(now("inside"));
    for (const { name } of FACTIONS) expect(html).toContain(name);
    const picked = card(now("inside", [], { door: { id: "arasaka", standing: 1 } }), "arasaka");
    expect(picked).toContain("At Arasaka.");
    expect(picked).toContain("Standing 1 of 2");
    expect(picked).not.toContain("Militech");
  });
  it("has nothing left to say once it is all theirs", () => {
    const html = card(now("name", [0, 1, 2]));
    expect(html).toContain("All three.");
    expect(html).not.toContain("data-next");
  });
});
