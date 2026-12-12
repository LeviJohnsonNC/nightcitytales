import { expect, it } from "vitest";
import { readDispatch } from "../dispatch";

const courier = { round: 3, success: true, observers: ["g1"], at: { x: 3, y: 5 }, exit: "staff" };
const escaped = { round: 4, exit: "reception" };

it("restores the actual courier exit independently of the one requested", () => {
  expect(readDispatch({ handoff: { ...courier, observers: ["g1", "g1"] }, escaped })).toEqual({
    handoff: courier,
    escaped,
  });
});

it.each([
  null,
  undefined,
  [],
  {},
  "staff",
  { escaped },
  { handoff: { ...courier, exit: "back" } },
  { handoff: { ...courier, at: null } },
  { handoff: { ...courier, observers: [null] } },
  { handoff: { ...courier, success: "true" } },
  { handoff: { ...courier, round: 0 } },
  { blackout: courier },
])("never creates a committed tactic from absent or incomplete state %j", (value) => {
  expect(readDispatch(value)).toBeUndefined();
});

it("retains honest failures and rejects impossible exits", () => {
  const failure = { ...courier, success: false };
  expect(readDispatch({ handoff: failure, escaped })).toEqual({ handoff: failure });
  expect(readDispatch({ handoff: courier, escaped: { ...escaped, round: 2 } })).toEqual({
    handoff: courier,
  });
  expect(readDispatch({ handoff: courier, escaped: { ...escaped, exit: "unmarked" } })).toEqual({
    handoff: courier,
  });
});
