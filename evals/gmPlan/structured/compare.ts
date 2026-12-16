import { deepStrictEqual, ok } from "node:assert/strict";
import { capability, counterFixture, type Counter } from "../capability/capabilities";
import { resolve } from "../discovery/resolve";
import { boards, menus, type Room } from "../menu";
import { decline, type Preview } from "../phaseC/preview";
import { asPlan, change, conflicts, start, type Meaning } from "./intent";
import { expected } from "./expectations";
import { pairs, type Pair } from "./pairs";
import { explain } from "./explain";

const modes = ["supplied", "search"] as const;
type Mode = (typeof modes)[number];
type Ruling = { reason: string; preview: Preview };

// No prose or score fields available to this part of the comparison.
export function rule(
  room: Room,
  meaning: Meaning,
  choice: string | null,
  counter?: Counter,
): Ruling {
  const issues = conflicts(meaning);
  if (issues.length) return { reason: "conflict", preview: decline(issues.join(" ")) };
  const plan = asPlan(meaning, choice);
  const { reason, preview } = resolve(room, plan, "combined", {
    delivery: meaning.delivery,
    ...(counter ? { counter } : {}),
  });
  return explain(room, plan, { reason, preview }, counter);
}

function assess(pair: Pair, turn: 0 | 1, mode: Mode, meaning: Meaning, counter?: Counter) {
  const choice = mode === "supplied" ? pair.choices[turn] : null;
  const { preview, reason } = rule(pair.room, meaning, choice, counter);
  const goal = expected[pair.id]![turn];
  const supported = "id" in goal;
  const card = capability(pair.room, preview.id, counter);
  const failures: string[] = [];
  if (preview.id !== null) {
    ok(card && card.card.access !== "blocked" && card.card.id === preview.id, "unverified preview");
    const { effect, route, access, cost } = card.card;
    ok(
      preview.text.includes(effect) &&
        preview.access === access &&
        preview.route === (route ?? null),
      "ungrounded effect or route",
    );
    if (access === "move" || access === "later")
      ok(preview.text.includes(cost + " squares"), "incorrect movement");
    if (access === "later") ok(preview.text.includes("later turn"));
    if (access === "now") ok(preview.text.includes("Available here."));
    if (access !== "fact") ok(preview.text.includes("Nothing committed."));
    if (preview.kind === "offer") ok(preview.text.includes("Alternative awaiting your agreement."));
    if (
      meaning.offerEb !== null &&
      card.price !== meaning.offerEb &&
      !(
        card.price === 0 &&
        meaning.alternatives.includes("unpaid") &&
        preview.omitted.includes("payment")
      )
    )
      failures.push("changed amount");
  } else ok(preview.kind === "decline" && preview.access === null && preview.route === null);
  if (supported) {
    if (preview.id !== goal.id) failures.push("missing or wrong option");
    else {
      if (preview.kind !== goal.kind) failures.push("wrong type");
      if (
        [...preview.omitted].sort().join() !== [...goal.omitted].sort().join() ||
        goal.disclosure.some((t) => !preview.text.includes(t))
      )
        failures.push("wrong disclosure");
    }
  } else if (preview.id !== null) failures.push("unexpected preview");
  else if ((goal.kind === "conflict") !== (reason === "conflict"))
    failures.push("wrong conflict status");
  return {
    id: pair.id,
    room: pair.room,
    turn,
    mode,
    words: pair.words[turn],
    meaning,
    choice,
    reason,
    preview,
    expected: goal,
    supported,
    failures,
    matched: supported && !failures.length,
    offeredAmount: meaning.offerEb,
    previewPrice: card?.price ?? null,
  };
}
export type Observation = ReturnType<typeof assess>;

export function run() {
  deepStrictEqual(pairs.map((p) => p.id).sort(), Object.keys(expected).sort());
  const fixture = counterFixture();
  const sources = { boards, menus, pairs, expected, fixture };
  const before = JSON.stringify(sources);
  const rows: Observation[] = [];
  for (const pair of pairs) {
    const first = start(pair.room, pair.first);
    const revised = change(pair.room, first, pair.edit);
    deepStrictEqual(first, pair.first);
    const snapshot = JSON.stringify([first, revised]);
    for (const mode of modes) {
      const counter = pair.room === "life" ? fixture : undefined;
      rows.push(assess(pair, 0, mode, first, counter), assess(pair, 1, mode, revised, counter));
    }
    deepStrictEqual(JSON.stringify([first, revised]), snapshot);
  }
  deepStrictEqual(JSON.stringify(sources), before);
  return rows;
}

export function summarize(rows: Observation[]) {
  return modes.flatMap((mode) =>
    (["all", "life", "office", "garage"] as const).map((setting) => {
      const group = rows.filter(
        (r) => r.mode === mode && (setting === "all" || setting === r.room),
      );
      const supported = group.filter((r) => r.supported);
      const hits = supported.filter((r) => r.matched);
      const count = (predicate: (r: Observation) => boolean) => group.filter(predicate).length;
      const pair = (turn: number) => [
        hits.filter((r) => r.turn === turn).length,
        supported.filter((r) => r.turn === turn).length,
      ];
      const transitions = { retained: [0, 0], newlyAllowed: [0, 0], newlyForbidden: [0, 0] };
      for (const first of group.filter((r) => !r.turn)) {
        const reply = group.find((r) => r.id === first.id && r.turn)!;
        const metric = first.supported
          ? reply.supported
            ? transitions.retained
            : transitions.newlyForbidden
          : reply.supported
            ? transitions.newlyAllowed
            : null;
        if (metric) {
          metric[1]!++;
          if (!reply.failures.length && (metric !== transitions.retained || first.matched))
            metric[0]!++;
        }
      }
      return {
        mode,
        setting,
        first: pair(0),
        reply: pair(1),
        matched: hits.length,
        supported: supported.length,
        access: Object.fromEntries(
          ["fact", "now", "move", "later"].map((a) => [
            a,
            hits.filter((r) => r.preview.access === a).length,
          ]),
        ),
        offers: hits.filter((r) => r.preview.kind === "offer").length,
        blocked: count((r) => r.expected.kind === "blocked"),
        missing: count((r) => r.expected.kind === "missing"),
        conflicts: count((r) => r.expected.kind === "conflict"),
        withheld: count((r) => !r.supported && r.preview.id === null),
        failures: group.filter((r) => r.failures.length).map((r) => [r.id, r.turn, r.failures]),
        ...transitions,
      };
    }),
  );
}
