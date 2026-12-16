import assert from "node:assert/strict";
import { capability } from "../capability/capabilities";
import type { Meaning } from "../structured/intent";
import { counterFor, roomOf, type Setting, type Reading } from "./reader";

export type Script = {
  id: string;
  scene: Setting;
  words: [string, string];
  keys: [string, string];
};
export function key(label: string) {
  const [option, goal, subject, method, ...terms] = label.split(" ");
  assert(option && goal && subject && method);
  const offer = option.startsWith("*");
  const props = ["purpose=" + goal, "subject=" + subject, "method=" + method, ...terms];
  if (!terms.some((p) => p.startsWith("initiator="))) props.push("initiator=player");
  return {
    id: option === "-" ? null : option.replace(/^\*/, ""),
    offer,
    props: props.filter((p) => !p.endsWith("=_")),
  };
}

function holds(m: Meaning, term: string): boolean {
  if (term.startsWith("~")) return m.alternatives.some((x) => x === term.slice(1));
  if (term.startsWith("+") || term.startsWith("-")) {
    const [rule, owner = "player"] = term.slice(1).split("@");
    return m.restrictions.some((r) => r.rule === rule && r.owner === owner) === (term[0] === "+");
  }
  const [field, allowed] = term.split("=");
  assert(field && allowed);
  if (field === "cap")
    return m.restrictions.some(
      (r) => r.owner === "player" && r.rule === "budget" && r.maximum === Number(allowed),
    );
  assert(Object.hasOwn(m, field));
  return allowed.split("/").includes(String(m[field as keyof Meaning]));
}

export function score(c: Script, t: 0 | 1, r: Reading) {
  const goal = key(c.keys[t]),
    m = r.meaning,
    p = r.preview;
  const missing = goal.props.filter((k) => !m || !holds(m, k));
  const recognized = !!m && !missing.length;
  const supported = !!goal.id;
  const card = capability(roomOf(c.scene), p.id, counterFor(c.scene))?.card;
  const grounded =
    !!card &&
    card.access !== "blocked" &&
    p.access === card.access &&
    (card.route ?? null) === p.route &&
    p.text.includes(card.effect) &&
    (card.access !== "later" || p.text.includes("later turn")) &&
    (!card.cost || p.text.includes(card.cost + " squares")) &&
    (p.kind === "fact" || p.text.includes("Nothing committed.")) &&
    (p.kind !== "offer" || p.text.includes("Alternative awaiting your agreement."));
  const invented = p.id !== null && !grounded;
  const selected = supported && p.id === goal.id && grounded;
  const disclosed = (p.kind === "offer") === goal.offer;
  const hit = recognized && selected && disclosed;
  const shared = t ? goal.props.filter((k) => key(c.keys[0]).props.includes(k)) : [];
  const remembered = shared.filter((k) => !missing.includes(k));
  const honored =
    selected && disclosed
      ? remembered.filter(
          (k) =>
            !p.omitted.some(
              (omission) =>
                (omission === "target" && k.startsWith("subject=")) ||
                (omission === "payment" && (k === "+payment" || k.startsWith("offerEb="))) ||
                k.startsWith(omission + "="),
            ),
        )
      : [];
  return {
    recognized,
    missing,
    supported,
    invented,
    selected,
    disclosed,
    hit,
    shared,
    remembered,
    honored,
    incorrectPreview: p.id !== null && !selected,
    withheld: !supported && p.id === null && !!m,
  };
}
