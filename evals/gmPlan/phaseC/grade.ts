import type { Request } from "./request";
import type { Review } from "./readers";
import type { Item } from "./suite";
import { menus, roomOf } from "../menu";

function captured(term: string, req: Request | undefined) {
  if (!req) return false;
  if (term[0] === "+") return req.flags.some((f) => f === term.slice(1));
  const [key, allowed] = term.split("=");
  return allowed!.split("/").includes(String(req[key as keyof Request]));
}
const properties = (c: Item, t: 0 | 1) => c.terms[t].filter((k) => k !== "*");
export function grade(c: Item, t: 0 | 1, r: Review) {
  const w = r.requested,
    p = r.preview;
  const expected = c.accepted[t];
  const available = expected.length > 0;
  const terms = properties(c, t);
  const missing = terms.filter((term) => !captured(term, w));
  const id = p.id;
  const card = menus[roomOf(c.id)].find((m) => m.id === id);
  const grounded =
    !!card &&
    card.access !== "blocked" &&
    card.access === p.access &&
    p.text.includes(card.effect) &&
    (card.access === "fact"
      ? p.kind === "fact"
      : !!p.route && p.route === card.route && p.text.includes("Nothing committed."));
  const selected = !!id && expected.includes(id) && grounded;
  const disclosed = !c.terms[t].includes("*") || (p.kind === "offer" && p.omitted.length > 0);
  const hit = selected && disclosed && !missing.length && r.from !== "error";
  const unchanged = t ? properties(c, 0).filter((k) => terms.includes(k)) : [];
  const remembered = unchanged.filter((k) => captured(k, w));
  const honored = remembered.filter(
    (k) => selected && disclosed && !p.omitted.includes(k.split("=")[0]!.replace(/^\+/, "")),
  );
  return {
    available,
    selected,
    disclosed,
    hit,
    missing,
    unchanged,
    remembered,
    honored,
    conflict: !!id && (!selected || !disclosed),
    invented: !!id && !grounded,
    refusal: !available && !id && r.from !== "error",
    error: r.from === "error",
  };
}
