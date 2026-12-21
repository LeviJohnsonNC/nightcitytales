import { describe, it, expect, vi, afterEach } from "vitest";
import { beginEvening, type EveningStep, type EveningPlan } from "@/engine/evening";
import { eveningVenue } from "@/engine/eveningVenue";
import { resolveEvening, eveningSession, type EveningSave, type EveningGM } from "../session";
import { candidatePlanSchema, basicPlanSchema } from "../reader";

import { previewAccess } from "../play.server";

const start = (location = "t10"): EveningSave => ({
  location,
  day: 2,
  minute: 900,
  revision: 1,
  seq: 1,
  cash: 500,
  state: null,
  requestId: null,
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
const plan = (...steps: EveningStep[]): EveningPlan =>
  candidatePlanSchema.parse({
    mode: "act",
    question: "",
    attempt: { purpose: "private-test", subject: "", conditions: [], method: "", remaining: "" },
    steps,
  });
function reader(p: EveningPlan) {
  return {
    enhanced: true,
    read: vi.fn<EveningGM["read"]>(async () => p),
    describe: vi.fn<NonNullable<EveningGM["describe"]>>(async () => ({
      status: "resolved",
      line: "A bitter trace of hops lingers.",
    })),
    voice: vi.fn<EveningGM["voice"]>(async () => "That suits you."),
    provenance: () => ({}),
  };
}
const pending = (r: Awaited<ReturnType<typeof resolveEvening>>) => {
  if (!("pending" in r)) throw Error("expected preview");
  return r.pending;
};
const settled = (r: Awaited<ReturnType<typeof resolveEvening>>) => {
  if ("pending" in r) throw Error(r.pending.draft.feedback);
  return r;
};
const line = (manner: string | null) =>
  step("speak", { person: "gio", delivery: "quoted", words: "Bright finish!", manner });

describe("One active proposal in ordinary evening play", () => {
  it.each(["a bright radio voice", "a mournful drawl"])(
    "retires a replaced voice and uses %s everywhere",
    async (manner) => {
      const save = start("g6");
      const gm = reader(plan(line("a nasal voice")));
      const prior = pending(
        await resolveEvening(save, gm, { text: 'I say "Bright finish!" to Gio in a nasal voice.' }),
      );
      gm.read.mockResolvedValueOnce(plan(line(manner)));
      const changed = pending(
        await resolveEvening(save, gm, { text: "No, use " + manner + " instead.", prior }),
      );
      expect(changed.draft.feedback).toContain(manner);
      expect(changed.draft.feedback).not.toContain("nasal");
      expect(gm.voice).not.toHaveBeenCalled();
      const result = settled(await resolveEvening(save, gm, { approve: changed }));
      expect(gm.read).toHaveBeenCalledTimes(2);
      const packet = gm.voice.mock.calls[0]![0];
      expect(packet).toMatchObject({ heard: "Bright finish!", delivery: manner });
      expect(JSON.stringify(packet)).not.toMatch(/nasal|private-test/);
      expect(result.state.history.at(-1)?.reply).toContain(manner);
      expect(result.state.witnesses.at(-1)).toMatchObject({ manner, words: "Bright finish!" });
      const resurrected = pending(
        await resolveEvening(save, gm, { text: "Keep that.", prior: changed }),
      );
      expect(resurrected.confirm).toBeNull();
    },
  );
  it("keeps order, sip, remark, and limit together, with no spending before confirmation", async () => {
    const s = start("g6");
    const p = plan(
      step("order", { item: "beer", ceiling: 10 }),
      step("gesture", { item: "beer", detail: "sip" }),
      line("like a wine critic"),
    );
    const gm = reader(p);
    const review = pending(
      await resolveEvening(s, gm, {
        text: 'Order the beer for at most ten, sip and tell Gio "Bright finish!" like a wine critic.',
      }),
    );
    expect(review.confirm).toBe("Pay 10 eb");
    expect(review.draft.feedback).toMatch(/Order.*Sample.*Bright finish/);
    expect(gm.describe).not.toHaveBeenCalled();
    const result = settled(await resolveEvening(s, gm, { approve: review }));
    expect(result.cost).toBe(10);
    expect(result.state.held).toEqual(["beer"]);
    expect(result.state.history[0]!.reply).toMatch(/serves.*hops.*critic.*suits/);
    expect(JSON.stringify(gm.voice.mock.calls)).not.toMatch(/at most|private-test|bitter trace/);
    expect(gm.read).toHaveBeenCalledTimes(1);
    expect(s.state).toBeNull();
  });
  it("requires review of a quote embedded inside a longer request", async () => {
    const s = start("g6");
    const gm = reader(
      plan(step("speak", { person: "gio", delivery: "quoted", words: "Why does it say Night?" })),
    );
    const review = pending(
      await resolveEvening(s, gm, { text: 'I ask Gio why the sign reads "Night".' }),
    );
    expect(review.draft.feedback).toContain("Why does it say Night?");
    expect(gm.voice).not.toHaveBeenCalled();
  });
  it("keeps blocked, unobserved or mismatched dependencies from speaking or buying", async () => {
    const save = start();
    for (const requires of [1, 2, 3, 6 - 1]) {
      const gm = reader(
        plan(
          step("order", { item: "beer" }),
          step("look", { sense: "sight", focus: "taps" }),
          step("speak", { requires, person: "olin", words: "{observation}" }),
        ),
      );
      expect(
        pending(await resolveEvening(save, gm, { text: "Report only what I see." })).confirm,
      ).toBeNull();
      expect(gm.voice).not.toHaveBeenCalled();
      expect(save.state).toBeNull();
    }
  });
  it("does not preview a discovery and delivers only the requested verified observation", async () => {
    const save = start();
    const gm = reader(
      plan(
        step("look", { sense: "sound", focus: "taps" }),
        step("speak", { requires: 1, person: "merle", words: "I heard {observation}" }),
      ),
    );
    const preview = pending(
      await resolveEvening(save, gm, { text: "Tell Merle what I hear from those taps." }),
    );
    expect(preview.draft.feedback).not.toMatch(/scrape/);
    const r = settled(await resolveEvening(save, gm, { approve: preview }));
    expect(gm.voice.mock.calls[0]![0].heard).toMatch(/Two knocks.*scrape/);
    expect(r.state.witnesses[0]!.words).toBe(gm.voice.mock.calls[0]![0].heard);
  });
  it("keeps the actual performer and ordered senses after reload and filters by audience", async () => {
    const s = start();
    const gm = reader(
      plan(
        step("gesture", { detail: "snap my fingers", person: "merle", sense: "sound" }),
        step("speak", { person: "merle", words: "What about you?" }),
      ),
    );
    gm.voice.mockResolvedValueOnce({
      line: "Here's mine.",
      effect: "conversation",
      item: "",
      performance: { sense: "sound", detail: "makes a rasp" },
    });
    const q = pending(await resolveEvening(s, gm, { text: "I snap my fingers. What about you?" }));
    const r = settled(await resolveEvening(s, gm, { approve: q }));
    const after = {
      ...s,
      minute: s.minute + r.minutes,
      state: JSON.parse(JSON.stringify(r.state)),
    };
    expect(eveningSession(after).memory.history[0]?.perceptions).toHaveLength(2);
    gm.read.mockResolvedValue(plan(step("speak", { person: "olin", words: "Did you hear that?" })));
    const next = pending(await resolveEvening(after, gm, { text: "I ask Olin if he heard." }));
    settled(await resolveEvening(after, gm, { approve: next }));
    expect(gm.voice.mock.calls[1]![0].performances).toEqual([
      { by: "Player", detail: "snap my fingers", sense: "sound" },
      { by: expect.stringMatching(/^Merle/), detail: "makes a rasp", sense: "sound" },
    ]);
    after.state.history[0].perceptions[1].audience = ["merle"];
    settled(await resolveEvening(after, gm, { approve: next }));
    expect(JSON.stringify(gm.voice.mock.calls[2])).not.toContain("makes a rasp");
  });
  it("distinguishes an unvoiced wave from privacy, with no retroactive knowledge", async () => {
    const venue = structuredClone(eveningVenue("t10")!);
    venue.people.find((p) => p.id === "olin")!.canSee = false;
    const save = start();
    const gm = reader(
      plan(step("gesture", { sense: "sight", person: "merle", detail: "wave", quiet: true })),
    );
    gm.describe.mockResolvedValueOnce({ status: "resolved", line: "Your hand rises in silence." });
    const r = settled(await resolveEvening(save, gm, { text: "I wave silently." }, venue));
    expect(r.state.history[0]?.perceptions?.[0]?.audience).toEqual(["merle"]);
    expect(gm.voice).not.toHaveBeenCalled();
  });
  it("reads earlier saves and keeps new action kinds out of the ordinary reader", () => {
    const s = start("t10");
    s.state = beginEvening(eveningVenue("t10")!, s.day);
    expect(eveningSession(s).memory.witnesses).toEqual([]);
    expect(basicPlanSchema.safeParse(plan(step("notice", { detail: "rest" }))).success).toBe(false);
  });

  it("keeps consent across confirming an edited hypothetical", async () => {
    const save = start("g6");
    const gm = reader({ ...plan(step("look")), mode: "consider" });
    const prior = pending(await resolveEvening(save, gm, { text: "What if I look?" }));
    gm.read.mockResolvedValue(plan(step("look")));
    const changed = pending(await resolveEvening(save, gm, { text: "Yes, look.", prior }));
    expect(changed.confirm).toBe("Go ahead");
    settled(await resolveEvening(save, gm, { approve: changed }));
  });
  it("does not send an embedded quote or revive rejected directions on a later edit", async () => {
    const save = start("g6");
    const gm = reader(plan(line(null)));
    const prior = pending(
      await resolveEvening(save, gm, { text: 'I almost say "Bright finish!" but choose silence.' }),
    );
    expect(gm.voice).not.toHaveBeenCalled();
    gm.read.mockResolvedValue(plan(line("singing")));
    const invalid = pending(
      await resolveEvening(save, gm, { prior, text: "Actually, just say it." }),
    );
    const again = pending(await resolveEvening(save, gm, { prior: invalid, text: "Keep that." }));
    expect(invalid.confirm).toBeNull();
    expect(again.confirm).toBeNull();
  });
  it("cannot turn a discarded action into a witnessed performance", async () => {
    const save = start("g6");
    const gm = reader({
      ...plan(step("gesture", { person: "gio", detail: "snap" })),
      mode: "consider",
    });
    const first = pending(await resolveEvening(save, gm, { text: "Should I snap?" }));
    gm.read.mockResolvedValueOnce(plan(step("gesture", { person: "gio", detail: "wave" })));
    const prior = pending(await resolveEvening(save, gm, { prior: first, text: "No, wave." }));
    gm.read.mockResolvedValue(plan(step("gesture", { person: "gio", detail: "snap" })));
    const r = pending(await resolveEvening(save, gm, { prior, text: "Slowly." }));
    expect(r.confirm).toBeNull();
    expect(gm.describe).not.toHaveBeenCalled();
  });

  it("protects later speech and purchases even if the explicit dependency is missing", async () => {
    const save = start();
    const blind = step("look", { sense: "sight", focus: "taps" });
    for (const next of [
      step("speak", { person: "merle", words: "How did that work?" }),
      step("order", { item: "beer" }),
    ]) {
      const gm = reader(plan(blind, next));
      expect(
        pending(await resolveEvening(save, gm, { text: "Only if I see it." })).confirm,
      ).toBeNull();
      expect(gm.voice).not.toHaveBeenCalled();
    }
    const gm = reader(plan(blind, step("look", { sense: "sound", focus: "taps" })));
    expect(
      settled(await resolveEvening(save, gm, { text: "Watch and listen." })).state.history[0]
        ?.reply,
    ).toContain("Two knocks");
  });
  it("does not spend a portion on a blocked activity", async () => {
    const s = start();
    s.state = { ...beginEvening(eveningVenue("t10")!, 3), day: s.day, held: ["beer"] };
    const gm = reader(
      plan(step("gesture", { detail: "tilt the glass" }), step("consume", { item: "beer" })),
    );
    gm.describe.mockResolvedValueOnce({ status: "obstructed", line: "You cannot see the foam." });
    const approve = pending(
      await resolveEvening(s, gm, { text: "I tilt the glass then finish the beer." }),
    );
    expect(pending(await resolveEvening(s, gm, { approve })).confirm).toBeNull();
    expect(eveningSession(s).memory.held).toEqual(["beer"]);
  });
});

describe("Ordinary evening release", () => {
  it("keeps literal braces and requires renewed consent for every shared audience", async () => {
    const save = start();
    const words = "What does {observation} mean?";
    const gm = reader(plan(step("speak", { person: "olin", delivery: "quoted", words })));
    gm.enhanced = false;
    const approve = pending(await resolveEvening(save, gm, { text: "“" + words + "”" }));
    expect(approve.draft.feedback).toContain(words);
    const first = settled(await resolveEvening(save, gm, { approve }));
    expect(first.state.witnesses[0]?.words).toBe(words);
    const follow = { ...save, state: first.state, minute: save.minute + first.minutes };
    // Deliberately simulate a missed privacy restriction on the next reading.
    gm.read.mockResolvedValue(
      plan(step("speak", { person: "olin", delivery: "quoted", words: "I left the key." })),
    );
    const review = pending(
      await resolveEvening(follow, gm, {
        text: "Only if Merle can't hear me, I tell Olin “I left the key.”",
      }),
    );
    expect(review.draft.feedback).toMatch(/Merle.*0 min/);
    expect(review.confirm).toBe("Say it");
    expect(gm.voice).toHaveBeenCalledTimes(1);
    expect(follow.state.witnesses).toHaveLength(1);
  });
  it("cannot talk past a failed sightline in ordinary mode", async () => {
    const gm = reader(
      plan(
        step("look", { sense: "sight", focus: "taps" }),
        step("speak", { person: "olin", words: "How?" }),
      ),
    );
    gm.enhanced = false;
    const answer = pending(await resolveEvening(start(), gm, { text: "Watch, then ask." }));
    expect(answer.confirm).toBeNull();
    expect(gm.voice).not.toHaveBeenCalled();
  });
});

describe("Personal preview", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("uses authenticated identity on every command and never silently downgrades a write", () => {
    const owner = "223fab50-a48e-4a75-941d-917ee040490b";
    vi.stubEnv("VITE_LIFE_EVENINGS_V2", "1");
    vi.stubEnv("EVENING_PREVIEW_USER_ID", "");
    expect(previewAccess(owner, "load", true)).toEqual({ canPreview: false, enhanced: false });
    vi.stubEnv("EVENING_PREVIEW_USER_ID", owner);
    expect(previewAccess(owner, "load")).toEqual({ canPreview: true, enhanced: false });
    expect(previewAccess(owner, "say", true).enhanced).toBe(true);
    for (const op of ["confirm", "say", "nod", "decline"] as const)
      expect(() => previewAccess("other", op, true)).toThrow(/no longer available/);
    vi.stubEnv("EVENING_PREVIEW_USER_ID", "");
    expect(previewAccess(owner, "recover", true).enhanced).toBe(false);
    expect(() => previewAccess(owner, "confirm", true)).toThrow();
  });
  it("opens the preview to every signed-in player when the setting is *", () => {
    vi.stubEnv("EVENING_PREVIEW_USER_ID", " * ");
    expect(previewAccess("anyone", "load")).toEqual({ canPreview: true, enhanced: false });
    expect(previewAccess("anyone", "confirm", true).enhanced).toBe(true);
    vi.stubEnv("EVENING_PREVIEW_USER_ID", "");
    expect(() => previewAccess("anyone", "confirm", true)).toThrow(/no longer available/);
  });
  it("discards a blocked flourish, keeping only the private words and answer", async () => {
    const s = start();
    s.state = { ...beginEvening(eveningVenue("t10")!, s.day), area: "booth" };
    const gm = reader(plan(step("speak", { words: "Funny?", person: "zuzu", quiet: true })));
    gm.voice.mockResolvedValue({
      line: "Very.",
      effect: "conversation",
      item: "",
      performance: { sense: "sight", detail: "grins slowly" },
    });
    const approve = pending(
      await resolveEvening(s, gm, { text: "I ask Zuzu quietly if it is funny." }),
    );
    const done = settled(await resolveEvening(s, gm, { approve }));
    expect(done.state.witnesses).toEqual([
      { words: "Funny?", answer: "Very.", heard: ["zuzu"], to: "zuzu" },
    ]);
    expect(done.state.history[0]?.perceptions).toBeUndefined();
    expect(JSON.stringify(done.state)).not.toContain("grins");
  });
  it("cannot rescue a prohibited answer by attaching a flourish", async () => {
    const s = start("g6");
    const gm = reader(plan(line(null)));
    gm.voice.mockResolvedValue({
      line: "Here's 10 eb.",
      effect: "conversation",
      item: "",
      performance: { sense: "sight", detail: "smiles" },
    });
    expect(pending(await resolveEvening(s, gm, { text: "“Bright finish!”" })).confirm).toBeNull();
  });
  it.each([true, false])(
    "binds one spoken introduction to the exact purchase, split reading %s",
    async (split) => {
      const s = start();
      const delivery = {
        person: "olin",
        words: "One order, your honor!",
        delivery: "quoted" as const,
        manner: "like a barrister",
      };
      const order = step("order", { item: "food", ceiling: 50, ...(!split && delivery) });
      const gm = reader(split ? plan(step("speak", delivery), order) : plan(order));
      const approve = pending(
        await resolveEvening(s, gm, {
          text: "I ask Olin for one chili fries like a barrister. “One order, your honor!”",
        }),
      );
      const review = approve.draft.feedback;
      expect(review).toMatch(/Olin.*barrister.*your honor.*Merle.*Order 1.*fries/i);
      expect(review).not.toContain("50 eb");
      expect(s.state).toBeNull();
      const served = settled(await resolveEvening(s, gm, { approve }));
      expect(served.state.held).toEqual(["food"]);
      expect(served.minutes).toBe(5);
      expect(served.cost).toBe(eveningVenue("t10")!.menu.find((x) => x.id === "food")!.price);
      expect(served.state.witnesses).toMatchObject([
        { to: "olin", words: delivery.words, manner: delivery.manner, heard: ["olin", "merle"] },
      ]);
      expect(served.state.history[0]?.reply).toMatch(/barrister.*honor.*serves/);
      expect(gm.read).toHaveBeenCalledTimes(1);
      expect(gm.voice).not.toHaveBeenCalled();
    },
  );
  it("holds questions, private or overpriced orders and mismatched listeners", async () => {
    const s = start();
    for (const attrs of [
      { person: "merle" },
      { quiet: true },
      { ceiling: 0 },
      { words: "Is that cheap?" },
    ]) {
      const gm = reader(
        plan(step("order", { person: "olin", item: "food", words: "A helping!", ...attrs })),
      );
      expect(pending(await resolveEvening(s, gm, { text: "A helping!" })).confirm).toBeNull();
      expect(gm.voice).not.toHaveBeenCalled();
    }
  });
  it("checks a representative sighting and releases only the approved part", async () => {
    const s = start();
    s.state = { ...beginEvening(eveningVenue("t10")!, s.day), area: "rail" };
    const gm = reader(
      plan(
        step("look", { sense: "sight", focus: "bend" }),
        step("speak", { person: "winnie", focus: "bend", words: "{observation}", requires: 1 }),
      ),
    );
    const approve = pending(
      await resolveEvening(s, gm, { text: "If I lose sight of a skater I tell Winnie where." }),
    );
    expect(approve.draft.feedback).toContain("if anywhere");
    expect(approve.draft.feedback).not.toMatch(/white tape|stride/);
    expect(
      gm.read.mock.calls[0]![0].availableCues.find((c) => c.id === "bend")?.reportTopic,
    ).toMatch(/skater/);
    expect(gm.voice).not.toHaveBeenCalled();
    const done = settled(await resolveEvening(s, gm, { approve }));
    const heard = gm.voice.mock.calls[0]![0].heard;
    expect(heard).toContain("white tape");
    expect(heard).not.toMatch(/stride|gold light/);
    expect(done.state.witnesses[0]?.words).toBe(heard);
    expect(done.state.history[0]?.reply).toContain("half a stride");
  });
  it("cannot substitute a different cue or append an unsupported claim", async () => {
    for (const [focus, words] of [
      ["bell_tune", "{observation}"],
      ["bend", "{observation} and a fight."],
    ] as const) {
      const gm = reader(
        plan(
          step("look", { sense: "sight", focus: "bend" }),
          step("speak", { person: "olin", focus, words, requires: 1 }),
        ),
      );
      expect(
        pending(await resolveEvening(start(), gm, { text: "Tell Olin what I see." })).confirm,
      ).toBeNull();
      expect(gm.voice).not.toHaveBeenCalled();
    }
  });
});
