import { describe, expect, it, vi } from "vitest";
import { advanceClock } from "@/engine/clock";
import { eveningVenue } from "@/engine/eveningVenue";
import type { EveningPlan, EveningStep } from "@/engine/evening";
import {
  eveningSession,
  resolveEvening,
  type EveningGM,
  type EveningSave,
  type Pending,
} from "../session";
import { planSchema } from "../reader";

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
