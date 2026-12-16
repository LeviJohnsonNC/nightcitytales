import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { boards, menus, roomOf } from "../menu";
import { items, schedule } from "../phaseC/suite";
import { grade } from "../phaseC/grade";
import { revise, patch } from "../phaseC/request";
import type { Review, Path } from "../phaseC/readers";
import { reconsider, search } from "./review";

const [, , file, out] = process.argv;
assert(file && out, "Pass the original Phase C JSONL file and a fresh output directory");
const bytes = readFileSync(file);
assert.equal(
  createHash("sha256").update(bytes).digest("hex"),
  "8e9f5651f6a5b2d4aa8d9771eb0f77c7200449f91e0c80fd3165fa5241bf0981",
  "Expected the untouched Phase C archive",
);
type Row = {
  id: string;
  rep: number;
  turn: 0 | 1;
  path: Path;
  review: Review;
  calls: { error?: string }[];
};
const rows: Row[] = bytes
  .toString()
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l));
const key = (r: Pick<Row, "id" | "rep" | "path">, t: number) => [r.id, r.path, r.rep, t].join("/");
const index = new Map(rows.map((r) => [key(r, r.turn), r]));
const jobs = schedule();
assert.equal(jobs.length * 2, 400);
assert.equal(rows.length, 400);
assert.equal(index.size, 400);
const snapshot = structuredClone({ boards, menus });
const source = structuredClone(rows);
const stages = { search: [] as Row[], unchanged: [] as Row[], corrected: [] as Row[] };
const log = [];
for (const job of jobs) {
  const room = roomOf(job.id);
  const pair = items.find((i) => i.id === job.id)!;
  for (const t of [0, 1] as const) {
    const k = key(job, t);
    const r = index.get(k)!;
    assert(r && r.calls.length === 1 && !r.calls[0]?.error);
    const original = r.review;
    const prior = t ? index.get(key(job, 0))!.review.requested : undefined;
    const request = original.requested;
    assert(request);
    assert.deepEqual(revise(patch.parse(original.edit), prior), request, k);
    const dialogue = {
      words: job.words[t],
      ...(prior && { previous: prior, earlier: job.words[0] }),
    };
    const preferred = original.preview.id;
    // Only the recorded semantic request, dialogue, room and previous choice
    // cross into the resolver. Labels never participate in a decision.
    const scanned = search(room, request, preferred);
    const revision = reconsider(room, request, preferred, dialogue);
    assert.deepEqual(reconsider(room, request, preferred, dialogue), revision, k);
    const make = (preview: Review["preview"], requested = request): Row => ({
      ...r,
      review: { ...original, preview, requested, from: "offline" },
    });
    const scan = make(scanned);
    const strict = make(revision.preview);
    const revised = make(revision.preview, revision.request);
    stages.search.push(scan);
    stages.unchanged.push(strict);
    stages.corrected.push(revised);
    const before = grade(pair, t, original);
    const after = grade(pair, t, revised.review);
    log.push({
      key: k,
      words: dialogue.words,
      changes: revision.changes,
      original: { request, preview: original.preview, score: before },
      search: { preview: scanned, score: grade(pair, t, scan.review) },
      unchanged: grade(pair, t, strict.review),
      corrected: { request: revision.request, preview: revision.preview, score: after },
    });
  }
}
assert.deepEqual({ boards, menus }, snapshot);
assert.deepEqual(rows, source);
mkdirSync(out, { recursive: false, mode: 0o700 });
const put = (file: string, data: string) =>
  writeFileSync(join(out, file), data, { flag: "wx", mode: 0o600 });
for (const [stage, records] of Object.entries(stages))
  put(stage + ".jsonl", records.map((x) => JSON.stringify(x)).join("\n") + "\n");
put("comparison.json", JSON.stringify(log, null, 2));
const failed = log.filter(
  (x) =>
    x.corrected.score.conflict ||
    x.corrected.score.invented ||
    (!x.original.score.available && !x.corrected.score.refusal) ||
    (x.original.score.hit && !x.corrected.score.hit),
);
console.log({
  observations: log.length,
  changedOptions: log.filter((x) => x.original.preview.id !== x.corrected.preview.id).length,
  newHits: log.filter((x) => !x.original.score.hit && x.corrected.score.hit).length,
  regressionsOrConflicts: failed.map((r) => r.key),
});
assert.equal(failed.length, 0, "Review corrections before use");
