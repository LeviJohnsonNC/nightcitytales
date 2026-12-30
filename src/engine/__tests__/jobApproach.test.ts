/** Your part in a job, said from the rows and never by a model. */
import { describe, expect, it } from "vitest";
import { attackEventData, coverAttackerData, jobApproach, readSettlement } from "@/engine";

let seq = 0;
const event = (type: string, summary: string | null, data: unknown = {}) => {
  seq += 1;
  return { id: `e${seq}`, seq, type, summary, data, beat_id: null };
};

describe("your part", () => {
  const incoming = event("attack", "Roll vs DV", {
    attacker: "Lookout",
    target: "River",
    hit: false,
  });
  const own = event(
    "attack",
    "Roll vs DV",
    attackEventData({
      attacker: "River",
      target: "Enforcer",
      hit: false,
      margin: -2,
      playerAttack: true,
    }),
  );
  const cover = event("cover_damaged", "Miss", coverAttackerData("Lookout", false));
  const start = event("mission_started", null);
  it("does not infer restraint from an unreadable receipt", () => {
    expect(jobApproach([event("attack", "Unknown")], "River")).toMatch(/could not be attributed/);
  });

  it("reconciles the attack account with the cost of a mixed encounter", () => {
    const events = [own, cover, start, incoming, incoming, incoming, cover];
    expect(jobApproach(events, "River")).toContain(
      "You made no attacks. Others made 4 attacks. All sides combined · 3 shots at people · 1 attack on cover.",
    );
    const melee = event(
      "attack",
      "Melee",
      attackEventData({
        attacker: "River",
        target: "Lookout",
        hit: false,
        margin: -1,
        playerAttack: true,
        attackStyle: "melee",
      }),
    );
    events.push(melee);
    expect(jobApproach(events, "River")).toContain(
      "You made one attack. Others made 4 attacks. All sides combined · 3 shots at people · 1 attack on cover · 1 melee attack.",
    );
    expect(readSettlement({ events, playerName: "River" })).toContainEqual(
      expect.objectContaining({ observation: "loud", because: "3 shots at people" }),
    );
    expect(jobApproach([...events, event("attack", "Unknown")], "River")).not.toContain(
      "All sides combined",
    );
  });
});
