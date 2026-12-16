import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { grade } from "../phaseC/grade";
import { type Path, type Review } from "../phaseC/readers";
import { patch, revise } from "../phaseC/request";
import * as phaseC from "../phaseC/suite";
import * as validation from "../holdout/suite";
import { verify } from "../phaseC/preview";
import { reconsider } from "../offline/review";
import { roomOf } from "../menu";

const inputs = {
  validation: {
    suite: validation,
    count: 240,
    hash: "bced0f0d68a77106fd1bd94498ff4815c44e7ea10c3198862254f0e4d6af88b4",
  },
  phaseC: {
    suite: phaseC,
    count: 400,
    hash: "8e9f5651f6a5b2d4aa8d9771eb0f77c7200449f91e0c80fd3165fa5241bf0981",
  },
};
type Row = {
  id: string;
  rep: number;
  path: Path;
  turn: 0 | 1;
  review: Review;
  raw?: Review;
  calls: { error?: string; schema: string; response: { choice?: string | null; edit?: unknown } }[];
};
const identify = (j: Pick<Row, "id" | "path" | "rep">, t: number) =>
  [j.id, j.path, j.rep, t].join("/");
export function archive(cohort: keyof typeof inputs, file: string) {
  const { suite, count, hash } = inputs[cohort];
  const bytes = readFileSync(file);
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    hash,
    "Unexpected " + cohort + " trace",
  );
  const rows: Row[] = bytes
    .toString()
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  const index = new Map(rows.map((r) => [identify(r, r.turn), r]));
  const jobs = suite.schedule();
  assert.equal(index.size, count);
  assert.equal(rows.length, count);
  assert.equal(jobs.length * 2, count);
  const data = jobs.flatMap((job) => {
    const item = suite.items.find((c) => c.id === job.id)!;
    const room = roomOf(job.id);
    return ([0, 1] as const).map((t) => {
      const key = identify(job, t);
      const r = index.get(key)!;
      const raw = r.raw ?? r.review;
      const q = raw.requested;
      const previous = t ? index.get(identify(job, 0))!.review.requested : undefined;
      assert(
        q && raw.edit && raw.from !== "error" && r.calls.length === 1 && !r.calls[0]?.error,
        key,
      );
      assert.deepEqual(revise(patch.parse(raw.edit), previous), q, key);
      const call = r.calls[0]!;
      const choice = call.response.choice ?? null;
      if (job.path === "planner") {
        assert.equal(call.schema, "choose_preview");
        assert.deepEqual(call.response.edit, raw.edit);
        assert.deepEqual(verify(room, q, choice), raw.preview, key);
      }
      const prior = reconsider(room, q, raw.preview.id, {
        words: item.words[t],
        ...(previous ? { previous, earlier: item.words[0] } : {}),
      });
      if (cohort === "validation") {
        assert.deepEqual(prior.request, r.review.requested, key);
        assert.deepEqual(prior.preview, r.review.preview, key);
      }
      const reference = { ...raw, requested: prior.request, preview: prior.preview };
      const original = grade(item, t, raw);
      const baseline = grade(item, t, reference);
      return {
        key,
        cohort,
        path: r.path,
        room,
        item,
        t,
        choice,
        q,
        edit: raw.edit,
        previous,
        raw,
        reference,
        original,
        baseline,
      };
    });
  });
  return data;
}
export type Sample = ReturnType<typeof archive>[number];
