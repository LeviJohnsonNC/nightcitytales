import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { boards, menus } from "../menu";
import { grade } from "../phaseC/grade";
import { stage } from "./audit";
import { archive, type Sample } from "./archive";
import { recorded } from "./plan";
import { review } from "./review";
import { examples } from "./examples";

function compare(r: Sample) {
  const plan = recorded(r.choice, r.edit, r.previous);
  const ruling = review(r.room, plan);
  assert.deepEqual(review(r.room, plan), ruling);
  // No relabelling credit. All scores below use the same frozen key.
  const revised = grade(r.item, r.t, { ...r.raw, preview: ruling.preview });
  assert.deepEqual(revised.missing, r.original.missing);
  assert(!ruling.preview.id || ruling.preview.id === r.choice);
  return {
    key: r.key,
    cohort: r.cohort,
    setting: r.room,
    turn: r.t,
    stage: stage(r),
    words: r.item.words[r.t],
    first: r.item.words[0],
    expected: r.item.accepted[r.t],
    terms: r.item.terms[r.t],
    plan,
    raw: r.original,
    baseline: r.baseline,
    revised,
    initial: r.raw.preview,
    prior: r.reference.preview,
    ...ruling,
  };
}
type Observation = ReturnType<typeof compare>;
type View = "raw" | "baseline" | "revised";
function summarize(rows: Observation[], view: View) {
  const a = rows.map((r) => r[view]);
  const rate = (ts: typeof a) => [ts.filter((g) => g.hit).length, ts.length];
  const pairs = rows.flatMap((r, i) => {
    if (r.turn === 0) return [];
    const f = rows[i - 1]!;
    assert.equal(r.key.slice(0, -1), f.key.slice(0, -1));
    return [{ first: f[view], reply: r[view] }];
  });
  const both = pairs.filter((p) => p.first.available && p.reply.available);
  const count = (k: "remembered" | "honored" | "unchanged") =>
    both.reduce((n, p) => n + p.reply[k].length, 0);
  const closed = pairs.filter((p) => p.first.available && !p.reply.available);
  const unsupported = a.filter((g) => !g.available);
  return {
    first: rate(rows.filter((r) => !r.turn && r[view].available).map((r) => r[view])),
    reply: rate(rows.filter((r) => r.turn && r[view].available).map((r) => r[view])),
    matches: rate(a.filter((g) => g.available)),
    selected: a.filter((g) => g.selected).length,
    recovery: rate(both.filter((p) => !p.first.hit).map((p) => p.reply)),
    retained: rate(both.filter((p) => p.first.hit).map((p) => p.reply)),
    honored: [count("honored"), count("unchanged")],
    remembered: [count("remembered"), count("unchanged")],
    opened: rate(pairs.filter((p) => !p.first.available && p.reply.available).map((p) => p.reply)),
    closed: [closed.filter((p) => p.reply.refusal).length, closed.length],
    refusals: [unsupported.filter((g) => g.refusal).length, unsupported.length],
    conflicts: a.filter((g) => g.conflict).length,
    invented: a.filter((g) => g.invented).length,
  };
}
function views(rows: Observation[]) {
  return {
    raw: summarize(rows, "raw"),
    baseline: summarize(rows, "baseline"),
    revised: summarize(rows, "revised"),
  };
}

const [, , valid, older, out] = process.argv;
assert(
  valid && older && out,
  "Pass validation JSONL, Phase C JSONL, then a fresh output directory",
);
const initial = structuredClone({ boards, menus });
const samples = [...archive("validation", valid), ...archive("phaseC", older)];
const inputs = structuredClone(samples);
const planner = samples.filter((s) => s.path === "planner").map(compare);
const controls = samples
  .filter((s) => s.path === "repair")
  .map((s) => ({ cohort: s.cohort, key: s.key, raw: s.original, baseline: s.baseline }));
assert.deepEqual(samples, inputs);
assert.deepEqual({ boards, menus }, initial);
const summary = Object.fromEntries(
  (["validation", "phaseC"] as const).map((cohort) => {
    const rows = planner.filter((r) => r.cohort === cohort);
    const control = controls.filter((r) => r.cohort === cohort);
    return [
      cohort,
      {
        ...views(rows),
        bySetting: Object.fromEntries(
          ["office", "garage", "life"].map((room) => [
            room,
            views(rows.filter((r) => r.setting === room)),
          ]),
        ),
        gained: rows.filter((r) => !r.baseline.hit && r.revised.hit).map((r) => r.key),
        lost: rows.filter((r) => r.baseline.hit && !r.revised.hit).map((r) => r.key),
        controlHits: control.filter((r) => r.baseline.hit).length,
      },
    ];
  }),
);
assert.deepEqual(summary["validation"]!.baseline.matches, [55, 81]);
assert.deepEqual(summary["phaseC"]!.baseline.matches, [88, 104]);
assert.equal(summary["validation"]!.controlHits, 55);
assert.equal(summary["phaseC"]!.controlHits, 91);
mkdirSync(out, { mode: 0o700 });
for (const [file, data] of Object.entries({ summary, planner, controls, examples: examples() })) {
  writeFileSync(join(out, file + ".json"), JSON.stringify(data, null, 2) + "\n", {
    mode: 0o600,
    flag: "wx",
  });
}
console.log({ planner: planner.length, control: controls.length });
for (const r of planner) {
  assert(!r.revised.invented && !r.revised.conflict, r.key);
  if (!r.revised.available) assert(r.revised.refusal, r.key);
  if (r.preview.kind === "offer")
    assert(r.preview.omitted.length && r.preview.text.includes("awaiting your agreement"));
  if (r.preview.access === "move" || r.preview.access === "later") {
    const card = menus[r.setting].find((c) => c.id === r.preview.id)!;
    assert(r.preview.text.includes(card.cost + " squares"), r.key);
  }
}
