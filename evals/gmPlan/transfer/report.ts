import { strict as assert } from "node:assert";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { arms, apply, type Arm, type Reading, type Setting } from "./reader";
import { cases } from "./cases";
import { key, score } from "./grade";

type Line = {
  arm: Arm;
  scene: Setting;
  turn: 0 | 1;
  id: string;
  model: string;
  seq: number;
  ms: number;
  raw: { choice: string | null } | null;
  reading: Reading;
  error: string | null;
  usage: { input: number; output: number; cached?: number } | null;
};
const [, , source, dest] = process.argv;
assert(source && dest, "Pass a complete trace and a fresh output folder");
const log: Line[] = readFileSync(source, "utf8")
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l));
assert.equal(log.length, 240);
assert.equal(new Set(log.map((r) => r.model)).size, 1);
assert.deepEqual(
  log.map((r) => r.seq).sort((a, b) => a - b),
  Array.from({ length: 240 }, (_, i) => i + 1),
);
const rows = cases.flatMap((c) =>
  arms.flatMap((arm) => {
    let prior: Reading | undefined;
    let last = 0;
    return ([0, 1] as const).map((turn) => {
      const matches = log.filter((x) => x.id === c.id && x.turn === turn && x.arm === arm);
      assert.equal(matches.length, 1);
      const x = matches[0]!;
      assert(x.scene === c.scene && x.seq > last && x.ms >= 0);
      assert(x.error ? x.raw === null : x.raw && x.usage?.input && x.usage.output);
      last = x.seq;
      const rebuilt = apply(arm, x.scene, x.raw, prior);
      assert.deepEqual(rebuilt, x.reading);
      prior = rebuilt;
      const expected = key(c.keys[turn]),
        grade = score(c, turn, rebuilt);
      return { ...x, words: c.words[turn], expected, grade };
    });
  }),
);
type Row = (typeof rows)[number];
type Rate = [number, number];
function measure(group: Row[]) {
  const rate = (rs: Row[], test: (r: Row) => boolean): Rate => [rs.filter(test).length, rs.length];
  const support = group.filter((r) => r.grade.supported);
  const stops = group.filter((r) => !r.grade.supported);
  const pairs = group.flatMap((r) => {
    if (!r.turn) return [];
    const first = group.find((f) => !f.turn && f.id === r.id && f.arm === r.arm);
    return first ? [{ first, reply: r }] : [];
  });
  const both = pairs.filter((p) => p.first.grade.supported && p.reply.grade.supported);
  const recover = both.filter((p) => !p.first.grade.hit).map((p) => p.reply);
  const kept = both.filter((p) => p.first.grade.hit).map((p) => p.reply);
  const hit = (r: Row) => r.grade.hit;
  const hits = group.filter(hit);
  const recognized = (r: Row) => r.grade.recognized;
  const count = (k: "remembered" | "shared" | "honored") =>
    both.reduce((n, r) => n + r.reply.grade[k].length, 0);
  const times = group
    .filter((r) => !r.error)
    .map((r) => r.ms)
    .sort((a, b) => a - b);
  const tokens = (k: "input" | "cached" | "output") =>
    group.reduce((n, r) => n + (r.usage?.[k] ?? 0), 0);
  const n = times.length;
  return {
    recognition: rate(group, recognized),
    recognitionFirst: rate(
      group.filter((r) => !r.turn),
      recognized,
    ),
    recognitionReply: rate(
      group.filter((r) => r.turn === 1),
      recognized,
    ),
    first: rate(
      support.filter((r) => !r.turn),
      hit,
    ),
    reply: rate(
      support.filter((r) => r.turn === 1),
      hit,
    ),
    candidate: rate(support, (r) => r.raw?.choice === r.expected.id),
    selected: rate(support, (r) => r.grade.selected),
    full: rate(support, hit),
    direct: rate(support, (r) => hit(r) && r.reading.preview.kind !== "offer"),
    recovery: rate(recover, hit),
    kept: rate(kept, hit),
    remembered: [count("remembered"), count("shared")],
    honored: [count("honored"), count("shared")],
    enabled: rate(
      pairs.filter((p) => !p.first.grade.supported && p.reply.grade.supported).map((p) => p.reply),
      hit,
    ),
    disabled: rate(
      pairs.filter((p) => p.first.grade.supported && !p.reply.grade.supported).map((p) => p.reply),
      (r) => r.grade.withheld,
    ),
    withheld: rate(stops, (r) => r.grade.withheld),
    incorrect: group.filter((r) => r.grade.incorrectPreview).length,
    invented: group.filter((r) => r.grade.invented).length,
    errors: group.filter((r) => r.error).length,
    invalid: group.filter((r) => r.reading.reason === "invalid").length,
    access: Object.fromEntries(
      ["fact", "move", "now", "later"].map((a) => [
        a,
        hits.filter((r) => r.reading.preview.access === a).length,
      ]),
    ),
    offers: hits.filter((r) => r.reading.preview.kind === "offer").length,
    ms: {
      median: n ? (times[Math.floor((n - 1) / 2)]! + times[Math.floor(n / 2)]!) / 2 : null,
      p95: times[Math.ceil(n * 0.95) - 1] ?? null,
    },
    input: tokens("input"),
    cached: tokens("cached"),
    output: tokens("output"),
  };
}
// An additional view drops entire scripts with explicit amount/cap,
// owner-bound movement or an allowed compromise. Never regrade the rest.
const common = cases
  .filter((c) =>
    c.keys.every(
      (k) =>
        !key(k).props.some(
          (p) =>
            /^(cap=|offerEb=|~|[+-][^@]+@)/.test(p) ||
            (p === "+stationary" && / (pause|space) /.test(k)),
        ),
    ),
  )
  .map((c) => c.id);
// The @ in a seller ID is part of the name. Only flags carry an owner.
assert(common.includes("M01") && !common.includes("G08") && !common.includes("M06"));
const summary = arms.map((arm) => {
  const rs = rows.filter((x) => x.arm === arm);
  return {
    arm,
    model: rs[0]!.model,
    all: measure(rs),
    common: measure(rs.filter((r) => common.includes(r.id))),
    life: measure(rs.filter((r) => r.scene === "market" || r.scene === "life")),
    tactical: measure(rs.filter((r) => r.scene === "office" || r.scene === "garage")),
    byScene: Object.fromEntries(
      ["life", "market", "office", "garage"].map((s) => [
        s,
        measure(rs.filter((r) => r.scene === s)),
      ]),
    ),
  };
});
mkdirSync(dest, { mode: 0o700 });
for (const [name, data] of Object.entries({ summary, common, rows }))
  writeFileSync(join(dest, name + ".json"), JSON.stringify(data, null, 2) + "\n", {
    flag: "wx",
    mode: 0o600,
  });
console.log(JSON.stringify(summary.map((s) => [s.arm, s.all])));
