// Run one reviewed step against a local synthetic save. No database import.
// E=<private-dir> tsx evals/evening/candidate.ts dry|L01 open|follow|repair|approve|skip
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { beginEvening } from "@/engine/evening";
import { eveningVenue } from "@/engine/eveningVenue";
import { eveningModel } from "@/features/life/evening/model.server";
import {
  eveningSession,
  resolveEvening,
  type EveningGM,
  type EveningSave,
  type Pending,
} from "@/features/life/evening/session";
import { charge } from "./budget";

const root = process.env["E"];
assert(root);
const path = root + "/live/";
const cases = readFileSync(root + "/author/cases.json");
assert.equal(
  createHash("sha256").update(cases).digest("hex"),
  "9cac3180915237e2cd2269226cd47579aececff6fbf7a2875facaad10d0cd50c",
);
type Goal = {
  id: string;
  location: string;
  area: string;
  opening: string;
  follow: string;
  repair: string;
  amend: boolean;
  maxMinutes: number;
  maxCost: number;
};
const goals: Goal[] = JSON.parse(cases.toString());
assert.equal(goals.length, 12);
function start(g: Goal): EveningSave {
  const venue = eveningVenue(g.location);
  assert(venue && venue.areas.some((a) => a.id === g.area));
  return {
    location: g.location,
    day: 3,
    minute: 1080,
    cash: 500,
    revision: 1,
    seq: 1,
    seed: g.id,
    requestId: null,
    state: { ...beginEvening(venue, 3), area: g.area },
  };
}
type RecordOfTurn = {
  save: EveningSave;
  pending?: Pending;
  submitted: number;
  action: string;
  input: string;
};
const id = process.argv[2]!;
const action = process.argv[3]!;
function exclusive(file: string, value: unknown) {
  writeFileSync(path + file, JSON.stringify(value, null, 2) + "\n", { mode: 0o600, flag: "wx" });
}
if (id === "dry") {
  for (const g of goals) {
    assert(g.follow && g.repair && g.opening);
    eveningSession(start(g));
  }
  console.log("Verified independent opening states without dispatch.");
} else {
  const g = goals.find((x) => x.id === id);
  assert(g && /^L\d\d$/.test(id));
  const revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  assert.equal(revision, readFileSync(root + "/lock", "utf8").trim());
  execFileSync("git", ["diff", "--quiet", "HEAD", "--", "src", "evals/evening", "vite.config.ts"]);
  const files = readdirSync(path)
    .filter((x) => x.startsWith(id + "-") && x.endsWith(".json"))
    .sort();
  const previous = files.at(-1);
  const prior: RecordOfTurn = previous
    ? JSON.parse(readFileSync(path + previous, "utf8"))
    : { save: start(g), submitted: 0 };
  assert(!existsSync(root + "/STOP"));
  const approving = action === "approve";
  const skip = action === "skip";
  const text =
    action === "open"
      ? g.opening
      : action === "repair"
        ? g.repair
        : action === "follow"
          ? g.follow
          : null;
  if (approving || skip) {
    assert(prior.pending?.confirm && !(g.amend && prior.submitted === 1));
  } else {
    assert(text && (action === "open" ? prior.submitted === 0 : prior.submitted === 1));
    if (g.amend) assert(action === "open" || (prior.pending && action === "repair"));
    if (prior.pending) assert(action === "repair");
  }
  const key = id + "-" + String(files.length + 1);
  const trace: unknown[] = [];
  const calls: string[] = [];
  const file = key + ".json";
  // Reserve the step before dispatch. Even provider errors cannot be retried.
  mkdirSync(path + key + ".started");
  const gm = eveningModel(
    process.env["OPENAI_API_KEY"],
    async (stage) => {
      assert(!existsSync(root + "/STOP"));
      assert(!calls.includes(stage));
      charge(key + "-" + stage, 72);
      calls.push(stage);
    },
    (stage, ms, tokens) => trace.push({ stage, ms, tokens }),
    true,
  );
  const logged: EveningGM = {
    ...gm,
    async read(packet) {
      const reading = await gm.read(packet);
      trace.push({ reading });
      return reading;
    },
    async describe(packet) {
      const experience = await gm.describe!(packet);
      trace.push({ packet, experience });
      return experience;
    },
    async voice(packet) {
      const reply = await gm.voice(packet);
      trace.push({ packet, reply });
      return reply;
    },
  };
  try {
    const before = prior.save;
    const input = text ?? prior.input;
    const result = skip
      ? { pending: prior.pending! }
      : await resolveEvening(
          before,
          logged,
          approving
            ? { approve: prior.pending! }
            : { text: input, ...(prior.pending ? { prior: prior.pending } : {}) },
        );
    const submitted = prior.submitted + Number(!!text);
    const out: RecordOfTurn = { action, submitted, input, save: before };
    if ("pending" in result) out.pending = result.pending;
    else {
      out.save = {
        ...before,
        minute: before.minute + result.minutes,
        cash: before.cash - result.cost,
        revision: before.revision + 1,
        seq: before.seq + 1,
        state: result.state,
      };
      eveningSession(JSON.parse(JSON.stringify(out.save)));
    }
    exclusive(file, { ...out, trace, calls, revision });
    console.log(key, action, calls.join(","), "attempts", readdirSync(root + "/calls").length);
    if ("pending" in result)
      console.log(result.pending.confirm ?? "held", result.pending.draft.feedback);
    else console.log(result.minutes, result.cost, result.state.history.at(-1)?.reply);
  } catch (e) {
    const error = e instanceof Error ? e.message : "error";
    exclusive(key + ".error", { error, calls, trace });
    writeFileSync(root + "/STOP", key, { mode: 0o600, flag: "wx" });
    throw e;
  }
}
