import { describe, expect, it, vi } from "vitest";
import { beginEvening, type EveningPlan, type EveningStep } from "@/engine/evening";
import { eveningVenue } from "@/engine/eveningVenue";
import { eveningSession, resolveEvening, type EveningGM, type EveningSave } from "../session";

function visit(location = "g6", area = "alcove") {
  const memory = beginEvening(eveningVenue(location)!, 8);
  memory.area = area;
  const save: EveningSave = {
    day: 8,
    minute: 1050,
    cash: 44,
    revision: 1,
    seq: 10,
    state: memory,
    requestId: null,
    location,
  };
  return { save, memory };
}
const step = (
  kind: EveningStep["kind"],
  detail: string,
  more: Partial<EveningStep> = {},
): EveningStep => ({
  kind,
  detail,
  words: "",
  quantity: 1,
  ceiling: -1,
  quiet: false,
  item: "",
  person: "",
  area: "",
  ...more,
});
function model(steps: EveningStep[], line = "The edges of the lights blur into the window.") {
  const plan: EveningPlan = {
    mode: "act",
    steps,
    question: "",
    attempt: { conditions: [], purpose: "quiet company", subject: "", method: "", remaining: "" },
  };
  return {
    read: vi.fn(async () => plan),
    voice: vi.fn(async () => "The shutters rattle when it's windy."),
    describe: vi.fn<NonNullable<EveningGM["describe"]>>(async () => ({ status: "resolved", line })),
    provenance: () => null,
  };
}

describe("A local experience belongs to the player", () => {
  it("keeps the silent attempt when the intended recipient cannot see it", async () => {
    const v = structuredClone(eveningVenue("g6")!);
    v.people.find((p) => p.id === "lenora")!.canSee = false;
    const { save } = visit();
    const gm = model([step("gesture", "small wave", { person: "lenora" }), step("wait", "")]);
    const result = await resolveEvening(save, gm, { text: "A small wave" }, v);
    expect(result).toMatchObject({
      minutes: 1,
      state: { witnesses: [], history: [{ reply: expect.stringContaining("isn’t looking") }] },
    });
    expect(gm.describe).not.toHaveBeenCalled();
  });

  it("preserves silent attention, then clarifies the same paid time across reload", async () => {
    const { save, memory } = visit();
    memory.moment!.partner = "lenora";
    const text =
      "I sit at the far end of the seat, looking out the window for five minutes in companionable silence.";
    const gm = model([step("pastime", "watch the window", { quantity: 5 })]);
    const out = await resolveEvening(save, gm, { text });
    if (!("state" in out)) throw Error("No activity");
    expect(gm.describe.mock.calls[0]![0]).toMatchObject({
      request: text,
      actions: [{ partner: "", minutes: 5 }],
    });
    expect(JSON.stringify(gm.describe.mock.calls)).not.toMatch(/father|lapel|Grease|voice|motive/);
    expect(out.state.history.at(-1)!.reply).toContain("lights blur");
    expect(out.state.witnesses).toEqual([]);
    expect(out.summary).not.toMatch(/Lenora|companionable/);
    const reloaded = { ...save, minute: 1055, state: JSON.parse(JSON.stringify(out.state)) };
    const clarify = model(
      [step("recall", "only the reflection")],
      "Only the reflection trembled against the glass.",
    );
    const repair = await resolveEvening(reloaded, clarify, {
      text: "I meant only the reflection.",
    });
    expect(repair).toMatchObject({ minutes: 0, cost: 0, state: { witnesses: [], area: "alcove" } });
    expect(clarify.describe.mock.calls[0]![0].preceding?.reply).toContain("lights blur");
    expect(eveningSession(reloaded).view.history).toHaveLength(1);
    expect(
      await resolveEvening({ ...reloaded, day: 9 }, clarify, { text: "only the reflection" }),
    ).toHaveProperty("pending.confirm", null);
    expect(clarify.describe).toHaveBeenCalledTimes(1);
  });

  it("checks the whole walk and activity before describing anything and charges it once", async () => {
    const { save } = visit("g6", "bar");
    const gm = model(
      [step("walk", "", { area: "floor" }), step("pastime", "move off beat", { quantity: 5 })],
      "The floor dips as you plant a foot between beats.",
    );
    const out = await resolveEvening(save, gm, { text: "I head over and move off beat" });
    if (!("pending" in out)) throw Error("Missing total");
    expect(out.pending.draft.feedback).toContain("total 10 min");
    expect(gm.describe).not.toHaveBeenCalled();
    const done = await resolveEvening(save, gm, { approve: out.pending });
    expect(done).toMatchObject({ minutes: 10, state: { area: "floor" } });
    expect(gm.describe.mock.calls[0]![0].where).toBe("Dance floor");
    expect(gm.read).toHaveBeenCalledTimes(1);
    expect(eveningSession(save).view.history).toEqual([]);
  });

  it("uses an authorized sightline once and refuses the wrong sense", async () => {
    const { save } = visit("t10", "booth");
    const gm = model(
      [step("notice", "watch the turn", { focus: "bend", sense: "sight" })],
      "A bent knee straightens just beyond the stripe.",
    );
    expect(await resolveEvening(save, gm, { text: "I watch the turn" })).toMatchObject({
      minutes: 0,
    });
    expect(gm.describe.mock.calls[0]![0].actions[0]!.evidence).toContain("white tape");
    expect(JSON.stringify(gm.describe.mock.calls)).not.toMatch(/silver ink|motive/);
    const blocked = model([step("notice", "hear the turn", { focus: "bend", sense: "sound" })]);
    expect(await resolveEvening(save, blocked, { text: "I hear the turn" })).toHaveProperty(
      "pending.confirm",
      null,
    );
    expect(blocked.describe).not.toHaveBeenCalled();
  });

  it("passes only an active local partner, without echoing a motif twice", async () => {
    const { memory, save } = visit("t9", "stoop");
    memory.moment!.partner = "harlan";
    const gm = model(
      [step("pastime", "hum low", { person: "harlan", sense: "sound", focus: "bell_tune" })],
      "Your low note fills the gap under the brass.",
    );
    const out = await resolveEvening(save, gm, { text: "I hum low" });
    expect(gm.describe.mock.calls[0]![0].actions[0]!.partner).toContain("Harlan");
    expect(out).toMatchObject({
      state: { history: [{ reply: "Your low note fills the gap under the brass." }] },
    });
    memory.moment!.partner = undefined;
    await resolveEvening(save, gm, { text: "I hum low" });
    expect(gm.describe.mock.calls[1]![0].actions[0]!.partner).toBe("");
  });

  it.each([
    "He hands you a token.",
    "You paid 20 eb.",
    "You carry out the movement.",
    "She agrees to help.",
    "“My secret.”",
  ])("keeps %s out of the save", async (line) => {
    const { save } = visit();
    const gm = model([step("notice", "look out")], line);
    expect(await resolveEvening(save, gm, { text: "look out" })).toHaveProperty(
      "pending.confirm",
      null,
    );
    expect(eveningSession(save).view.history).toEqual([]);
  });
  it("a question can never be treated as a closing remark to skip an answer", async () => {
    const { save } = visit("t10", "bar");
    const gm = model([
      step("farewell", "", { person: "merle", words: "Can you wait?" }),
      step("walk", "", { area: "booth" }),
    ]);
    expect(await resolveEvening(save, gm, { text: "Can you wait?" })).toHaveProperty(
      "pending.confirm",
      null,
    );
    expect(gm.voice).not.toHaveBeenCalled();
  });

  it("keeps a shared early reply beyond eight turns but excludes a private one", async () => {
    const { memory, save } = visit("t10", "bar");
    memory.witnesses.push({ to: "merle", heard: ["merle"], words: "secret", answer: "private" });
    for (let i = 0; i < 10; i++)
      memory.witnesses.push({
        to: "olin",
        heard: ["olin", "merle"],
        words: "question " + i,
        answer: "answer " + i,
      });
    const gm = {
      ...model([step("speak", "", { person: "olin", delivery: "quoted", words: "Again?" })]),
      enhanced: true,
    };
    const preview = await resolveEvening(save, gm, { text: "“Again?”" });
    if (!("pending" in preview)) throw Error("Missing audience");
    const out = await resolveEvening(save, gm, { approve: preview.pending });
    if (!("state" in out)) throw Error("No conversation");
    const heard = JSON.stringify(gm.voice.mock.calls);
    expect(heard).toContain("answer 0");
    expect(heard).not.toContain("secret");
    const next = { ...save, state: out.state, minute: save.minute + out.minutes };
    expect(await resolveEvening(next, gm, { text: "“Again?”" })).toMatchObject({ minutes: 0 });
    expect(
      await resolveEvening({ ...next, minute: next.minute + 1 }, gm, { text: "“Again?”" }),
    ).toHaveProperty("pending.confirm", "Say it");
  });
});
