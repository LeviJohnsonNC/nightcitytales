// Counterfactual replay only. Never rewrite the frozen grader, readers or archive.
// Reapply edits in order, including edits originally made after a refusal.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { cases } from "./cases";
import { score } from "./grade";
import { apply, arms, schemas, type Reading } from "./reader";
import { decline } from "../phaseC/preview";

const [, , source, output] = process.argv;
assert(source && output);
const log = readFileSync(source, "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
assert.equal(log.length, 240);
const records = [];
for (const c of cases)
  for (const arm of arms) {
    let original: Reading | undefined, updated: Reading | undefined;
    for (const t of [0, 1] as const) {
      const rows = log.filter((r) => r.id === c.id && r.arm === arm && r.turn === t);
      assert.equal(rows.length, 1);
      const row = rows[0];
      original = apply(arm, c.scene, row.raw, original);
      assert.deepEqual(original, row.reading);
      const raw = schemas[arm].parse(row.raw);
      // Needing no answer describes the exchange itself. The old reviewer
      // represents interaction constraints on the request (default owner).
      if ("lift" in raw.edit) {
        for (const r of [...raw.edit.add, ...raw.edit.lift])
          if (r.rule === "noReply" && r.owner === "respondent") r.owner = "player";
      }
      updated = apply(arm, c.scene, raw, updated);
      if (
        updated.reason === "mandatory" &&
        !updated.preview.id &&
        updated.meaning?.restrictions.some((r) => r.rule === "payment") &&
        (c.scene === "life" || c.scene === "market")
      ) {
        const text =
          c.scene === "market"
            ? "This pitch can earn a discount. I can't bind the seller to an exact price."
            : "I can check the remaining balance, but I can't change the terms of this hold.";
        updated = { ...updated, preview: decline(text) };
      }
      const before = score(c, t, original),
        after = score(c, t, updated);
      if (original.preview.id) assert.deepEqual(updated.preview, original.preview);
      if (!before.supported) assert.equal(updated.preview.id, null);
      assert(!after.invented && !after.incorrectPreview && (!before.hit || after.hit));
      records.push({ arm, id: c.id, turn: t, before, after, original, updated });
    }
  }
for (const arm of arms) {
  const set = records.filter((r) => r.arm === arm);
  const eligible = set.filter(
    (r) =>
      r.turn && r.after.supported && set.some((f) => f.id === r.id && !f.turn && f.after.supported),
  );
  console.log(arm, {
    rows: set.length,
    hit: set.filter((r) => r.after.hit).length,
    recognized: set.filter((r) => r.after.recognized).length,
    honored: eligible.reduce((n, r) => n + r.after.honored.length, 0),
    newPreviews: set
      .filter((r) => r.updated.preview.id && !r.original.preview.id)
      .map((r) => r.id + "." + r.turn),
    changedStops: set.filter(
      (r) => !r.updated.preview.id && r.original.preview.text !== r.updated.preview.text,
    ).length,
  });
}
writeFileSync(output, JSON.stringify(records, null, 2), { flag: "wx", mode: 0o600 });
