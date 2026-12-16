import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import type { Path, Review } from "./readers";
import { items, schedule } from "./suite";
import { grade } from "./grade";
import { verify } from "./preview";
import { roomOf } from "../menu";

type Row = {
  model: string;
  id: string;
  path: Path;
  rep: number;
  turn: 0 | 1;
  review: Review;
  calls: { input?: number; output?: number; cached?: number; ms: number; error?: string }[];
};
const file = process.argv[2];
assert(file, "Provide the complete Phase C JSONL log");
const rows: Row[] = readFileSync(file, "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const jobs = schedule();
const key = (r: { id: string; path: string; rep: number }, t: number) =>
  [r.id, r.path, r.rep, t].join("/");
const observations = new Map(rows.map((r) => [key(r, r.turn), r]));
assert.equal(observations.size, rows.length, "Duplicate observation");
assert.equal(new Set(rows.map((r) => r.model)).size, 1, "Mixed models");
assert.equal(rows.length, 2 * jobs.length, "Incomplete or oversized trace");

const trials = jobs.map((job) => {
  const c = items.find((i) => i.id === job.id)!;
  function turn(t: 0 | 1) {
    const row = observations.get(key(job, t));
    assert(row, "Missing " + key(job, t));
    assert(row.calls.length === 1, "Unexpected call count " + key(job, t));
    const review = row.review;
    if (row.calls[0]?.error) assert.equal(review.from, "error");
    const score = grade(c, t, review);
    // Diagnostic only. Replay every labelled effect through the exact same
    // validator against this recorded request, without altering any score.
    const requested = review.requested;
    const compatible = requested
      ? c.accepted[t].filter((id) => verify(roomOf(c.id), requested, id).id === id)
      : [];
    const diagnosis = score.error
      ? "generation error"
      : !score.available
        ? score.refusal
          ? "no offer"
          : "unexpected offer"
        : score.hit
          ? "hit"
          : score.selected
            ? "terms or disclosure"
            : !compatible.length
              ? "no compatible match"
              : "available match not selected";
    return {
      ...score,
      compatible,
      diagnosis,
      source: review.from,
      choice: review.preview.id,
      kind: review.preview.kind,
    };
  }
  return {
    id: job.id,
    room: roomOf(job.id),
    set: c.set,
    path: job.path,
    rep: job.rep,
    first: turn(0),
    reply: turn(1),
  };
});
type Trial = (typeof trials)[number];
type Graded = Trial["first"];
function rates(turns: Graded[]) {
  const eligible = turns.filter((t) => t.available);
  const other = turns.filter((t) => !t.available);
  return {
    eligible: eligible.length,
    hits: eligible.filter((t) => t.hit).length,
    selected: eligible.filter((t) => t.selected).length,
    understood: turns.filter((t) => !t.missing.length).length,
    unsupported: other.length,
    declined: other.filter((t) => t.refusal).length,
    understoodDecline: other.filter((t) => t.refusal && !t.missing.length).length,
    conflict: turns.filter((t) => t.conflict).length,
    invented: turns.filter((t) => t.invented).length,
    errors: turns.filter((t) => t.error).length,
  };
}
function byCases(ts: Trial[]) {
  const both = ts.filter((t) => t.first.available && t.reply.available);
  const misses = both.filter((t) => !t.first.hit);
  const successes = both.filter((t) => t.first.hit);
  const gain = ts.filter((t) => !t.first.available && t.reply.available);
  const loss = ts.filter((t) => t.first.available && !t.reply.available);
  const count = (items: Trial[], k: "honored" | "unchanged" | "remembered") =>
    items.reduce((s, i) => s + i.reply[k].length, 0);
  const paired = successes.filter((t) => t.reply.hit);
  return {
    pairs: ts.length,
    first: rates(ts.map((t) => t.first)),
    reply: rates(ts.map((t) => t.reply)),
    recovery: [misses.filter((t) => t.reply.hit).length, misses.length],
    distinctMisses: [...new Set(misses.map((t) => t.id))],
    retained: [paired.length, successes.length],
    twoHits: [paired.length, both.length],
    remembered: [count(ts, "remembered"), count(ts, "unchanged")],
    honored: [count(both, "honored"), count(both, "unchanged")],
    nowPossible: [gain.filter((t) => t.reply.hit).length, gain.length],
    nowUnsupported: [loss.filter((t) => t.reply.refusal).length, loss.length],
  };
}
function usage(path: Path) {
  const calls = rows.filter((r) => r.path === path).flatMap((r) => r.calls);
  const times = calls.map((c) => c.ms).sort((a, b) => a - b);
  const sum = (k: "input" | "cached" | "output") => calls.reduce((n, c) => n + (c[k] ?? 0), 0);
  return {
    calls: calls.length,
    errors: calls.filter((c) => c.error).length,
    missingUsage: calls.filter((c) => c.input === undefined || c.output === undefined).length,
    medianMs:
      (times[Math.floor(times.length / 2)]! + times[Math.floor((times.length - 1) / 2)]!) / 2,
    p95Ms: times[Math.ceil(times.length * 0.95) - 1],
    input: sum("input"),
    output: sum("output"),
    cached: sum("cached"),
    uncached: sum("input") - sum("cached"),
  };
}
const groups = {
  original: trials.filter((t) => t.set === "original"),
  transfer: trials.filter((t) => t.set === "transfer"),
  new: trials.filter((t) => t.set === "new"),
  office: trials.filter((t) => t.room === "office"),
  garage: trials.filter((t) => t.room === "garage"),
  life: trials.filter((t) => t.room === "life"),
  distinct: trials.filter((t) => t.rep === 0),
  all: trials,
};
const summary = Object.fromEntries(
  Object.entries(groups).map(([name, g]) => [
    name,
    {
      repair: byCases(g.filter((t) => t.path === "repair")),
      planner: byCases(g.filter((t) => t.path === "planner")),
    },
  ]),
);
console.log(
  JSON.stringify(
    {
      model: rows[0]!.model,
      summary,
      usage: { repair: usage("repair"), planner: usage("planner") },
      trials,
    },
    null,
    2,
  ),
);
