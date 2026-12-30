/** The scene after a job, as it is laid out for whoever is looking at it. */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cardOf, climbOf, type CardId } from "@/engine";
import type { Climbing } from "@/features/campaign/climbing";
import { ClimbView } from "../ClimbView";

const award = (ip: number) => ({ type: "ip_awarded", data: { ip, kind: "job" } });
const dealt = (id: CardId, because: string) => ({ ...cardOf(id), because });
const base: Climbing = {
  name: "Vex",
  roleId: "fixer",
  climb: climbOf(5, [award(40)] as never),
  hand: {
    owed: [{ rank: 5, cards: [dealt("within_reach", "role"), dealt("still_looking", "far")] }],
    next: null,
    taken: [],
    waiting: 0,
  } as unknown as Climbing["hand"],
  last: { id: "a", ip: 40, before: 0, lines: [{ says: "You saw the job through", ip: 20 }] },
  ranks: [5],
  over: false,
  changed: false,
};
const seen = (more: Partial<Climbing> = {}, hand: object = {}) =>
  renderToStaticMarkup(
    <ClimbView
      climbing={{ ...base, ...more, hand: { ...base.hand, ...hand } as Climbing["hand"] }}
      onTake={() => {}}
    />,
  );
const taking = (html: string) => html.match(/aria-label="Take [^"]+"/g) ?? [];

describe("the scene after a job", () => {
  it("says what they did, what it was worth, and puts both cards down", () => {
    const html = seen();
    expect(html).toContain("You saw the job through");
    expect(html).toContain("+40");
    expect(taking(html)).toEqual([
      'aria-label="Take Within reach"',
      'aria-label="Take Still looking"',
    ]);
    for (const id of ["within_reach", "still_looking"] as CardId[])
      expect(html).toContain(cardOf(id).does);
    expect(html).toContain("Only a Fixer gets this");
    expect(html).toContain("You shoot from far off");
  });
  it("shows the next two without offering them, and what they have", () => {
    const next = { rank: 6, cards: [dealt("next", "close"), dealt("easy_throw", "blast")] };
    const html = seen({}, { owed: [], next, taken: ["within_reach"] });
    expect(taking(html)).toEqual([]);
    for (const { name } of [...next.cards, cardOf("within_reach")]) expect(html).toContain(name);
  });
  it("offers nothing to somebody whose run is over", () => {
    expect(taking(seen({ over: true }))).toEqual([]);
  });
  it("says so when there are no cards for their Role", () => {
    expect(seen({ roleId: "nobody" }, { owed: [], waiting: 2 })).toContain(
      "2 cards are being kept",
    );
  });
});
