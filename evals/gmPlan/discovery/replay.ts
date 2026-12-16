import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { archive, type Sample } from "../capability/archive";
import { recorded } from "../capability/plan";
import { boards, menus } from "../menu";
import { grade } from "../phaseC/grade";
import { modes, resolve, type Mode } from "./resolve";

const [, , source, out] = process.argv;
assert(source && out, "Pass the Planner-AB evidence directory and a new output path");
const folder = source;
const before = structuredClone({ boards, menus });
const samples = [
  ...archive("validation", join(folder, "validation.jsonl")),
  ...archive("phaseC", join(folder, "phaseC.jsonl")),
];
const frozen = structuredClone(samples);
function prior<T>(file: string, digest: string): T[] {
  const bytes = readFileSync(join(folder, file));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), digest, file);
  return JSON.parse(bytes.toString());
}
const controls = samples
  .filter((r) => r.path === "repair")
  .map((r) => ({ cohort: r.cohort, key: r.key, raw: r.original, baseline: r.baseline }));
assert.deepEqual(
  controls,
  prior("controls.json", "5e66dd087c53eff18b7cbd15ce721cdaf0701ab77af7227ee72c173a71ae3309"),
);
type Old = {
  key: string;
  cohort: string;
  plan: ReturnType<typeof recorded>;
  revised: ReturnType<typeof grade>;
  preview: Sample["raw"]["preview"];
  terms: string[];
  words: string;
  expected: string[];
};
const saved = prior<Old>(
  "planner.json",
  "711a54f59ae02675e89ebfc1d6ffca2d6dce1ca68207a0303617e6bc0c78adea",
);
const planners = samples.filter((r) => r.path === "planner");
assert.equal(saved.length, planners.length);

function compare(r: Sample, index: number) {
  const old = saved[index]!;
  const plan = recorded(r.choice, r.edit, r.previous);
  const snapshot = structuredClone(plan);
  assert.deepEqual(
    [r.key, r.cohort, r.item.words[r.t], r.item.accepted[r.t], r.item.terms[r.t], plan],
    [old.key, old.cohort, old.words, old.expected, old.terms, old.plan],
  );
  function run(mode: Mode) {
    // The decision has no access to words, future turns, IDs or score keys.
    const ruling = resolve(r.room, plan, mode);
    assert.deepEqual(resolve(r.room, plan, mode), ruling);
    assert.deepEqual(snapshot, plan);
    const score = grade(r.item, r.t, { ...r.raw, preview: ruling.preview });
    assert.deepEqual(score.missing, r.original.missing);
    return { ...ruling, score };
  }
  const previous = run("previous");
  assert.deepEqual(previous.preview, old.preview);
  assert.deepEqual(previous.score, old.revised);
  return {
    key: r.key,
    cohort: r.cohort,
    room: r.room,
    turn: r.t,
    first: r.item.words[0],
    words: r.item.words[r.t],
    terms: r.item.terms[r.t],
    expected: r.item.accepted[r.t],
    plan,
    missingChoice: r.baseline.available && !r.choice,
    rejected:
      r.cohort === "validation" && r.baseline.available && !!r.choice && !previous.preview.id,
    regression: r.cohort === "phaseC" && r.baseline.hit && !previous.score.hit,
    previous,
    discovery: run("discovery"),
    expression: run("expression"),
    combined: run("combined"),
  };
}
const rows = planners.map(compare);
type Observation = ReturnType<typeof compare>;
const arms = Object.keys(modes) as Mode[];
function measures(rows: Observation[], mode: Mode) {
  const rate = (rs: Observation[]) => [rs.filter((r) => r[mode].score.hit).length, rs.length];
  const yes = rows.filter((r) => r[mode].score.available);
  const no = rows.filter((r) => !r[mode].score.available);
  const pairs = rows.flatMap((reply, i) => {
    if (!reply.turn) return [];
    const first = rows[i - 1]!;
    assert.equal(first.key.slice(0, -1), reply.key.slice(0, -1));
    return [{ first: first[mode].score, reply }];
  });
  const both = pairs.filter((p) => p.first.available && p.reply[mode].score.available);
  const count = (k: "honored" | "unchanged") =>
    both.reduce((n, p) => n + p.reply[mode].score[k].length, 0);
  const closes = pairs.filter((p) => p.first.available && !p.reply[mode].score.available);
  return {
    matches: rate(yes),
    first: rate(yes.filter((r) => r.turn === 0)),
    reply: rate(yes.filter((r) => r.turn === 1)),
    recovery: rate(both.filter((p) => !p.first.hit).map((p) => p.reply)),
    retained: rate(both.filter((p) => p.first.hit).map((p) => p.reply)),
    opened: rate(
      pairs.filter((p) => !p.first.available && p.reply[mode].score.available).map((p) => p.reply),
    ),
    closed: [closes.filter((p) => p.reply[mode].score.refusal).length, closes.length],
    honored: [count("honored"), count("unchanged")],
    declined: [no.filter((r) => r[mode].score.refusal).length, no.length],
    selected: yes.filter((r) => r[mode].score.selected).length,
    withoutOffers: yes.filter((r) => r[mode].score.hit && r[mode].kind !== "offer").length,
    outcomes: Object.fromEntries(
      ["direct", "offer", "clarify", "refuse"].map((k) => [
        k,
        yes.filter((r) => r[mode].kind === k).length,
      ]),
    ),
    gained: yes.filter((r) => r[mode].score.hit && !r.previous.score.hit).map((r) => r.key),
    lost: yes.filter((r) => !r[mode].score.hit && r.previous.score.hit).map((r) => r.key),
  };
}
const summary = Object.fromEntries(
  ["validation", "phaseC"].map((cohort) => {
    const group = rows.filter((r) => r.cohort === cohort);
    return [cohort, Object.fromEntries(arms.map((mode) => [mode, measures(group, mode)]))];
  }),
);
assert.deepEqual({ boards, menus }, before);
assert.deepEqual(samples, frozen);
assert.deepEqual(
  [
    rows.filter((r) => r.missingChoice).length,
    rows.filter((r) => r.rejected).length,
    rows.filter((r) => r.regression).length,
  ],
  [30, 14, 20],
);

mkdirSync(out, { mode: 0o700 });
for (const [name, result] of Object.entries({ summary, rows, controls })) {
  writeFileSync(join(out, name + ".json"), JSON.stringify(result, null, 2) + "\n", {
    flag: "wx",
    mode: 0o600,
  });
}
console.log({
  observations: samples.length,
  planner: rows.length,
  controls: controls.length,
  arms,
});
for (const r of rows)
  for (const m of arms) {
    const { score, preview, kind, technique, discovered } = r[m];
    const k = [r.cohort, r.key, m].join("/");
    assert(!score.conflict && !score.invented && !score.error, k);
    if (!score.available) assert(score.refusal, k);
    if (r.previous.score.hit) assert(score.hit, k);
    if (r.previous.preview.id) assert.deepEqual(preview, r.previous.preview, k);
    if (!preview.id) continue;
    if (discovered) assert(modes[m].search && r.plan.choice === null, k);
    else assert.equal(preview.id, r.plan.choice, k);
    if (technique)
      assert(
        modes[m].expression && kind === "offer" && preview.text.includes(technique.condition),
        k,
      );
    if (kind === "offer")
      assert(
        (preview.omitted.length || technique) && preview.text.includes("awaiting your agreement"),
        k,
      );
    if (preview.access === "move" || preview.access === "later") {
      const card = menus[r.room].find((c) => c.id === preview.id)!;
      assert(preview.text.includes(card.cost + " squares"), k);
    }
  }
