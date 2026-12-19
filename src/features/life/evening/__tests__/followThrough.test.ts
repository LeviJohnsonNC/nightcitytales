import { describe, expect, it, vi } from "vitest";
import { advanceClock } from "@/engine/clock";
import { eveningVenue } from "@/engine/eveningVenue";
import type { EveningPlan, EveningStep } from "@/engine/evening";
import {
  eveningSession,
  resolveEvening,
  respondToOffer,
  type EveningGM,
  type EveningSave,
  type Pending,
} from "../session";
import { planSchema, answerSchema, voiceDecision } from "../reader";

function game(location = "g6") {
  const venue = structuredClone(eveningVenue(location)!);
  let save: EveningSave = {
    location,
    day: 2,
    minute: 1100,
    cash: 500,
    seq: 1,
    revision: 0,
    seed: "study",
    state: null,
    requestId: null,
  };
  let pending: Pending | undefined;
  const voice = vi.fn<EveningGM["voice"]>(async () => "That was a good one.");
  let plan: EveningPlan;
  const read = vi.fn<EveningGM["read"]>(async () => plan);
  const gm = { read, voice, provenance: () => null };
  const view = () => eveningSession(save, venue).view;
  const act = async (text: string, steps: EveningStep[] = [], opts: Partial<EveningPlan> = {}) => {
    plan = planSchema.parse({
      mode: "act",
      question: "",
      attempt: { subject: "", method: "", purpose: text, conditions: [], remaining: "" },
      steps,
      ...opts,
    });
    const result = await resolveEvening(
      save,
      gm,
      text === "confirm" ? { approve: pending! } : { text, ...(pending ? { prior: pending } : {}) },
      venue,
    );
    if ("pending" in result) {
      pending = result.pending;
      return pending.draft.feedback;
    }
    pending = undefined;
    save = {
      ...save,
      ...advanceClock(save, result.minutes),
      cash: save.cash - result.cost,
      seq: save.seq + 1,
      revision: save.revision + 1,
      state: JSON.parse(JSON.stringify(result.state)),
    };
    expect(result.summary).not.toMatch(/Grease|secret|brother|folded into/);
    return view().history.at(-1)!.reply;
  };
  return {
    act,
    view,
    voice,
    read,
    venue,
    save: () => save,
    pending: () => pending,
    clear: () => {
      pending = undefined;
    },
  };
}
const step = (kind: EveningStep["kind"], extra: Partial<EveningStep> = {}): EveningStep => ({
  kind,
  area: "",
  item: "",
  person: "",
  quantity: 1,
  ceiling: -1,
  quiet: false,
  words: "",
  detail: "",
  focus: "",
  task: "none",
  delivery: "none",
  sense: "any",
  otherwise: "",
  ...extra,
});
const line = (person: string, words: string) =>
  step("speak", { person, words, delivery: "quoted" });
const askPaper = step("request", {
  person: "gio",
  words: "A napkin?",
  delivery: "quoted",
  task: "pass",
  item: "napkin",
});
const yes = step("accept", { person: "gio", words: "Yes.", delivery: "quoted" });

describe("grounded attempts and consent", () => {
  it("keeps background out of speech, sends explicit words and meters a continuing conversation", async () => {
    const g = game("t9");
    await g.act("My brother is in trouble. “Inez, what's good?”", [
      line("inez", "My brother is in trouble. What's good?"),
    ]);
    expect(g.voice.mock.calls[0]![0].heard).toBe("Inez, what's good?");
    expect(JSON.stringify(g.voice.mock.calls)).not.toContain("brother");
    for (let i = 1; i <= 3; i++) await g.act("“Anything else?”", [line("inez", "Anything else?")]);
    expect(g.save().minute).toBe(1105);
    await g.act("“Last one?”", [line("inez", "Last one?")]);
    expect(g.save().minute).toBe(1110);
    expect(g.view().history).toHaveLength(5);
    expect(g.pending()).toBeUndefined();
  });
  it("doesn't turn embedded reported speech into a direct quotation", async () => {
    const g = game();
    const text = "Gio, did you hear “watch out” too?";
    expect(
      await g.act(text, [step("speak", { person: "gio", words: text, delivery: "direct" })]),
    ).toContain("did you hear");
    expect(g.voice).not.toHaveBeenCalled();
  });
  it("shows the listener before revealing a change of channel", async () => {
    const g = game("t10");
    expect(await g.act("“Hello.”", [line("olin", "Hello.")])).toContain("Merle");
    expect(g.save().revision).toBe(0);
    expect(g.voice).not.toHaveBeenCalled();
  });
  it("keeps a private label out of a witnessed question", async () => {
    const g = game("t10");
    const plan = step("request", {
      person: "olin",
      task: "check",
      detail: "Grease",
      item: "sampler",
      words: "Got a second?",
      delivery: "quoted",
    });
    const reply = await g.act("My sister Grease is a secret. “Got a second?”", [plan]);
    expect(reply).not.toContain("Grease");
    expect(g.pending()?.confirm).toBeNull();
    expect(g.save().revision).toBe(0);
  });
  it("prevents visible gestures from travelling with you into the next room", async () => {
    const g = game();
    await g.act("I give Gio a salute and move to the floor. “Hi.”", [
      step("gesture", { person: "gio", detail: "salute" }),
      step("walk", { person: "tavi" }),
      line("tavi", "Hi."),
    ]);
    await g.act("confirm");
    expect(g.voice.mock.calls[0]![0].observed).toEqual([]);
  });
  it("reports a focused sound and distinguishes sight in the same position", async () => {
    const g = game("t9");
    const heard = await g.act("Listen for the tune", [
      step("look", { focus: "bell_tune", sense: "sound" }),
    ]);
    const seen = await g.act("Can I see that?", [
      step("look", { focus: "bell_tune", sense: "sight" }),
    ]);
    expect(heard).not.toEqual(seen);
    expect(heard).toMatch(/bell|note|high/i);
    expect(seen).toMatch(/can’t/);
    expect(g.voice).not.toHaveBeenCalled();
    expect(g.save().minute).toBe(1100);
  });
  it("changes custody only after approval, allows creation, display and conversation together", async () => {
    const g = game();
    await g.act("“A napkin?”", [askPaper]);
    expect(g.view().offer).toContain("napkin");
    expect(g.view().held).toHaveLength(0);
    await g.act("“Yes.”", [yes]);
    expect(g.pending()?.confirm).toBe("Accept offer");
    expect(g.view().held).toHaveLength(0);
    await g.act("confirm");
    expect(g.view().held[0]).toContain("napkin");
    expect(g.view().offer).toBeUndefined();
    const plan = [
      step("shape", { item: "napkin", detail: "horse" }),
      step("place", { item: "napkin", person: "gio" }),
      line("gio", "Like it?"),
    ];
    await g.act("I fold a horse and slide it over. “Like it?”", plan);
    expect(g.view().held[0]).not.toContain("horse");
    await g.act("confirm");
    expect(g.voice.mock.calls[0]![0].observed.join(" ")).toContain("horse");
    expect(g.view().held).toHaveLength(0);
    expect(await g.act("Where is that?", [step("inspect", { item: "napkin" })])).toMatch(
      /horse.*surface/,
    );
    expect(g.save().cash).toBe(500);
    await g.act("“Yes.”", [yes]);
    expect(g.pending()?.confirm).toBeNull();
  });
  it("withdraws cooperation on leaving and refuses a later replay", async () => {
    const g = game();
    await g.act("“A napkin?”", [askPaper]);
    await g.act("I leave the bar", [step("walk", { person: "tavi" })]);
    expect(g.view().offer).toBeUndefined();
    expect(g.view().held).toHaveLength(0);
    await g.act("Yes", [yes]);
    expect(g.pending()?.confirm).toBeNull();
  });
  it("rechecks the specific prop and owner when circumstances change", async () => {
    const g = game();
    await g.act("“A napkin?”", [askPaper]);
    g.venue.areas.flatMap((a) => a.props ?? []).find((p) => p.id === "napkin")!.available = "no";
    await g.act("“Yes.”", [yes]);
    if (g.pending()?.confirm) await g.act("confirm");
    expect(g.view().held).toHaveLength(0);
    expect(g.view().offer).toBeUndefined();
  });
  it("checks the exact offered label, never revealing or rerolling it on preview", async () => {
    const g = game("t10");
    const check = step("request", {
      person: "olin",
      task: "check",
      detail: "Grease",
      item: "sampler",
      words: "Check Grease?",
      delivery: "quoted",
    });
    const agree = { ...yes, person: "olin" };
    await g.act("“Check Grease?”", [check]);
    await g.act("confirm");
    expect(g.view().offer).toContain("Grease");
    expect(eveningSession(g.save()).memory.moment?.rulings).toEqual([]);
    await g.act("“Check Cakewalk.”", [{ ...agree, detail: "Cakewalk" }]);
    expect(g.pending()?.confirm).toBeNull();
    g.clear();
    const preview = await g.act("“Yes.”", [agree]);
    expect(preview).not.toMatch(/point out|shake their head/);
    const result = await g.act("confirm");
    expect(result).toMatch(/point out|shake their head/);
    await g.act("“Check Grease?”", [check]);
    await g.act("confirm");
    await g.act("“Yes.”", [agree]);
    expect(await g.act("confirm")).toBe(result);
    expect(eveningSession(g.save()).memory.moment?.rulings).toHaveLength(1);
    expect(g.voice).not.toHaveBeenCalled();
  });
  it("ties an invitation to an actual response on the floor", async () => {
    const g = game();
    await g.act("To the floor", [step("walk", { person: "tavi" })]);
    await g.act("“Dance?”", [
      step("request", { task: "join", person: "tavi", delivery: "quoted", words: "Dance?" }),
    ]);
    expect(g.view().offer).toContain("Tavi");
    await g.act("“Yes.”", [{ ...yes, person: "tavi" }]);
    const effect = await g.act("I do a heel tap and freeze", [
      step("pastime", { person: "tavi", detail: "heel tap and freeze", quantity: 1 }),
    ]);
    expect(effect).toMatch(/heel tap and freeze.*Tavi.*lead/);
    expect(g.view().history.at(-1)?.minutes).toBe(1);
  });
  it("one refusal never buys the player an object", async () => {
    const g = game();
    g.voice.mockResolvedValueOnce("I'll pass you a napkin.");
    await g.act("“Please?”", [line("gio", "Please?")]);
    expect(g.pending()?.confirm).toBeNull();
    expect(g.save().revision).toBe(0);
  });
  it("preserves limits over an intervening question and clears them on explicit withdrawal", async () => {
    const g = game("t10");
    const order = step("order", { item: "beer", quantity: 2 });
    await g.act("beer for ten", [{ ...order, quantity: 1, ceiling: 10 }]);
    await g.act("other size?", [], { mode: "clarify", question: "How many?" });
    expect(await g.act("two", [order])).toContain("Over your limit");
    await g.act("Forget it", [], { mode: "drop" });
    await g.act("A new round for two", [order]);
    expect(g.pending()?.confirm).toBe("Pay 20 eb");
    expect(g.read.mock.calls.at(-1)?.[0].unsent).toBeNull();
  });
  it("keeps unsatisfied parts visible and allows abandoning the entire attempt without charging", async () => {
    const g = game();
    const remaining = "I also want to record the song.";
    const response = await g.act(
      "Order soda and record the song",
      [step("order", { item: "soda" })],
      {
        attempt: {
          subject: "music",
          purpose: "send it",
          method: "record",
          conditions: [],
          remaining,
        },
      },
    );
    expect(response).toContain(remaining);
    expect(g.save().cash).toBe(500);
    expect(g.view().held).toHaveLength(0);
  });
});

describe("offers that begin in conversation", () => {
  const invitation = {
    effect: "pass",
    item: "napkin",
    line: "A dry edge makes a better wing.",
  } as const;
  async function offered() {
    const g = game();
    g.voice.mockResolvedValueOnce(invitation);
    await g.act("“My paper plane got wet.”", [line("gio", "My paper plane got wet.")]);
    expect(g.view().held).toEqual([]);
    expect(g.view().choice?.accept).toBe("Take the paper napkin");
    return g;
  }
  it("binds the exact witnessed words and one non-economic handover across a conversation and a reload", async () => {
    const g = await offered();
    const receipt = eveningSession(g.save()).memory;
    expect(receipt.moment?.offer?.source?.answer).toBe(receipt.witnesses[0]?.answer);
    expect(receipt.witnesses[0]?.answer).toContain("better wing");
    expect(g.view().history.at(-1)?.reply).toContain(g.view().offer);
    await g.act("“How do you fold yours?”", [line("gio", "How do you fold yours?")]);
    expect(g.voice.mock.calls.at(-1)?.[0].openOffer).toMatchObject({
      task: "pass",
      item: "napkin",
    });
    const before = structuredClone(g.save());
    const done = respondToOffer(g.save(), true);
    expect(g.save()).toEqual(before);
    expect(done.state.moment?.objects).toEqual([
      { id: "napkin", where: "hand", shape: "", area: "bar" },
    ]);
    expect(done.cost).toBe(0);
    expect(done.summary).not.toContain("napkin");
    const reload = { ...before, state: JSON.parse(JSON.stringify(done.state)) };
    expect(eveningSession(reload).view.held).toEqual(["paper napkin"]);
    expect(() => respondToOffer(reload, true)).toThrow();
    expect(eveningSession({ ...reload, day: 3 }).view.held).toHaveLength(0);
  });
  it.each([
    ["a crane", "crane"],
    ["an owl", "owl"],
    ["the moon", "the moon"],
  ])("keeps one article on the receipt and held shape for %s", async (detail, shape) => {
    const g = await offered();
    await g.act("“Yes.”", [yes]);
    expect(await g.act("confirm")).toBe("Gio Katz puts the paper napkin in your hand.");
    const reply = await g.act("I fold it into " + detail, [
      step("shape", { item: "napkin", detail }),
    ]);
    expect(reply).toBe("You crease the paper napkin into " + detail + ".");
    expect(g.view().held).toEqual(["paper napkin folded into " + detail]);
    expect(eveningSession(g.save()).memory.moment?.objects[0]?.shape).toEqual(shape);
  });
  it("changes a handover to one look, invalidates the old decision and refuses physical use", async () => {
    const g = await offered();
    const change = step("request", {
      task: "view",
      item: "napkin",
      person: "gio",
      delivery: "quoted",
      words: "Just show it.",
    });
    await g.act("“Just show it.”", [change]);
    expect(g.view().choice?.accept).toBe("Look only");
    expect(JSON.stringify(g.view())).not.toContain("citrus slice");
    await g.act("“Pass it.”", [{ ...yes, task: "pass" }]);
    expect(g.pending()?.confirm).toBeNull();
    g.clear();
    const before = structuredClone(g.save());
    const preview = await g.act("“Yes.”", [yes]);
    expect(preview).toContain("without handing anything over");
    expect(preview).not.toContain("citrus slice");
    expect(g.save()).toEqual(before);
    expect(await g.act("confirm")).toContain("citrus slice");
    expect(g.view().held).toEqual([]);
    expect(g.view().choice).toBeUndefined();
    expect(JSON.stringify(eveningSession(g.save()).memory.witnesses)).not.toContain("citrus slice");
    expect(
      await g.act("fold a gull", [step("shape", { item: "napkin", detail: "gull" })]),
    ).toContain("don't have");
  });
  it("keeps a view local and credits only witnesses to the actual exchange", async () => {
    const g = game("t10");
    g.voice.mockResolvedValueOnce({
      effect: "view",
      item: "sampler",
      line: "That tape has seen a lot of laps.",
    });
    await g.act("“Hard to see.”", [line("olin", "Hard to see.")]);
    expect(g.voice).not.toHaveBeenCalled();
    await g.act("confirm");
    expect(g.view().choice).toMatchObject({ observers: ["Merle Cade"], accept: "Look only" });
    expect(JSON.stringify(g.voice.mock.calls)).not.toContain("silver ink");
    const done = respondToOffer(g.save(), true);
    expect(done.state.history.at(-1)?.reply).toContain("silver ink");
    expect(done.state.witnesses.at(-1)?.heard).toEqual(["olin", "merle"]);
    expect(done.state.moment?.objects).toEqual([]);
    await g.act("“Hello.”", [line("merle", "Hello.")]);
    await g.act("confirm");
    expect(g.voice.mock.calls.at(-1)?.[0].openOffer).toBeNull();
    expect(g.view().choice?.accept).toBe("Look only");
  });
  it("will not widen the audience on a later gesture or accept on another day", async () => {
    const g = await offered();
    g.venue.people.push({ ...g.venue.people[0]!, id: "stranger", name: "Stranger" });
    expect(() => respondToOffer(g.save(), true, g.venue)).toThrow();
    expect(() => respondToOffer({ ...g.save(), day: 3 }, true)).toThrow();
  });
  it("expires an offer whose witness or exact terms can no longer be verified", async () => {
    const g = await offered();
    const { memory } = eveningSession(g.save());
    for (const state of [
      { ...memory, witnesses: [] },
      { ...memory, moment: { ...memory.moment, offer: { ...memory.moment?.offer, task: "view" } } },
      {
        ...memory,
        witnesses: memory.witnesses.map((w) => ({ ...w, answer: "I never said that." })),
      },
    ])
      expect(() => respondToOffer({ ...g.save(), state }, true)).toThrow();
    g.venue.areas[0]!.props![0]!.owner = "another";
    expect(() => respondToOffer(g.save(), true, g.venue)).toThrow();
  });
  it("declines without a second reader call and allows the owner to retract", async () => {
    const g = await offered();
    const no = respondToOffer(g.save(), false);
    expect(no.state.history.at(-1)?.reply).toBe("Gio Katz lets the matter drop.");
    expect(no.state.moment?.offer).toBeUndefined();
    expect(no.state.moment?.objects).toHaveLength(0);
    expect(g.read).toHaveBeenCalledTimes(1);
    g.voice.mockResolvedValueOnce({ effect: "withdraw", item: "napkin", line: "Sorry, last one." });
    expect(await g.act("“Are you sure?”", [line("gio", "Are you sure?")])).toContain("withdraws");
    expect(() => respondToOffer(g.save(), true)).toThrow();
  });
  it("remembers a completed transfer without offering a duplicate", async () => {
    const g = await offered();
    await g.act("“Yes.”", [yes]);
    await g.act("confirm");
    expect(await g.act("look at it", [step("inspect", { item: "napkin" })])).toContain(
      "citrus slice",
    );
    g.voice.mockResolvedValueOnce(invitation);
    await g.act("“Another?”", [line("gio", "Another?")]);
    expect(g.voice.mock.calls.at(-1)?.[0]).toMatchObject({
      alreadyPassed: ["paper napkin"],
      possibleOffers: [],
    });
    expect(g.pending()?.confirm).toBeNull();
    expect(g.view().held).toHaveLength(1);
    expect(g.view().choice).toBeUndefined();
  });
  it.each(["paper", "beer", "money", "invented"])(
    "refuses a model proposal for %s outside its own available props",
    async (item) => {
      const g = game();
      g.voice.mockResolvedValueOnce({ ...invitation, item });
      await g.act("“Some paper?”", [line("gio", "Some paper?")]);
      expect(g.save().revision).toBe(0);
      expect(g.view().choice).toBeUndefined();
    },
  );
});
it("keeps the previous exchange private when a new listener is in range", async () => {
  const g = game();
  g.voice.mockResolvedValueOnce({
    effect: "pass",
    item: "napkin",
    line: "A bit of paper for a secret.",
  });
  await g.act("“Remember Lark?”", [line("gio", "Remember Lark?")]);
  g.venue.people.push({ ...g.venue.people[0]!, id: "outsider", name: "Sam" });
  await g.act("“New faces?”", [line("gio", "New faces?")]);
  await g.act("confirm");
  const packet = g.voice.mock.calls.at(-1)?.[0];
  expect(packet?.openOffer).toBeNull();
  expect(packet?.witnessed).toEqual([]);
  expect(JSON.stringify(packet)).not.toContain("Lark");
});

describe("ordinary questions at the bar", () => {
  const words = "What kind of music is playing tonight?";
  const text = 'I ask Gio Katz, "' + words + '"';
  it.each(["unsupported", "conversation"] as const)(
    "holds invalid %s output privately",
    async (effect) => {
      const g = game();
      g.voice.mockResolvedValueOnce({
        effect,
        item: effect === "conversation" ? "napkin" : "",
        line: "Consider it done.",
      });
      const before = structuredClone(g.save());
      const reply = await g.act(text, [line("gio", words)]);
      expect(g.voice).toHaveBeenCalledTimes(1);
      expect(g.pending()?.confirm).toBeNull();
      expect(g.save()).toEqual(before);
      expect(reply).toContain("Nothing was said or spent");
    },
  );
  it("keeps talk separate from props and offers", () => {
    const talk = { decision: "conversation", line: "Sounds like rain." };
    expect(answerSchema.safeParse({ ...talk, item: "napkin" }).success).toBe(false);
    expect(
      answerSchema.safeParse({ ...talk, decision: { effect: "conversation", item: "napkin" } })
        .success,
    ).toBe(false);
    expect(
      voiceDecision(answerSchema.parse({ ...talk, decision: { effect: "view", item: "napkin" } })),
    ).toEqual({ effect: "view", item: "napkin", line: talk.line });
  });
  it("keeps impressions and uncertainty with their witnesses across re-entry", async () => {
    const g = game();
    const answer = "Feels like a second heartbeat under the glass.";
    g.voice.mockResolvedValueOnce(
      voiceDecision(answerSchema.parse({ decision: "conversation", line: answer })),
    );
    expect(await g.act(text, [line("gio", words)])).toContain(answer);
    const saved = g.save();
    expect(saved.cash).toBe(500);
    expect(g.view().choice).toBeUndefined();
    expect(g.view().held).toEqual([]);
    expect(eveningSession(saved).view.history.at(-1)?.reply).toContain(answer);
    g.voice.mockResolvedValueOnce({
      effect: "conversation",
      item: "",
      line: "No idea who picked it.",
    });
    await g.act("“Who picked it?”", [line("gio", "Who picked it?")]);
    expect(g.voice.mock.calls[1]![0].witnessed).toEqual(
      expect.arrayContaining([expect.objectContaining({ answer })]),
    );
    expect(g.view().history).toHaveLength(2);
  });
});
