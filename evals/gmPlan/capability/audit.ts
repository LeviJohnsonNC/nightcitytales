import { strict as assert } from "node:assert";
import { archive, type Sample } from "./archive";

// A key match measures candidate selection only. Never send a key or an
// expected answer into the validator. Audit every loss at its first boundary.
export function stage(r: Sample) {
  if (!r.baseline.available) return r.choice ? "required veto" : "no supported choice";
  if (!r.choice) return "no candidate";
  if (!r.item.accepted[r.t].includes(r.choice)) return "different candidate";
  if (!r.raw.preview.id)
    return r.original.missing.length ? "veto with missing terms" : "veto with scored terms";
  if (!r.reference.preview.id) return "second veto";
  return r.baseline.hit ? "matched" : "preview with missing terms";
}

if (import.meta.main) {
  const file = process.argv[2];
  assert(file, "Pass the archived validation JSONL");
  const all = archive("validation", file).filter((r) => r.path === "planner");
  const counts = Object.fromEntries(
    [
      "matched",
      "no candidate",
      "different candidate",
      "veto with missing terms",
      "veto with scored terms",
      "second veto",
      "preview with missing terms",
      "required veto",
      "no supported choice",
    ].map((s) => [s, all.filter((r) => stage(r) === s).length]),
  );
  const rejected = all.filter((r) => stage(r).includes("veto") && r.baseline.available);
  assert.equal(rejected.length, 23);
  assert.equal(
    all.filter((r) => r.baseline.available && r.choice && r.item.accepted[r.t].includes(r.choice))
      .length,
    79,
  );
  console.log(
    JSON.stringify(
      {
        counts,
        rejected: rejected.map((r) => ({
          key: r.key,
          stage: stage(r),
          words: r.item.words[r.t],
          first: r.item.words[0],
          candidate: r.choice,
          request: r.q,
          missing: r.original.missing,
          reason: r.raw.preview.id ? r.reference.preview.text : r.raw.preview.text,
        })),
      },
      null,
      2,
    ),
  );
}
