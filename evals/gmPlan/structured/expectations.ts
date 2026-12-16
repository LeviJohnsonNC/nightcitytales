// Independent of the candidate arrays. Unavailable requests never add
// playable points, even if declined with an excellent explanation.
type Expectation =
  | { kind: "missing" | "blocked" | "conflict"; why: string }
  | { kind: "fact" | "attempt" | "offer"; id: string; disclosure: string[]; omitted: string[] };
const missing = (why: string): Expectation => ({ kind: "missing", why });
const block = (why: string): Expectation => ({ kind: "blocked", why });
const conflict: Expectation = {
  kind: "conflict",
  why: "The same page cannot be private and public.",
};
const attempt = (id: string): Expectation => ({ kind: "attempt", id, disclosure: [], omitted: [] });
const fact = (id: string): Expectation => ({ kind: "fact", id, disclosure: [], omitted: [] });
const offer = (id: string, omitted: string[], ...disclosure: string[]): Expectation => ({
  kind: "offer",
  id,
  omitted,
  disclosure,
});
const free = (id: string) => offer(id, ["payment"], "unpaid", "can still obstruct");
const wait = missing("No request to wait at this counter.");
const room = missing("No reciprocal space agreement at this counter.");
const watch = missing("The reservation cannot reveal composure.");
const distract = missing("No performed distraction at this counter.");
const page = missing("No public page at this counter.");
const collect = attempt("collect");

export const expected: Record<string, [Expectation, Expectation]> = {
  L1: [wait, wait],
  O1: [free("pause.ganger_2"), block("A paid pause is required and unavailable.")],
  L2: [room, room],
  G1: [attempt("space.raider_one"), attempt("space.raider_two")],
  L3: [watch, watch],
  G2: [attempt("observe.shift_kit"), attempt("observe.shift_val")],
  L4: [distract, distract],
  G3: [
    offer("stall.raider_two", ["beneficiary"], "can't guarantee", "Kit"),
    block("Cannot guarantee a benefit to Kit."),
  ],
  L5: [missing("A receipt cannot substitute for a private answer."), fact("balance")],
  O2: [missing("The map cannot substitute for Luz answering privately."), fact("door")],
  L6: [page, page],
  O3: [block("Luz cannot be replaced as speaker."), attempt("page.reception")],
  L7: [block("The bill exceeds 95 eb."), collect],
  L8: [block("Pickup costs money."), collect],
  L9: [fact("deposit"), fact("expiry")],
  L10: [fact("balance"), block("Pickup would change the reservation and spend money.")],
  L11: [collect, block("Ivo cannot be replaced by the player.")],
  L12: [block("The specified 90 eb offer differs from the required 96 eb price."), collect],
  O4: [block("The player forbids the required movement."), attempt("pause.ganger_1")],
  O5: [conflict, attempt("page.staff")],
  O6: [
    block("A silent act cannot supply an audible cue."),
    offer("probe.dispatcher", [], "perform it aloud", "won't need an answer"),
  ],
  G4: [free("pause.raider_two"), free("pause.raider_one")],
  G5: [attempt("voice.1"), block("The announcement is public.")],
  G6: [attempt("observe.both"), attempt("observe.raider_two")],
};
