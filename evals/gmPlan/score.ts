import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { regression, transfer, cases, type Pair } from "./cases";
import { ceiling } from "./ceiling";
import type { Arm, Reading } from "./compare";
import { menus, roomOf } from "./menu";

type Row = {
  id: string;
  model: string;
  arm: Arm;
  rep: number;
  turn: 0 | 1;
  calls: { ms: number; input?: number; output?: number; cached?: number; error?: string }[];
  review: Reading;
};

const input = process.argv[2];
assert(input, "Pass the path to a complete paired JSONL run");
const rows: Row[] = readFileSync(input, "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const key = (id: string, arm: Arm, rep: number, turn: number) => [id, arm, rep, turn].join("/");
const byKey = new Map(rows.map((r) => [key(r.id, r.arm, r.rep, r.turn), r]));
assert.equal(byKey.size, rows.length, "Duplicate observations");
assert.equal(new Set(rows.map((r) => r.model)).size, 1, "Mixed models");
const table = ceiling();
const arms: Arm[] = ["stock", "match", "plan"];
function classifyTurn(pair: Pair, arm: Arm, rep: number, turn: 0 | 1) {
  const k = key(pair.id, arm, rep, turn);
  const r = byKey.get(k);
  assert(r, "Missing observation " + k);
  const options = pair.accepted[turn];
  const ids = r.review.ids;
  const eligible = options.length > 0;
  const available = ids.filter((id) =>
    menus[roomOf(r.id)].some((c) => c.id === id && c.access !== "blocked"),
  );
  const hit = available.some((id) => options.includes(id));
  return {
    eligible,
    hit,
    ids,
    available,
    source: r.review.source,
    rejected: r.review.rejected,
    disposition: r.review.ruling?.disposition,
  };
}
const trials = cases.flatMap((pair) =>
  arms.flatMap((arm) => {
    const reps = arm === "stock" ? (roomOf(pair.id) === "life" ? [] : [0]) : [0, 1, 2];
    return reps.map((rep) => ({
      id: pair.id,
      arm,
      rep,
      first: classifyTurn(pair, arm, rep, 0),
      reply: classifyTurn(pair, arm, rep, 1),
    }));
  }),
);
assert.equal(rows.length, 2 * trials.length, "Unexpected observations");
type Trial = (typeof trials)[number];
function group(items: Trial[]) {
  const first = items.map((t) => t.first),
    reply = items.map((t) => t.reply);
  const both = items.filter((t) => t.first.eligible && t.reply.eligible);
  const misses = both.filter((t) => !t.first.hit);
  const hits = both.filter((t) => t.first.hit);
  const all = [...first, ...reply];
  const unsupported = all.filter((t) => !t.eligible);
  return {
    n: items.length,
    first: [first.filter((t) => t.hit).length, first.filter((t) => t.eligible).length],
    reply: [reply.filter((t) => t.hit).length, reply.filter((t) => t.eligible).length],
    recovered: [misses.filter((t) => t.reply.hit).length, misses.length],
    retained: [hits.filter((t) => t.reply.hit).length, hits.length],
    both: [hits.filter((t) => t.reply.hit).length, both.length],
    ineligibleWithOption: [
      unsupported.filter((t) => t.available.length).length,
      unsupported.length,
    ],
    rejected: all.filter((t) => t.rejected).length,
  };
}
const subsets: Record<string, Pair[]> = {
  regression,
  transfer,
  office: regression.slice(0, 10),
  garage: regression.slice(10),
  strict: regression.filter(
    (p, i) => p.id !== "G02" && table[i]?.best && table[i]?.best?.access !== "later",
  ),
  actions: regression.filter((_, i) => table[i]?.best && table[i]?.best?.access !== "fact"),
  life: transfer.filter((p) => roomOf(p.id) === "life"),
  changed: cases.filter(
    (p) =>
      p.accepted[0].length &&
      p.accepted[1].length &&
      !p.accepted[0].some((id) => p.accepted[1].includes(id)),
  ),
  all: cases,
};
const summarize = (set: Trial[]) =>
  Object.fromEntries(arms.map((arm) => [arm, group(set.filter((t) => t.arm === arm))]));
const summary = Object.fromEntries(
  Object.entries(subsets).map(([name, set]) => [
    name,
    summarize(trials.filter((t) => set.some((p) => p.id === t.id))),
  ]),
);
const diagnostic = summarize(trials.filter((t) => !t.rep && roomOf(t.id) !== "life"));
const perCase = Object.fromEntries(
  cases.map((p) => [p.id, summarize(trials.filter((t) => t.id === p.id))]),
);
function usage(arm: Arm) {
  const obs = rows.filter((r) => r.arm === arm),
    calls = obs.flatMap((r) => r.calls);
  const times = calls.map((c) => c.ms).sort((a, b) => a - b);
  const sum = (k: "input" | "output" | "cached") => calls.reduce((n, c) => n + (c[k] ?? 0), 0);
  return {
    readings: obs.length,
    calls: calls.length,
    errors: calls.filter((c) => c.error).length,
    missingUsage: calls.filter((c) => c.input === undefined || c.output === undefined).length,
    input: sum("input"),
    cached: sum("cached"),
    output: sum("output"),
    medianMs:
      (times[Math.floor((times.length - 1) / 2)]! + times[Math.floor(times.length / 2)]!) / 2,
    p95Ms: times[Math.ceil(times.length * 0.95) - 1],
  };
}
const resources = Object.fromEntries(arms.map((arm) => [arm, usage(arm)]));
console.log(
  JSON.stringify(
    { model: rows[0]!.model, resources, summary, diagnostic, perCase, trials },
    null,
    2,
  ),
);
