/**
 * Private, no-provider Gate 1 runner. Keep the first observations and the
 * interpretations in separate inputs. No supplied voice is an inferred fact.
 * tsx evals/evening/offline.ts <private gate dir> <original archive dir>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { advanceClock } from "@/engine/clock";
import { beginEvening, type EveningPlan, type EveningMemory } from "@/engine/evening";
import type { EveningVenue } from "@/engine/eveningVenue";
import {
  eveningSession,
  resolveEvening,
  type EveningGM,
  type EveningSave,
  type Pending,
} from "@/features/life/evening/session";
import { planSchema } from "@/features/life/evening/reader";

type Input = { text: string; plan: EveningPlan; voice?: string; approve?: boolean };
type Case = {
  id: string;
  venue: EveningVenue;
  memory?: Partial<EveningMemory>;
  save?: Partial<EveningSave>;
  turns: Input[];
};
type Original = {
  id: string;
  turn: number;
  text: string;
  game: { save: EveningSave; pending?: Pending };
};
const root = process.argv[2]!;
const archive = process.argv[3]!;
const read = (path: string) => readFileSync(path, "utf8");
const output = (file: string, data: unknown) =>
  writeFileSync(join(root, file), JSON.stringify(data, null, 2) + "\n", {
    mode: 0o600,
    flag: "wx",
  });
const start = (location: string): EveningSave => ({
  location,
  day: 3,
  minute: 1080,
  cash: 500,
  revision: 0,
  seq: 0,
  requestId: null,
  state: null,
});
function gm(plan: EveningPlan, voice: string | undefined): EveningGM {
  return {
    read: async () => structuredClone(plan),
    voice: async () => voice ?? "",
    provenance: () => ({ source: "supplied" }),
  };
}
async function controls(counterfactual = false) {
  const cases = JSON.parse(read(join(root, "transfer/encoded.json"))) as Case[];
  const inputs = JSON.parse(read(join(root, "blind/input.json"))) as {
    id: string;
    messages: string[];
  }[];
  assert.equal(cases.length, 36);
  assert.equal(new Set(cases.map((c) => c.id)).size, 36);
  const traces = [];
  for (const c of cases) {
    assert.deepEqual(
      c.turns.map((t) => t.text),
      inputs.find((x) => x.id === c.id)?.messages,
    );
    const save = { ...start(c.venue.location), ...c.save };
    save.state = { ...beginEvening(c.venue, save.day), ...c.memory };
    let prior: Pending | undefined;
    const actions = [];
    for (const t of c.turns) {
      const plan = planSchema.parse({
        ...t.plan,
        steps: t.plan.steps.map((s) => ({
          sense: "any",
          focus: "",
          delivery: "none",
          task: "none",
          detail: "",
          otherwise: "",
          ...s,
        })),
      });
      const before = JSON.stringify(save);
      const model = gm(plan, t.voice);
      let result = await resolveEvening(
        save,
        model,
        { text: t.text, ...(prior ? { prior } : {}) },
        c.venue,
      );
      // An isolated diagnostic fork. Never modify the scored traces,
      // import the application server or assume a person would consent.
      let simulatedApproval: string | undefined;
      if ((counterfactual || t.approve) && "pending" in result && result.pending.confirm) {
        if (counterfactual) simulatedApproval = result.pending.draft.feedback;
        result = await resolveEvening(save, model, { approve: result.pending }, c.venue);
      }
      assert.equal(JSON.stringify(save), before);
      if ("pending" in result) prior = result.pending;
      else {
        prior = undefined;
        Object.assign(save, {
          ...advanceClock(save, result.minutes),
          state: structuredClone(result.state),
          cash: save.cash - result.cost,
          revision: save.revision + 1,
          seq: save.seq + 1,
        });
      }
      const reload = eveningSession(JSON.parse(JSON.stringify(save)), c.venue);
      assert.deepEqual(reload.view, eveningSession(save, c.venue).view);
      actions.push({
        input: t.text,
        simulatedApproval,
        preview: prior?.draft.feedback,
        confirm: prior?.confirm,
        committed: !prior,
        reply: prior ? undefined : reload.view.history.at(-1),
        voiceProvided: t.voice,
        saved: structuredClone(save),
      });
    }
    traces.push({ id: c.id, actions });
  }
  output(counterfactual ? "counterfactual.json" : "controls.json", traces);
  console.log("Life", traces.length, "turns", traces.flatMap((x) => x.actions).length);
}
async function compare() {
  const inferred = JSON.parse(read(join(root, "audit/reconstructed.json"))) as Record<
    string,
    EveningPlan
  >;
  const ids = [
    ...JSON.parse(read(join(archive, "blind/goals.json"))).map((g: { id: string }) => g.id),
    ...Array.from({ length: 6 }, (_, i) => "night" + (i + 1)),
  ];
  const audit = [];
  for (const id of ids) {
    const rows = read(join(archive, "live", id + ".jsonl"))
      .trim()
      .split("\n")
      .map((s) => JSON.parse(s) as Original);
    for (const [i, row] of rows.entries()) {
      const approval = row.text === "confirm";
      const index = i - Number(approval);
      const original = rows[index]!;
      const before = rows[index - 1]?.game;
      const save = before?.save ?? start(row.game.save.location);
      const key = id + ":" + row.turn;
      const plan = original.game.pending?.draft.plan ?? inferred[key];
      assert(plan);
      const state = row.game.save.state as EveningMemory | null;
      const previous = save.state as EveningMemory | null;
      const answer =
        state && state.witnesses.length > (previous?.witnesses.length ?? 0)
          ? state.witnesses.at(-1)?.answer
          : undefined;
      const model = gm(plan, answer);
      const prev = JSON.stringify(save);
      let result = await resolveEvening(save, model, {
        text: original.text,
        ...(before?.pending ? { prior: before.pending } : {}),
      });
      let sameConsent = false;
      if (
        approval &&
        "pending" in result &&
        result.pending.confirm &&
        result.pending.confirm === original.game.pending?.confirm &&
        result.pending.draft.feedback === original.game.pending.draft.feedback
      ) {
        sameConsent = true;
        result = await resolveEvening(save, model, { approve: result.pending });
      }
      assert.equal(before ? JSON.stringify(before.save) : JSON.stringify(save), prev);
      const outcome = result;
      const now = "state" in outcome;
      const was = row.game.save.revision !== save.revision;
      const currency = now ? outcome.cost : 0;
      const elapsed = now ? outcome.minutes : 0;
      const actual = row.game.save;
      const equalEffects =
        currency === save.cash - actual.cash &&
        elapsed === actual.minute - save.minute &&
        (!now ||
          (outcome.state.area === state?.area &&
            JSON.stringify(outcome.state.held) === JSON.stringify(state?.held)));
      audit.push({
        key,
        source: approval ? "approval" : original.game.pending ? "recorded" : "reconstructed",
        priorCommit: was,
        nowCommit: now,
        sameConsent,
        elapsed,
        currency,
        equalEffects,
        response: now ? outcome.state.history.at(-1)?.reply : outcome.pending.draft.feedback,
        original: was ? state?.history.at(-1)?.reply : row.game.pending?.draft.feedback,
      });
    }
  }
  assert.equal(audit.length, 162);
  assert.equal(audit.filter((x) => x.source === "reconstructed").length, 29);
  output("archive-replay.json", audit);
  console.log(
    "Archive",
    audit.length,
    "approval terms matched",
    audit.filter((x) => x.sameConsent).length,
  );
}
async function main() {
  assert(root && archive);
  if (process.argv[4] === "counterfactual") return controls(true);
  if (process.argv[4] !== "archive") await controls();
  if (process.argv[4] !== "controls") await compare();
}
void main();
