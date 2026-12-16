import { strict as assert } from "node:assert";
import { type Pair } from "../cases";
import type { Path } from "../phaseC/readers";
import { menus, roomOf } from "../menu";
import { patch } from "../phaseC/request";

import { items as earlier, type Item } from "../phaseC/suite";
import { probes } from "./probes";
function expectTerms(line: string) {
  const fields = ["actor", "goal", "target", "method", "place"];
  const terms: string[] = [];
  let i = 0;
  for (const part of line.split(" ")) {
    if (part.startsWith("+") || part === "*") {
      terms.push(part);
      continue;
    }
    const key = part.startsWith(">") ? "beneficiary" : fields[i++];
    assert(key);
    if (part !== "-") terms.push(key + "=" + part.replace(/^>/, ""));
  }
  return terms;
}
function label(p: Pair, set: Item["set"], first: string, second = first): Item {
  return { ...p, set, terms: [expectTerms(first), expectTerms(second)] };
}
const ids = (s: string) => s.split(" ").filter(Boolean);
function fresh(
  id: string,
  a: string,
  b: string,
  first: string,
  choices: string,
  second = first,
  after = choices,
) {
  return label(
    { id, words: [a, b], accepted: [ids(choices), ids(after)], note: "" },
    "new",
    first,
    second,
  );
}
export const items = probes.map(([category, ...fields]) => ({
  ...fresh(...fields),
  note: category,
}));
type Job = { id: string; rep: number; path: Path; words: [string, string] };
export function schedule(smoke = false) {
  const jobs: Job[] = [];
  const arms: Path[] = ["repair", "planner"];
  if (smoke) {
    for (const path of arms)
      jobs.push({
        id: "Lsmoke",
        path,
        rep: 0,
        words: [
          "Read the balance on the tool case ticket for me.",
          "I need the final day on that ticket as well.",
        ],
      });
    return jobs;
  }
  assert.equal(new Set(items.map((c) => c.id)).size, 60);
  const old = new Set(earlier.flatMap((c) => c.words.map((w) => w.toLowerCase())));
  assert.equal(new Set(items.map((c) => c.words.join("\n"))).size, 60);
  for (const [room, size] of [
    ["office", 24],
    ["garage", 24],
    ["life", 12],
  ] as const)
    assert.equal(items.filter((c) => roomOf(c.id) === room).length, size);
  for (const [i, c] of items.entries()) {
    for (const turn of [0, 1] as const) {
      assert(!old.has(c.words[turn].toLowerCase()), c.id);
      assert(c.words[turn].trim() && c.terms[turn].length >= 2, c.id);
      if (c.terms[turn].includes("*")) assert(c.accepted[turn].length, c.id);
      for (const id of c.accepted[turn])
        assert(
          menus[roomOf(c.id)].some((m) => m.id === id && m.access !== "blocked"),
          c.id + " " + id,
        );
      for (const t of c.terms[turn]) {
        if (t === "*") continue;
        if (t.startsWith("+")) patch.shape.add.element.parse(t.slice(1));
        else {
          const [key, values] = t.split("=");
          const schema = patch.shape[key as keyof typeof patch.shape];
          for (const v of values!.split("/")) schema.parse(v);
        }
      }
    }
    for (const path of i % 2 ? [...arms].reverse() : arms)
      jobs.push({ id: c.id, words: c.words, path, rep: 0 });
  }
  return jobs;
}
