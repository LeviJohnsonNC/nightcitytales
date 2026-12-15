import { describe, it, expect } from "vitest";
import { participantReply, diversionReply } from "../creativePlan";
import { protectionIntent, reviseProtection } from "../protectionIntent";

// These are invented live rosters, with no mission IDs or authored tactics.
// A resolver has no right to create any of these people or places itself.
describe.each([
  {
    one: "older bouncer",
    two: "floor manager",
    protected: "bartender",
    first: "rink rail",
    second: "coat check",
  },
  {
    one: "stagehand",
    two: "conductor",
    protected: "violinist",
    first: "green room",
    second: "stage left",
  },
])(
  "plan revisions outside the office · $first",
  ({ one, two, protected: person, first, second }) => {
    const roster = {
      opponents: [
        { id: "a", name: one },
        { id: "b", name: two },
      ],
      people: [{ id: "p", name: person }],
    };
    it("keeps a beneficiary and a method through a change of audience", () => {
      const proposal = protectionIntent(
        "I challenge the " + one + " to keep their attention off the " + person + ".",
        roster,
      );
      expect(proposal).toMatchObject({ personId: "p", targetId: "a", method: "persuasion" });
      expect(
        reviseProtection("Aim it at the " + two + " instead.", roster, proposal!),
      ).toMatchObject({ targetId: "b", personId: "p", method: "persuasion" });
      expect(reviseProtection("Protect the " + two, roster, proposal!)).toBeUndefined();
      expect(
        reviseProtection("Switch to the " + two, { ...roster, opponents: [] }, proposal!),
      ).toBeUndefined();
    });
    it("uses a room's actual destinations and keeps the player's route out of a lure", () => {
      const destinations = [
        { id: "x", name: first },
        { id: "y", name: second, aliases: ["the other end"] },
      ];
      expect(diversionReply("Draw them toward the " + first + " instead.", destinations)?.id).toBe(
        "x",
      );
      expect(diversionReply("The decoy goes to the other end", destinations)?.id).toBe("y");
      for (const text of [
        "I leave through " + first,
        "Draw them to Reception",
        "Draw them to " + first + " or " + second,
        "Don't send them to " + first,
        "Draw them toward " + first + " then roll",
      ])
        expect(diversionReply(text, destinations)).toBeUndefined();
    });
  },
);

it("never picks a person by roster order when nicknames overlap", () => {
  const cast = [
    { id: "a", role: "listener", name: "Alex Green", aliases: ["Alex"] },
    { id: "b", role: "beneficiary", name: "Alex Wong", aliases: ["Alex"] },
  ] as const;
  expect(participantReply("Alex instead", cast)).toBeUndefined();
  expect(participantReply("Help Alex", cast)?.id).toBe("b");
  expect(participantReply("Address Alex", cast)?.id).toBe("a");
  expect(participantReply("Address Alex, then go", cast)).toBeUndefined();
});
