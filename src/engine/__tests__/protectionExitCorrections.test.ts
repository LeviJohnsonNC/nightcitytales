import { expect, it } from "vitest";
import { protectionIntent, reviseProtection } from "../protectionIntent";

const roster = {
  people: [{ id: "courier", name: "Luz Varela" }],
  courier: "courier",
  opponents: [
    { id: "one", name: "Ganger 1" },
    { id: "two", name: "Ganger 2" },
  ],
};
const first = protectionIntent("I challenge Ganger 1 while Luz walks to the staff exit.", roster)!;

it("a named escape changes the intended way out without ordering the courier", () => {
  const next = reviseProtection("Luz walks to Reception instead.", roster, first)!;
  expect(next).toMatchObject({
    method: "persuasion",
    escape: "reception",
    personId: "courier",
    targetId: "one",
  });
  expect(next.note).toContain("Reception");
  expect(next.note).not.toContain("Staff entrance");
  expect(reviseProtection("The back entrance instead.", roster, next)).toMatchObject({
    escape: "staff",
  });
});

it.each([
  "Ganger 2 instead, Luz walks to Reception.",
  "Have Luz go to Reception instead.",
  "Send Luz through Reception instead.",
  "Ganger 2 instead, Luz goes to the other exit.",
  "Luz walks to the staff exit or Reception instead.",
])("keeps a stale challenge unavailable on a compound change or order: %s", (text) => {
  const next = reviseProtection(text, roster, first);
  expect(next?.goal).toBe("clarify");
  expect(next?.escape).toBeUndefined();
  expect(next?.method).toBeUndefined();
  expect(next?.targetId).toBeUndefined();
});

it("adds an exit to a confirmed protection plan, including after clarification", () => {
  const initial = protectionIntent("I challenge Ganger 1 to protect Luz.", roster)!;
  expect(initial.escape).toBeUndefined();
  const maintain = { method: "persuasion", personId: "courier", targetId: "one" };
  expect(reviseProtection("Luz walks to Reception instead.", roster, initial)).toMatchObject({
    ...maintain,
    escape: "reception",
  });
  expect(reviseProtection("Have Luz go to Reception instead.", roster, initial)?.goal).toBe(
    "clarify",
  );
  // After a rejected edit, the dialog supplies the last confirmed selection.
  expect(reviseProtection("Reception", roster, initial)).toMatchObject({
    ...maintain,
    escape: "reception",
  });
  expect(reviseProtection("Staff entrance", roster, initial)).toMatchObject({
    ...maintain,
    escape: "staff",
  });
});

it("asks for a fresh review if the selected opponent has left", () => {
  const lost = reviseProtection("Reception", { ...roster, opponents: [] }, first);
  expect(lost?.goal).toBe("clarify");
  expect(lost?.note).toContain("new diversion");
  expect(lost?.method).toBeUndefined();
});
