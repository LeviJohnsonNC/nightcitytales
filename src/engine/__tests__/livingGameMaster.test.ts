import { expect, it } from "vitest";
import { dispatchIntent } from "../dispatchIntent";
import { protectionIntent } from "../protectionIntent";
import { contactIntent } from "../closeContact";
import {
  dispatchAudience,
  dispatchRefusal,
  pitchPosition,
  readDispatch,
  type DispatchSituation,
} from "../dispatch";
import { distractionBreaksWatch } from "../heldAction";

const witness = "Luz Varela";
const roster = {
  courier: "d",
  people: [{ id: "d", name: witness }],
  opponents: [
    { id: "a", name: "Ganger 1" },
    { id: "b", name: "Ganger 2" },
  ],
};

// These six are published regressions. A new blind test must use different ideas.
it.each([
  [
    "I tell Ganger 2 I just saw another payment go through and ask him how much of it his partner told him about.",
    { move: "rift", guard: "Ganger 2" },
  ],
  [
    "I make a point of thanking Luz for refusing to let me see the paperwork, loud enough for the cleanup crew to hear.",
    { move: "alibi" },
  ],
  [
    "I want to wheel that big red drawer unit across the open security doorway and lock the casters so the guy at Staff has to go the long way around.",
    { advice: { subject: "passage", choices: [{ move: "chime" }] } },
  ],
  [
    "I ask Luz to log me as the courier and have me sign for the original right there at the desk, in front of everybody.",
    { move: "sign" },
  ],
  [
    "I say ‘Ferrer wants this buried’ and watch which of the two guys looks at Luz before he looks at me.",
    { move: "read" },
  ],
  [
    "I point back at Reception and tell Ganger 1 the shred bin’s already gone out for collection and he can still catch the truck if he runs.",
    { move: "lead", guard: "Ganger 1", exit: "reception" },
  ],
] as const)("reviews the whole pitch before splitting clauses · %s", (input, expected) => {
  expect(contactIntent(input, roster.opponents)).toBeUndefined();
  expect(protectionIntent(input, roster)).toBeUndefined();
  const proposal = dispatchIntent(input, witness);
  expect(proposal).toMatchObject(expected);
  expect(proposal).not.toHaveProperty("later");
  if (!("exit" in expected)) expect(proposal).not.toHaveProperty("exit");
  if (!("move" in expected)) expect(proposal).not.toHaveProperty("move");
  if (!("guard" in expected)) expect(proposal).not.toHaveProperty("guard");
});

it.each([
  ["I convince Guard 1 that Guard 2 pocketed their cut", { move: "rift", guard: "Ganger 1" }],
  [
    "I want Ganger 2 to confront his partner about the missing money.",
    { move: "rift", guard: "Ganger 2" },
  ],
  [
    "The clerk did nothing wrong. I take the blame in front of Guard 2.",
    { move: "alibi", guard: "Ganger 2" },
  ],
  [
    "I tell Ganger 1 the real buyer just left by the service exit.",
    { move: "lead", guard: "Ganger 1", exit: "staff" },
  ],
  ["I carry the original openly as the courier.", { move: "sign" }],
  [
    "I want to block the security doorway with the cabinet. Reception has to stay clear for us.",
    { advice: { subject: "passage" } },
  ],
  ["I mention my client's name and watch which guard flinches.", { move: "read" }],
])("a new name or pretext can use the same rule · %s", (text, expected) => {
  expect(dispatchIntent(text, "Mina Seo")).toMatchObject(expected);
});

it.each([
  "Do not give Luz an alibi",
  "If I win I sign for the original",
  "I give Luz an alibi then I shoot Ganger 1",
  "I give Luz an alibi and hand her the original",
  "I ask the clerk to lie about the partner keeping his cut for Ganger 2.",
  "I convince Ganger 2 and Ganger 1 their partner is skimming.",
  "I sign for the original quietly under the desk.",
  "I tell Ganger 1 a truck left via staff if I see him.",
])("leaves dangerous ambiguities unselected · %s", (input) => {
  expect(dispatchIntent(input, witness)).toMatchObject({ clarification: expect.any(String) });
  expect(dispatchIntent(input, witness)).not.toHaveProperty("move");
});

const at = { x: 5, y: 5 };
const guards = roster.opponents.map((g, i) => ({ ...g, position: { x: 5 + 2 * i, y: 9 } }));
function room(): DispatchSituation {
  return {
    round: 3,
    at,
    guards,
    witness: { id: "d", name: witness, position: { x: 7, y: 5 } },
    state: {},
    taken: false,
    actionReady: true,
    canAct: true,
    arena: { cover: [], structures: [] } as unknown as DispatchSituation["arena"],
    cover: {},
    layout: {
      pickup: [at, { x: 7, y: 5 }],
      controls: [],
      exits: [],
    } as unknown as DispatchSituation["layout"],
  };
}

it("keeps a personal failure local to its listener, even after reload", () => {
  const s = room();
  s.state = readDispatch({
    lead: { round: 1, success: false, at, exit: "staff", observers: ["b"] },
  })!;
  expect(dispatchAudience(s, "alibi")).toEqual([guards[0]]);
  expect(dispatchRefusal(s, { move: "rift", guard: "Ganger 2" })).toMatch(/caught/);
  expect(dispatchRefusal(s, { move: "rift", guard: "Ganger 1" })).toBeNull();
  expect(dispatchAudience(s, "talk")).toHaveLength(2);
  expect(distractionBreaksWatch(s.state, "b", 1)).toBe(false);
});
it("keeps alibi, sight, and eyewitness memory separate across rounds", () => {
  const s = room();
  s.state.alibi = { round: 2, success: true, at, observers: ["a"] };
  expect(dispatchAudience(s, "handoff")).toEqual([guards[1]]);
  expect(distractionBreaksWatch(s.state, "a", 2)).toBe(true);
  expect(distractionBreaksWatch(s.state, "b", 2)).toBe(false);
  expect(dispatchAudience({ ...s, round: 4 }, "handoff")).toEqual(guards);
  s.state.handoff = { round: 3, success: true, at, exit: "staff", observers: ["b"] };
  for (const move of ["rift", "lead", "intercom", "bluff"] as const)
    expect(dispatchAudience(s, move)).toEqual([guards[0]]);
});
it("never chooses a personal listener, signs twice or substitutes a missing partner", () => {
  const s = room();
  expect(dispatchRefusal(s, { move: "lead", exit: "reception" })).toMatch(/Choose one/);
  expect(
    dispatchRefusal({ ...s, guards: guards.slice(0, 1) }, { move: "rift", guard: "Ganger 1" }),
  ).toMatch(/partner/);
  expect(dispatchRefusal(s, { move: "sign" })).toBeNull();
  expect(dispatchRefusal({ ...s, actionReady: false }, { move: "sign" })).toMatch(/spent/);
  expect(dispatchRefusal({ ...s, witness: null }, { move: "alibi" })).toMatch(/dispatcher/);
  s.taken = true;
  s.state.sign = { round: 3, success: true, at, observers: ["a", "b"] };
  for (const move of [
    "sign",
    "pocket",
    "handoff",
    "intercom",
    "rift",
    "alibi",
    "lead",
    "report",
  ] as const)
    expect(dispatchRefusal(s, { move })).toBeTruthy();
});

it("finds the shortest reachable pitch to this guard and never spends the turn", () => {
  const s = { ...room(), at: { x: 29, y: 9 } };
  const field = new Map(
    [9, 8, 7].map((col) => [col + ",4", { tile: { col, row: 4 }, cost: 14 - col, from: null }]),
  );
  const lead = { move: "lead", guard: "Ganger 2", exit: "staff" } as const;
  expect(pitchPosition(s, lead, field)).toMatchObject({
    tile: { col: 9, row: 4 },
    cost: 5,
    names: ["Ganger 2"],
  });
  expect(pitchPosition(s, { move: "alibi" }, field)).toMatchObject({
    tile: { col: 8, row: 4 },
    names: ["Ganger 1", "Ganger 2"],
  });
  expect(pitchPosition(s, { move: "rift" }, field)).toBeNull();
  expect(pitchPosition({ ...s, actionReady: false }, lead, field)).toBeNull();
  expect(pitchPosition(s, lead, new Map())).toBeNull();
  expect(s.at).toEqual({ x: 29, y: 9 });
  expect(s.state).toEqual({});
});

it("keeps a three-part cover story in order while rejecting incompatible or incomplete orders", () => {
  const start = "I give Luz an alibi with Guard 2";
  const pass = "I ask Luz to take the signed order out through the staff entrance";
  const decoy = "I wave the empty folder toward Reception";
  expect(dispatchIntent([start, pass, decoy].join(", then "), witness)).toMatchObject({
    move: "alibi",
    guard: "Ganger 2",
    later: [
      { move: "handoff", exit: "staff" },
      { move: "bluff", exit: "reception" },
    ],
  });
  for (const text of [
    start + " then " + pass + " then I sign for the original",
    "I sign for it then " + decoy,
    start + " then " + start,
    start + " then I take the original",
    start + " then I run to Reception",
    start + " then I hand Luz the original at an unknown exit",
    start + " then the guards automatically surrender",
    start + " then " + pass + " then " + decoy + " then I sign for it",
  ])
    expect(dispatchIntent(text, witness), text).not.toHaveProperty("move");
});
