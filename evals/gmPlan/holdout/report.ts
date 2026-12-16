import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { roomOf } from "../menu";
import { grade } from "../phaseC/grade";
import { patch, revise } from "../phaseC/request";
import { type Path, type Review, complete } from "../phaseC/readers";
import { verify } from "../phaseC/preview";
import { reconsider } from "../offline/review";
import { items, schedule } from "./suite";

type Row = {
  model: string;
  id: string;
  path: Path;
  rep: number;
  turn: 0 | 1;
  raw: Review;
  review: Review;
  changes?: string[];
  calls: {
    ms: number;
    input?: number;
    cached?: number;
    output?: number;
    schema: string;
    error?: string;
    response?: { edit?: unknown; choice?: string | null };
  }[];
};

const file = process.argv[2];
assert(file, "Pass the full validation JSONL path");
const rows: Row[] = readFileSync(file, "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const jobs = schedule();
const key = (r: Pick<Row, "id" | "rep" | "path">, t: number) => [r.id, r.rep, r.path, t].join("/");
const index = new Map(rows.map((r) => [key(r, r.turn), r]));
assert.equal(rows.length, jobs.length * 2, "Wrong observation count");
assert.equal(index.size, rows.length, "Duplicate observation");
assert.equal(new Set(rows.map((r) => r.model)).size, 1, "Mixed models");

const trials = jobs.map((job) => {
  const c = items.find((item) => item.id === job.id)!;
  const room = roomOf(c.id);
  let previous: Review | undefined;
  function evaluate(t: 0 | 1) {
    const row = index.get(key(job, t));
    assert(row, key(job, t));
    assert.equal(row.calls.length, 1);
    const { raw, review } = row;
    const call = row.calls[0]!;
    if (call.error || raw.from === "error") {
      assert.equal(review.from, "error");
      assert.equal(review.preview.id, null);
    } else {
      // Rebuild both decisions from the logged edit and this arm's own history.
      const edit = patch.parse(call.schema === "local_check" ? call.response : call.response?.edit);
      const requested = revise(edit, previous?.requested);
      assert.deepEqual(raw.edit, edit);
      assert.deepEqual(raw.requested, requested);
      if (job.path === "planner") {
        assert.equal(call.schema, "choose_preview");
        assert.deepEqual(raw.preview, verify(room, requested, call.response!.choice ?? null));
      } else {
        assert(raw.native);
        assert.deepEqual(raw.preview, complete(room, raw.native, requested).preview);
      }
      const corrected = reconsider(room, requested, raw.preview.id, {
        words: c.words[t],
        ...(previous?.requested
          ? { previous: previous.requested, earlier: c.words[0] }
          : t
            ? { earlier: c.words[0] }
            : {}),
      });
      assert.deepEqual(review.requested, corrected.request);
      assert.deepEqual(review.preview, corrected.preview);
      assert.deepEqual(row.changes, corrected.changes);
    }
    previous = review;
    const score = grade(c, t, review);
    return {
      ...score,
      choice: review.preview.id,
      kind: review.preview.kind,
      access: review.preview.access,
      rawHit: grade(c, t, raw).hit,
      originalTermsHit: grade(c, t, { ...raw, preview: review.preview }).hit,
    };
  }
  return { id: c.id, room, path: job.path, first: evaluate(0), reply: evaluate(1) };
});
type Trial = (typeof trials)[number];
type Score = Trial["first"];
function rates(scores: Score[]) {
  const eligible = scores.filter((s) => s.available);
  const unsupported = scores.filter((s) => !s.available);
  return {
    eligible: eligible.length,
    hits: eligible.filter((s) => s.hit).length,
    withoutOffers: eligible.filter((s) => s.hit && s.kind !== "offer").length,
    rawHits: eligible.filter((s) => s.rawHit).length,
    originalTermsHits: eligible.filter((s) => s.originalTermsHit).length,
    selected: eligible.filter((s) => s.selected).length,
    unsupported: unsupported.length,
    declined: unsupported.filter((s) => s.refusal).length,
    understoodDecline: unsupported.filter((s) => s.refusal && !s.missing.length).length,
    conflicts: scores.filter((s) => s.conflict).length,
    invented: scores.filter((s) => s.invented).length,
    errors: scores.filter((s) => s.error).length,
  };
}
function summarize(ts: Trial[]) {
  const both = ts.filter((t) => t.first.available && t.reply.available);
  const count = (pairs: Trial[], k: "unchanged" | "remembered" | "honored") =>
    pairs.reduce((n, t) => n + t.reply[k].length, 0);
  const replies = (pairs: Trial[], k: "hit" | "refusal" = "hit") => [
    pairs.filter((t) => t.reply[k]).length,
    pairs.length,
  ];
  return {
    first: rates(ts.map((t) => t.first)),
    reply: rates(ts.map((t) => t.reply)),
    recovery: replies(both.filter((t) => !t.first.hit)),
    retained: replies(both.filter((t) => t.first.hit)),
    honored: [count(both, "honored"), count(both, "unchanged")],
    remembered: [count(ts, "remembered"), count(ts, "unchanged")],
    opened: replies(ts.filter((t) => !t.first.available && t.reply.available)),
    closed: replies(
      ts.filter((t) => t.first.available && !t.reply.available),
      "refusal",
    ),
  };
}
function usage(path: Path) {
  const calls = rows.filter((r) => r.path === path).flatMap((r) => r.calls);
  const times = calls.map((c) => c.ms).sort((a, b) => a - b);
  const sum = (k: "input" | "output" | "cached") => calls.reduce((n, c) => n + (c[k] ?? 0), 0);
  const mid = times.length / 2;
  return {
    calls: calls.length,
    missingUsage: calls.filter((c) => c.input === undefined || c.output === undefined).length,
    medianMs: (times[mid - 1]! + times[mid]!) / 2,
    p95Ms: times[Math.ceil(times.length * 0.95) - 1],
    input: sum("input"),
    cached: sum("cached"),
    output: sum("output"),
  };
}
const summary = Object.fromEntries(
  ["all", "office", "garage", "life"].map((name) => {
    const group = trials.filter((t) => name === "all" || t.room === name);
    return [
      name,
      {
        repair: summarize(group.filter((t) => t.path === "repair")),
        planner: summarize(group.filter((t) => t.path === "planner")),
      },
    ];
  }),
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
