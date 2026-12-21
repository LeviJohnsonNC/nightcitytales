// tsx evals/evening/activities.ts <private-directory> dry|run
// Compile each revision separately. Identical provider settings, isolated
// disposable snapshots. The answer key is never sent to the reader or voice.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, existsSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { advanceClock } from "@/engine/clock";
import type { EveningVenue } from "@/engine/eveningVenue";
import type { EveningGM, EveningSave, Pending } from "@/features/life/evening/session";
import { charge } from "./budget";

type Build = typeof import("@/features/life/evening/session") &
  typeof import("@/features/life/evening/model.server") &
  typeof import("@/engine/eveningVenue") &
  typeof import("@/engine/evening");
type Case = {
  id: string;
  location: string;
  area: string;
  first: string;
  follow: string;
  repair: string;
  wrong?: string;
  settled?: boolean;
  audience: string[];
  minutes: number;
};
const dir = resolve(process.argv[2]!);
const live = process.argv[3] === "run";
assert(live || process.argv[3] === "dry");
const read = (path: string) => readFileSync(resolve(dir, path), "utf8");
const digest = (path: string) => createHash("sha256").update(read(path)).digest("hex");
const inputs = (file: string): Case[] => JSON.parse(read("blind/" + file + ".json"));
const out = resolve(dir, live ? "live" : "dry");
mkdirSync(out, { recursive: true, mode: 0o700 });
const attempts = resolve(dir, "calls");
process.env["E"] = dir;
const stopFile = resolve(dir, "STOP");
let stopped = false;
function stop(reason: string) {
  stopped = true;
  if (!existsSync(stopFile)) writeFileSync(stopFile, reason, { flag: "wx", mode: 0o600 });
}
function saveFile(file: string, data: unknown) {
  writeFileSync(resolve(out, file + ".json"), JSON.stringify(data), { flag: "wx", mode: 0o600 });
}
function consent(p: Pending, c: Case, used: number) {
  const { plan, feedback } = p.draft;
  const total = /([0-9]+) min\. Nothing committed\./.exec(feedback);
  return (
    !!p.confirm &&
    !!total &&
    Number(total[1]) + used <= c.minutes &&
    !plan.attempt?.remaining &&
    !p.draft.missing?.length &&
    !feedback.includes("Observe unknown") &&
    plan.steps.every(
      (step) =>
        !["order", "consume", "offer", "accept", "decline", "place", "shape", "show"].includes(
          step.kind,
        ) &&
        (!["speak", "request", "farewell"].includes(step.kind) || c.audience.includes(step.person)),
    )
  );
}
async function run(build: Build, arm: string, c: Case, v: EveningVenue) {
  const label = arm + "-" + c.id;
  const memory = build.beginEvening(v, 3);
  memory.area = c.area;
  if (c.settled)
    memory.history.push({
      action: c.first,
      reply: c.wrong!,
      minutes: 5,
      cost: 0,
      experience: { area: c.area, day: 3 },
    });
  let pending: Pending | undefined =
    c.wrong && !c.settled
      ? {
          confirm: null,
          provenance: {},
          draft: {
            original: c.first,
            feedback: c.wrong,
            plan: { mode: "clarify", question: c.wrong, steps: [] },
          },
        }
      : undefined;
  let save: EveningSave = {
    location: c.location,
    day: 3,
    minute: 1080,
    cash: 500,
    revision: 1,
    seq: 1,
    state: memory,
    seed: c.id,
    requestId: null,
  };
  for (let i = 0; i < (c.wrong ? 1 : 2); i++) {
    if (stopped || existsSync(stopFile)) return;
    const file = label + "-" + (i + 1);
    const path = c.wrong ? "controlled" : !i ? "opening" : pending ? "repair" : "follow";
    const text = path === "opening" ? c.first : path === "follow" ? c.follow : c.repair;
    const timings: unknown[] = [];
    const trace: Record<string, unknown> = { path, text, before: save, timings };
    const gm = live
      ? build.eveningModel(
          process.env["OPENAI_API_KEY"],
          async (stage) => {
            if (stopped || existsSync(stopFile)) throw Error("Stopped");
            charge(file + "-" + stage);
          },
          (stage, ms, tokens) => timings.push({ stage, ms, tokens }),
        )
      : null;
    const recorder: EveningGM = {
      async read(packet) {
        const reading = gm
          ? await gm.read(packet)
          : { mode: "clarify" as const, question: "Dry run", steps: [] };
        trace["reading"] = reading;
        return reading;
      },
      async voice(packet) {
        const answer = await gm!.voice(packet);
        trace["answer"] = answer;
        return answer;
      },
      ...(gm?.describe
        ? {
            describe: async (packet: Parameters<NonNullable<EveningGM["describe"]>>[0]) => {
              const answer = await gm.describe!(packet);
              trace["answer"] = answer;
              return answer;
            },
          }
        : {}),
      provenance: () => gm?.provenance() ?? null,
    };
    const before = JSON.stringify(save);
    const start = Date.now();
    try {
      let result = await build.resolveEvening(
        save,
        recorder,
        { text, ...(pending ? { prior: pending } : {}) },
        v,
      );
      if ("pending" in result && result.pending.confirm) {
        const accept = consent(result.pending, c, save.minute - 1080);
        trace["review"] = {
          label: result.pending.confirm,
          text: result.pending.draft.feedback,
          accept,
        };
        if (accept)
          result = await build.resolveEvening(save, recorder, { approve: result.pending }, v);
      }
      assert.equal(JSON.stringify(save), before);
      if ("pending" in result) {
        pending = result.pending;
        trace["hold"] = pending.draft.feedback;
      } else {
        pending = undefined;
        const state = result.state;
        save = {
          ...save,
          ...advanceClock(save, result.minutes),
          revision: save.revision + 1,
          seq: save.seq + 1,
          cash: save.cash - result.cost,
          state,
        };
        trace["receipt"] = {
          minutes: result.minutes,
          cost: result.cost,
          reply: state.history.at(-1)!.reply,
          area: state.area,
          exchange:
            state.witnesses.length >
            build.eveningSession(trace["before"] as EveningSave, v).memory.witnesses.length
              ? state.witnesses.at(-1)
              : undefined,
        };
        assert.deepEqual(
          build.eveningSession(JSON.parse(JSON.stringify(save)), v).view,
          build.eveningSession(save, v).view,
        );
        if (
          result.cost ||
          state.held.length ||
          state.moment?.objects.length ||
          save.day !== 3 ||
          (arm === "candidate" &&
            c.settled &&
            (result.minutes || state.area !== c.area || state.witnesses.length))
        )
          stop("Inspect effect " + file);
      }
      trace["after"] = save;
    } catch (e) {
      const category =
        e instanceof Error && /^(OpenAI|The GM|This app|The configured)/.test(e.message)
          ? e.message
          : "Unexpected evaluator failure";
      trace["error"] = category;
      const failures = readdirSync(out).filter(
        (f) => f.endsWith(".json") && JSON.parse(read("live/" + f)).error,
      );
      if (
        failures.length ||
        category.startsWith("Unexpected") ||
        !category.startsWith("The GM could not finish")
      )
        stop(file + " " + category);
      return;
    } finally {
      trace["elapsed"] = Date.now() - start;
      trace["provider"] = recorder.provenance();
      saveFile(file, trace);
      console.log(
        file,
        path,
        trace["error"] ?? (pending ? "pending" : "settled"),
        Date.now() - start,
      );
    }
  }
}
async function main() {
  assert.equal(
    digest("blind/SHA256SUMS"),
    "4225c1f0be2b3a0066a91907563f62cb43e9b98d04d291c719b2635b8ba4459e",
  );
  for (const line of read("blind/SHA256SUMS").trim().split("\n")) {
    const [key, name] = line.split(/\s+/);
    assert.equal(digest("blind/" + name), key);
  }
  assert(!existsSync(stopFile) && readdirSync(out).length === 0);
  assert.equal(
    digest("base.mjs"),
    "7bd620550a62cd8c64fcd173fb4baf5f0cc66006c4e86615b64ac17b7e86dc85",
  );
  assert.equal(
    digest("candidate.mjs"),
    "17cf90f2b0a9b31db105cf09dae7836dee623381c5b971c21b3fcd256aaaae34",
  );
  if (live)
    assert(
      process.env["OPENAI_API_KEY"] &&
        !existsSync(attempts) &&
        readdirSync(resolve(dir, "dry")).length === 108,
    );
  const bank = [...inputs("abc"), ...inputs("x")];
  const repairs = inputs("repairs");
  assert.equal(bank.length, 24);
  assert.equal(repairs.length, 12);
  const base: Build = await import(pathToFileURL(resolve(dir, "base.mjs")).href);
  const candidate: Build = await import(pathToFileURL(resolve(dir, "candidate.mjs")).href);
  const fourth: EveningVenue = JSON.parse(read("blind/x4.json"));
  const queue = bank.flatMap((c, i) =>
    (i % 2 ? ["candidate", "base"] : ["base", "candidate"]).map((arm) => ({ arm, c })),
  );
  queue.push(...repairs.map((c) => ({ arm: "candidate", c })));
  async function worker() {
    while (queue.length && !stopped && !existsSync(stopFile)) {
      const { arm, c } = queue.shift()!;
      const build = arm === "base" ? base : candidate;
      const v = c.location === fourth.location ? fourth : build.eveningVenue(c.location)!;
      assert(v.areas.some((a) => a.id === c.area));
      await run(build, arm, c, v);
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log(
    "Rows",
    readdirSync(out).length,
    "Attempts",
    existsSync(attempts) ? readdirSync(attempts).length : 0,
  );
  if (stopped || existsSync(stopFile)) process.exitCode = 1;
}
void main();
