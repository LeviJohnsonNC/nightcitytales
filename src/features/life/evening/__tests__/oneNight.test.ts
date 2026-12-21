import { describe, expect, it, vi } from "vitest";
import { advanceClock } from "@/engine/clock";
import type { EveningPlan, EveningStep } from "@/engine/evening";
import { tensionAt, tensionMoves, startTension } from "@/engine/eveningTension";
import { eveningVenue } from "@/engine/eveningVenue";
import { authorizedPurchase } from "../draft";
import { basicPlanSchema, candidatePlanSchema } from "../reader";
import {
  eveningSession,
  resolveEvening,
  respondToOffer,
  type EveningGM,
  type EveningSave,
  type Pending,
} from "../session";

const def = tensionAt("t10")!;
const rival = def.person.id;
type Voice = Awaited<ReturnType<EveningGM["voice"]>>;
const says = (line: string, move: string | null = null): Voice => ({
  effect: "conversation",
  item: "",
  line,
  performance: null,
  move,
});
const step = (kind: EveningStep["kind"], change: Partial<EveningStep> = {}): EveningStep => ({
  kind,
  person: "",
  area: "",
  item: "",
  quiet: false,
  ceiling: -1,
  quantity: 1,
  detail: "",
  task: "none",
  sense: "any",
  delivery: "none",
  otherwise: "",
  focus: "",
  words: "",
  manner: null,
  requires: null,
  ...change,
});

function game(enhanced = true, over: Partial<EveningSave> = {}) {
  let save: EveningSave = {
    location: "t10",
    day: 2,
    minute: 1100,
    revision: 0,
    seq: 1,
    cash: 500,
    state: null,
    requestId: null,
    seed: "one-night",
    ...over,
  };
  let pending: Pending | undefined;
  let plan: EveningPlan;
  let fought = false;
  const voice = vi.fn<EveningGM["voice"]>(async () => says("All right."));
  const gm: EveningGM = {
    enhanced,
    read: vi.fn(async () => plan),
    voice,
    describe: vi.fn(async () => ({ status: "resolved" as const, line: "The floor hums." })),
    provenance: () => ({}),
  };
  const commit = (r: Exclude<Awaited<ReturnType<typeof resolveEvening>>, { pending: Pending }>) => {
    pending = undefined;
    fought = !!r.fight;
    save = {
      ...save,
      ...advanceClock(save, r.minutes),
      cash: save.cash - r.cost,
      seq: save.seq + 1,
      revision: save.revision + 1,
      state: JSON.parse(JSON.stringify(r.state)),
    };
    return r;
  };
  return {
    voice,
    gm,
    save: () => save,
    patch: (p: Partial<EveningSave>) => (save = { ...save, ...p }),
    fought: () => fought,
    pending: () => pending,
    drop: () => (pending = undefined),
    session: () => eveningSession(save, undefined, enhanced),
    view: () => eveningSession(save, undefined, enhanced).view,
    tension: () => eveningSession(save, undefined, enhanced).memory.tension!,
    press: (accept: boolean) => commit(respondToOffer(save, accept, undefined, enhanced)),
    async act(text: string, ...steps: EveningStep[]) {
      plan = candidatePlanSchema.parse({
        mode: "act",
        question: "",
        attempt: { purpose: "", subject: "", conditions: [], method: "", remaining: "" },
        steps,
      });
      const r = await resolveEvening(
        save,
        gm,
        text === "confirm" ? { approve: pending! } : { text, ...(pending && { prior: pending }) },
      );
      if ("pending" in r) {
        pending = r.pending;
        return { held: r.pending.draft.feedback, confirm: r.pending.confirm };
      }
      commit(r);
      return { reply: r.state.history.at(-1)!.reply, minutes: r.minutes, cost: r.cost };
    },
  };
}
type Game = ReturnType<typeof game>;
const toRail = (g: Game) => g.act("I walk to the rail.", step("walk", { area: "rail" }));
async function warned() {
  const g = game();
  await toRail(g);
  g.voice.mockResolvedValueOnce(says("Look at the ice, not at me.", "warn"));
  await g.act(
    "“What are you counting?”",
    step("speak", { person: rival, words: "What are you counting?", delivery: "quoted" }),
  );
  await g.act("confirm");
  expect(g.tension().stage).toBe("warned");
  return g;
}
const bluff = step("challenge", { person: rival, detail: "I call her bluff" });

describe("the pilot stays opt-in", () => {
  it("adds nobody, no prices and no new verbs to an ordinary evening", async () => {
    const g = game(false);
    const { venue, memory, view } = g.session();
    expect(venue.people.map((p) => p.id)).not.toContain(rival);
    expect(JSON.stringify([venue, memory, view])).not.toContain(def.person.name);
    expect(memory.tension).toBeUndefined();
    expect(view.menu).toBeUndefined();
    const raw = {
      attempt: { purpose: "", subject: "", conditions: [], method: "", remaining: "" },
    };
    for (const kind of ["attack", "challenge"] as const)
      expect(() =>
        basicPlanSchema.parse({ ...raw, mode: "act", question: "", steps: [step(kind)] }),
      ).toThrow();
  });
  it("still asks before every ordinary purchase", async () => {
    const g = game(false);
    expect(await g.act("I buy a beer.", step("order", { item: "beer" }))).toMatchObject({
      confirm: "Pay 10 eb",
    });
  });
  it("keeps a pilot save readable after switching back", async () => {
    const g = await warned();
    const plain = eveningSession(g.save(), undefined, false);
    expect(plain.venue.people.map((p) => p.id)).toEqual(
      eveningVenue("t10")!.people.map((p) => p.id),
    );
    expect(plain.memory.tension?.stage).toBe("warned");
    expect(plain.view.choice).toBeUndefined();
  });
  it("shows no motive, knowledge or legal move to the browser", async () => {
    const g = await warned();
    const text = JSON.stringify(g.view());
    for (const secret of [
      def.person.motive,
      ...def.person.knowledge,
      ...Object.values(def.knows).flat(),
    ])
      expect(text).not.toContain(secret);
    expect(text).not.toMatch(/back_down|possibleMoves|stage/);
  });
});

describe("a plain purchase is its own consent", () => {
  it("buys one drink for one person at the visible price and lets them decide", async () => {
    const g = game();
    expect(g.view().menu).toEqual(expect.arrayContaining([{ name: "Cherry soda", price: 10 }]));
    const steps = [
      step("order", { item: "soda" }),
      step("walk", { person: "zuzu" }),
      step("offer", { item: "soda", person: "zuzu" }),
    ];
    const bought = await g.act("I buy Zuzu a soda.", ...steps);
    expect(bought).toMatchObject({ cost: 10 });
    expect(bought.reply).toMatch(/Zuzu Max takes the Cherry soda/);
    expect(g.save().cash).toBe(490);
    expect(g.voice).not.toHaveBeenCalled();
    expect(g.save().state).toMatchObject({ held: [] });
  });
  it("leaves a refused gift in the player's hand, paid for once", async () => {
    const g = game();
    const r = await g.act(
      "I buy Merle a beer.",
      step("order", { item: "beer" }),
      step("offer", { item: "beer", person: "merle" }),
    );
    expect(r.reply).toMatch(/passes on the Draft beer/);
    expect(g.save()).toMatchObject({ cash: 490, state: { held: ["beer"] } });
  });
  it.each([
    ["How much is a beer?", "beer", 1],
    ["If it's cheap I'll have a beer.", "beer", 1],
    ["I don't want a beer.", "beer", 1],
    ["Two beers.", "beer", 2],
    ["I'll have a drink.", "beer", 1],
    ["I buy a soda.", "beer", 1],
    ["A beer and a soda.", "beer", 1],
    ["Another beer.", "beer", 1],
  ])("reviews %s", async (text, item, quantity) => {
    const g = game();
    const r = await g.act(text, step("order", { item, quantity }));
    expect(r).toHaveProperty("confirm");
    expect(g.save().cash).toBe(500);
  });
  it("reviews a changed recipient, a correction and a price limit", async () => {
    const v = eveningVenue("t10")!;
    const plan = (...steps: EveningStep[]): EveningPlan => ({ mode: "act", question: "", steps });
    const gift = [step("order", { item: "soda" }), step("offer", { item: "soda", person: "zuzu" })];
    expect(authorizedPurchase(v, plan(...gift), "I buy Zuzu a soda.")).toBe(true);
    expect(authorizedPurchase(v, plan(...gift), "I buy Winnie a soda.")).toBe(false);
    expect(
      authorizedPurchase(v, plan(step("order", { item: "soda", ceiling: 5 })), "A soda."),
    ).toBe(false);
    const g = game();
    await g.act("Two beers.", step("order", { item: "beer", quantity: 2 }));
    expect(await g.act("Just a beer.", step("order", { item: "beer" }))).toMatchObject({
      confirm: "Pay 10 eb",
    });
  });
  it("makes a changed price a changed scene", () => {
    const g = game();
    const venue = structuredClone(eveningVenue("t10")!);
    const before = eveningSession(g.save(), venue, true).view.version;
    venue.menu[0]!.price += 5;
    expect(eveningSession(g.save(), venue, true).view.version).not.toBe(before);
  });
  it("spends nothing on a question about the price", async () => {
    const g = game();
    const r = await g.act("What's a beer cost?", step("quote", { item: "beer" }));
    expect(r).toMatchObject({ cost: 0, minutes: 0 });
  });
});

describe("a threat, and what the player does with it", () => {
  it("gives her nothing violent to choose until somebody defies a threat she made", () => {
    const t = startTension(def, { day: 2, minute: 1100 });
    const ids = (stage: "open" | "warned", challenge: boolean) =>
      tensionMoves(def, { ...t, stage }, rival, { cash: 500, challenge, exchanges: 3 }).map(
        (m) => m.id,
      );
    expect(ids("open", true)).not.toContain("draw");
    expect(ids("open", true)).not.toContain("back_down");
    expect(ids("warned", false)).not.toContain("draw");
    expect(ids("warned", true)).toEqual(
      expect.arrayContaining(["draw", "back_down", "stay_clear"]),
    );
    const broke = tensionMoves(def, { ...t, stage: "warned" }, rival, {
      cash: 99,
      challenge: true,
      exchanges: 0,
    });
    expect(broke.map((m) => m.id)).not.toContain("cover_slip");
  });
  it.each([
    ["draw", "fight", undefined],
    ["back_down", "settled", "stood_down"],
    ["stay_clear", "warned", undefined],
    [null, "warned", undefined],
  ])(
    "calls the bluff without a second question, and she may answer %s",
    async (move, stage, ending) => {
      const g = await warned();
      g.voice.mockResolvedValueOnce(says("Is that right.", move));
      const r = await g.act("I call her bluff.", bluff);
      expect(r).not.toHaveProperty("held");
      expect(g.fought()).toBe(move === "draw");
      const packet = g.voice.mock.calls.at(-1)![0];
      expect(packet.pushedBack).toContain("I call her bluff");
      expect(packet.heard).toBe("");
      const t = (g.save().state as { tension: { stage: string; ending?: string } }).tension;
      expect(t.stage).toBe(stage);
      expect(t.ending).toBe(ending);
    },
  );
  it("refuses a move that wasn't legal and saves nothing", async () => {
    const g = game();
    await toRail(g);
    const before = JSON.stringify(g.save());
    g.voice.mockResolvedValueOnce(says("Watch this.", "draw"));
    const r = await g.act("I call her bluff.", bluff);
    expect(r.held).toMatch(/Nothing was said/);
    expect(JSON.stringify(g.save())).toBe(before);
  });
  it("does not let a line of dialogue start a fight on its own", async () => {
    const g = await warned();
    g.voice.mockResolvedValueOnce(says("She pulls the pistol and fires."));
    await g.act("I call her bluff.", bluff);
    expect(g.fought()).toBe(false);
    expect(g.tension().stage).toBe("warned");
  });
  it("reads back words the player never wrote", async () => {
    const g = await warned();
    const r = await g.act("I call her bluff.", { ...bluff, words: "You haven't got the nerve." });
    expect(r.confirm).toBe("Go ahead");
    expect(g.fought()).toBe(false);
  });
  it("starts a fight only with somebody the engine can fight, and only when asked", async () => {
    const g = game();
    const olin = await g.act(
      "I punch Olin.",
      step("attack", { person: "olin", detail: "punch Olin" }),
    );
    expect(olin.held).toMatch(/Nothing has happened/);
    await toRail(g);
    g.drop();
    const vague = await g.act(
      "I get ready.",
      step("attack", { person: rival, detail: "swing at her" }),
    );
    expect(vague.held).toMatch(/Which part/);
    g.drop();
    await g.act(
      "I shove her into the rail.",
      step("attack", { person: rival, detail: "shove her" }),
    );
    expect(g.fought()).toBe(true);
    expect((g.save().state as { tension: object }).tension).toMatchObject({ drew: "player" });
  });
});

describe("terms", () => {
  async function terms(id: string) {
    const g = await warned();
    g.voice.mockResolvedValueOnce(says("Here is how this goes.", id));
    await g.act("I call her bluff.", bluff);
    return g;
  }
  it("puts the price on the button, bills it once and she leaves", async () => {
    const g = await terms("cover_slip");
    expect(g.view().choice).toMatchObject({ accept: "Cover the slip", cost: 100 });
    g.press(true);
    expect(g.save().cash).toBe(400);
    expect(g.session().venue.people.map((p) => p.id)).not.toContain(rival);
    expect(() => g.press(true)).toThrow(/no longer available/);
  });
  it("asks once more before typed words spend that much", async () => {
    const g = await terms("cover_slip");
    const r = await g.act("Fine, I'll pay.", step("accept", { person: rival }));
    expect(r.confirm).toBe("Pay 100 eb");
    expect(g.save().cash).toBe(500);
    await g.act("confirm");
    expect(g.save().cash).toBe(400);
  });
  it("lets the player refuse and leaves the threat standing", async () => {
    const g = await terms("stay_clear");
    g.press(false);
    expect(g.tension()).toMatchObject({ stage: "warned" });
    expect(g.view().choice).toBeUndefined();
  });
  it("reopens a deal the player walks back on", async () => {
    const g = await terms("stay_clear");
    g.press(true);
    expect(g.view().area).toBe("Rinkside bar");
    expect(g.tension()).toMatchObject({ stage: "settled", ending: "agreed" });
    const back = await toRail(g);
    expect(back.reply).toContain(def.reopened);
    expect(g.tension()).toMatchObject({ stage: "warned" });
  });
});

describe("the night goes on without the player", () => {
  it("runs its course for somebody who only came to watch", async () => {
    const g = game();
    await g.act("I watch the derby.", step("pastime", { detail: "watch the derby", quantity: 50 }));
    const r = await g.act("confirm");
    expect(r.reply).toContain(def.outcomes["opened"]!.line);
    expect(g.tension().outcome).toBe("opened");
    expect(g.session().venue.people.map((p) => p.id)).not.toContain(rival);
  });
  it("does not show a player who left what they weren't there for", async () => {
    const g = await warned();
    await g.act("I walk off to the bar.", step("walk", { area: "bar" }));
    g.patch({ minute: 1200, seq: 9 });
    const { memory, view } = g.session();
    expect(memory.tension).toMatchObject({ outcome: "opened" });
    expect(JSON.stringify(view)).not.toContain(def.outcomes["opened"]!.line);
    expect(JSON.stringify(g.session())).toBe(JSON.stringify(g.session()));
  });
  it("ends differently when somebody was given a reason to hold", async () => {
    const g = game();
    await g.act("I go to the booth.", step("walk", { area: "booth" }));
    const talk = (words: string) => step("speak", { person: "zuzu", words, delivery: "quoted" });
    await g.act("“Who's Pip?”", talk("Who's Pip?"));
    expect(g.voice.mock.calls.at(-1)![0].possibleMoves).toBeUndefined();
    g.voice.mockResolvedValueOnce(says("She trusts me. God help her.", "hold_line"));
    await g.act(
      "“She's looking at you after every lap.”",
      talk("She's looking at you after every lap."),
    );
    await g.act("I watch.", step("pastime", { detail: "watch", quantity: 50 }));
    const r = await g.act("confirm");
    expect(r.reply).toContain(def.outcomes["held"]!.line);
  });
  it("lets the bouncer act only on something she has been told about", async () => {
    const g = game();
    const talk = step("speak", {
      person: "merle",
      words: "Check the raincoat.",
      delivery: "quoted",
    });
    await g.act("“Check the raincoat.”", talk);
    await g.act("confirm");
    expect(g.voice.mock.calls.at(-1)![0].possibleMoves).toBeUndefined();
    await toRail(g);
    await g.act("I look at the raincoat.", step("look", { focus: "raincoat", sense: "sight" }));
    await g.act("Back to the bar.", step("walk", { area: "bar" }));
    g.voice.mockResolvedValueOnce(says("Stay here.", "step_in"));
    await g.act("“Check the raincoat.”", talk);
    await g.act("confirm");
    expect(g.tension()).toMatchObject({ stage: "settled", ending: "escorted" });
  });
});

describe("coming back from the fight", () => {
  async function afterFight(
    ending: "won" | "lost" | "left",
    down: string[] = [],
    dead: string[] = [],
  ) {
    const g = await warned();
    g.voice.mockResolvedValueOnce(says("I count everything.", "draw"));
    await g.act("I call her bluff.", bluff);
    expect(() => g.session()).toThrow(/Finish the fight/);
    g.patch({ fight: { ending, down, dead }, seq: 12 });
    return g;
  }
  it.each(["won", "lost", "left"] as const)("reads a fight the player %s, once", async (ending) => {
    const g = await afterFight(ending);
    const last = g.view().history.at(-1)!;
    expect(last).toMatchObject({ reply: def.fight[ending], cost: 0, minutes: 0 });
    expect(g.tension()).toMatchObject({ stage: "settled", outcome: "stopped" });
    await toRail(g);
    const fights = g.view().history.filter((h) => h.action === def.fight.action);
    expect(fights).toHaveLength(1);
  });
  it("gives each witness only what they were placed to know", async () => {
    const g = await afterFight("won", [rival]);
    const talk = (person: string) =>
      step("speak", { person, words: "You okay?", delivery: "quoted" });
    await g.act("“You okay?”", talk("winnie"));
    const winnie = JSON.stringify(g.voice.mock.calls.at(-1)![0].firsthand);
    expect(winnie).toContain("drew first");
    await g.act("I go to the booth.", step("walk", { area: "booth" }));
    await g.act("“You okay?”", talk("zuzu"));
    const zuzu = JSON.stringify(g.voice.mock.calls.at(-1)![0].firsthand);
    expect(zuzu).toContain("Shots at the rail");
    expect(zuzu).not.toContain("drew first");
    expect(zuzu).not.toContain("threatened");
  });
  it("does not talk about a killing as if she walked off", async () => {
    const g = await afterFight("won", [rival], [rival]);
    expect(g.view().history.at(-1)!.reply).toBe(def.fight.killed);
    expect(JSON.stringify(g.tension().seen)).toContain("was killed");
  });
  it("does not put somebody who was hurt back at the rail, in either mode", async () => {
    const g = await afterFight("won", [rival, "winnie"]);
    expect(g.session().venue.people.map((p) => p.id)).not.toContain("winnie");
    expect(eveningSession(g.save(), undefined, false).venue.people.map((p) => p.id)).not.toContain(
      "winnie",
    );
  });
  it("remembers on another day and never stages it twice", async () => {
    const g = await afterFight("left");
    await toRail(g);
    expect(g.view().description).toBe(def.outcomes["stopped"]!.rooms!["rail"]);
    g.patch({ day: 4, minute: 1080, fight: null });
    expect(g.view().description).toBe(eveningVenue("t10")!.areas[0]!.description);
    expect(g.tension()).toMatchObject({ outcome: "stopped", day: 2 });
    expect(g.session().venue.people.map((p) => p.id)).not.toContain(rival);
  });
});
