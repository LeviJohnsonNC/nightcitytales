import { describe, expect, it, vi, afterEach } from "vitest";
import { eveningSession, resolveEvening, type EveningGM, type EveningSave } from "../session";
import { openDraft, sealDraft } from "../play.server";
import { planSchema } from "../reader";
import type { EveningStep, EveningPlan } from "@/engine/evening";
import { readEveningAction } from "@/engine/ledger";
const begin = (location = "t10"): EveningSave => ({
  location,
  day: 1,
  minute: 1100,
  seq: 3,
  revision: 0,
  cash: 500,
  state: null,
  requestId: null,
});
const step = (kind: EveningStep["kind"], attrs: Partial<EveningStep> = {}): EveningStep => ({
  kind,
  person: "",
  area: "",
  quantity: 1,
  ceiling: -1,
  words: "",
  quiet: false,
  item: "",
  ...attrs,
});
const plan = (...steps: EveningStep[]): EveningPlan => ({ mode: "act", question: "", steps });
const gm = (p: EveningPlan): EveningGM => ({
  read: vi.fn(async () =>
    planSchema.parse({
      ...p,
      attempt: p.attempt ?? { purpose: "", subject: "", method: "", conditions: [], remaining: "" },
      steps: p.steps.map((x) => ({
        focus: "",
        sense: "any",
        detail: "",
        task: "none",
        delivery: "none",
        otherwise: "",
        ...x,
      })),
    }),
  ),
  voice: vi.fn(async () => "It's the home team."),
  provenance: () => ({}),
});
const active = begin();
const order = step("order", { item: "beer", quantity: 2, ceiling: 25 });
const request = { text: "Two beers. I can go to twenty-five." };
const quote = async () => {
  const result = await resolveEvening(active, gm(plan(order)), request);
  if (!("pending" in result)) throw Error("Missing confirmation");
  return result.pending;
};
describe("An evening in a Life campaign", () => {
  afterEach(() => vi.unstubAllEnvs());
  it.each(["t10", "g6", "t9"])("starts with only public material in %s", (loc) => {
    const { venue, view } = eveningSession(begin(loc));
    expect(view.history).toEqual([]);
    for (const p of venue.people) {
      expect(JSON.stringify(view)).not.toContain(p.motive);
      expect(JSON.stringify(view)).not.toContain(p.voice);
    }
  });
  it("confirms exactly once without another reading, stores portions, restores and retires the order on a new day", async () => {
    const pending = await quote();
    expect(pending.confirm).toBe("Pay 20 eb");
    const agent = gm(plan(order));
    const receipt = await resolveEvening(active, agent, { approve: pending });
    expect(agent.read).not.toHaveBeenCalled();
    if (!("state" in receipt)) throw Error();
    expect(receipt.cost).toBe(20);
    expect(receipt.summary).not.toMatch(/twenty-five/);
    const reloaded = JSON.parse(JSON.stringify({ ...active, state: receipt.state }));
    expect(eveningSession(reloaded).view.held).toHaveLength(2);
    const tomorrow = eveningSession({ ...reloaded, day: 2 });
    expect(tomorrow.view.held).toHaveLength(0);
    expect(tomorrow.view.history).toHaveLength(1);
  });
  it("does not spend, disclose or confirm over a private cap on a revised quantity", async () => {
    const prior = await quote();
    const model = gm(plan({ ...order, quantity: 3, ceiling: -1 }));
    const changed = await resolveEvening(active, model, { text: "Make that three.", prior });
    expect(changed).toMatchObject({
      pending: { confirm: null, draft: { feedback: expect.stringContaining("Over your limit") } },
    });
    expect(model.read).toHaveBeenCalledWith(expect.objectContaining({ unsent: prior.draft }));
    expect(model.voice).not.toHaveBeenCalled();
  });
  it.each([
    ["GO", "g6/2"],
    ["WRONG", "t10/3"],
  ])("rejects a modified or replayed draft %s", async (prefix, scope) => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "local-test-key");
    const p = await quote();
    const token = await sealDraft("t10/2", p);
    expect(await openDraft("t10/2", token)).toEqual(p);
    await expect(openDraft(scope, token)).rejects.toThrow();
    await expect(openDraft("t10/2", token + prefix)).rejects.toThrow();
  });
  it("refuses an expired preview", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "local-test-key");
    const token = await sealDraft("here", await quote());
    const now = Date.now();
    const spy = vi.spyOn(Date, "now").mockReturnValue(now + 3600_000);
    try {
      await expect(openDraft("here", token)).rejects.toThrow(/expired/);
    } finally {
      spy.mockRestore();
    }
  });
  it("keeps a thought free and a declined offer in hand", async () => {
    const offer = step("offer", { item: "beer", person: "merle" });
    const model = gm({ ...plan(order, offer), mode: "consider" });
    const r = await resolveEvening(active, model, { text: "What if I bought Merle a beer?" });
    expect(r).toMatchObject({ pending: { confirm: null } });
    expect(model.voice).not.toHaveBeenCalled();
    const go = await resolveEvening(active, gm(plan(order, offer)), request);
    if (!("pending" in go)) throw Error();
    expect(go.pending.draft.feedback).not.toContain("passes");
    const done = await resolveEvening(active, gm(plan(order, offer)), { approve: go.pending });
    expect(done).toMatchObject({ state: { held: ["beer", "beer"] } });
  });
  it("preserves the speaker boundary across public speech, private speech, and a return visit", async () => {
    const speak = (person: string, words: string, quiet = false) =>
      step("speak", { person, words, quiet });
    const propose = await resolveEvening(active, gm(plan(speak("merle", "Good game?"))), {
      text: "Ask about the game. Keep my plan secret.",
    });
    if (!("pending" in propose)) throw Error();
    expect(propose.pending.draft.feedback).toContain("Olin");
    const publicTalk = await resolveEvening(active, gm(plan()), { approve: propose.pending });
    if (!("state" in publicTalk)) throw Error();
    const model = gm(plan(speak("olin", "Who won?")));
    const follow = await resolveEvening({ ...active, state: publicTalk.state }, model, {
      text: "Ask Olin.",
    });
    if (!("pending" in follow)) throw Error();
    await resolveEvening({ ...active, state: publicTalk.state }, model, {
      approve: follow.pending,
    });
    const packet = JSON.stringify(vi.mocked(model.voice).mock.calls);
    expect(packet).toContain("Good game?");
    expect(packet).not.toContain("my plan");
    const first = gm(plan(speak("merle", "Psst", true)));
    expect(await resolveEvening(active, first, { text: "Alone?" })).toMatchObject({
      pending: { confirm: null },
    });
    expect(first.voice).not.toHaveBeenCalled();
    const second = gm(plan(step("walk", { area: "booth" }), speak("zuzu", "Unlisted name", true)));
    const pending = await resolveEvening(active, second, { text: "In private." });
    if (!("pending" in pending)) throw Error();
    expect(second.voice).not.toHaveBeenCalled();
    const committed = await resolveEvening(active, second, { approve: pending.pending });
    if (!("state" in committed)) throw Error();
    expect(committed.summary).not.toContain("Unlisted");
    expect(committed.state.witnesses[0]?.heard).toEqual(["zuzu"]);
    const returned = gm(plan(speak("olin", "Hi")));
    const tomorrow = { ...active, day: 2, state: committed.state };
    const greeting = await resolveEvening(tomorrow, returned, { text: "Hi" });
    if (!("pending" in greeting)) throw Error();
    await resolveEvening(tomorrow, returned, { approve: greeting.pending });
    expect(returned.voice).toHaveBeenCalledOnce();
    expect(JSON.stringify(vi.mocked(returned.voice).mock.calls)).not.toContain("Unlisted");
  });
  it("rejects impossible steps atomically without running a speaker", async () => {
    for (const attempt of [
      step("walk", { area: "invented" }),
      step("consume", { item: "food" }),
      step("order", { item: "unlisted" }),
      step("speak", { person: "zuzu", words: "Hi" }),
    ]) {
      const reader = gm(plan(order, attempt));
      const r = await resolveEvening(active, reader, request);
      expect(r).toMatchObject({ pending: { confirm: null } });
      expect(reader.voice).not.toHaveBeenCalled();
    }
  });
  it("stops at midnight without bypassing Life day settlement", async () => {
    const r = await resolveEvening(
      { ...active, minute: 1439 },
      gm(plan(step("wait", { quantity: 1 }))),
      { text: "One minute" },
    );
    expect(r).toMatchObject({ pending: { confirm: null } });
  });
  it("runs a one minute watch precisely", async () => {
    expect(
      await resolveEvening(active, gm(plan(step("wait", { quantity: 1 }))), {
        text: "Wait one minute",
      }),
    ).toMatchObject({ minutes: 1, cost: 0 });
  });
  it("keeps a total ceiling across multiple items", async () => {
    const model = gm(
      plan(step("order", { item: "beer", ceiling: 10 }), step("order", { item: "soda" })),
    );
    expect(await resolveEvening(active, model, request)).toMatchObject({
      pending: { confirm: null, draft: { feedback: expect.stringContaining("Over your limit") } },
    });
  });
  it("reads only actual receipts", () => {
    const e = { eveningRevision: 1, at: "t9", cost: 0, minutes: 1 };
    expect(readEveningAction(e)).toBeNull();
    expect(readEveningAction({ ...e, eveningRequestId: "req" })).toEqual(e);
  });
});
