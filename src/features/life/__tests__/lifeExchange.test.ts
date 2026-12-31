import { describe, expect, it } from "vitest";
import { atAgreement, lifeExchange, playerWords, jobReceiptTurn } from "../lifeExchange";

function row(seq: number, type: string, summary = type) {
  return { id: String(seq), seq, type, summary, data: null };
}

describe("visible Life exchange", () => {
  it("keeps the caller for just the reply on either side of acceptance", () => {
    const first = [row(1, "mission_started"), row(2, "job_moved"), row(3, "life_narration")];
    expect(atAgreement(first, "3")).toBe(true);
    expect(atAgreement([row(0, "life_narration"), row(1, "mission_started")], "0")).toBe(true);
    for (const boundary of [
      "travelled",
      "day_began",
      "encounter_started",
      "player_input",
      "check_prompt",
      "mission_completed",
      "life_narration",
    ])
      expect(atAgreement([...first, row(4, boundary)], "3")).toBe(false);
  });
  it("keeps the cost through follow-up narration, stopping at a fresh action", () => {
    const input = row(3, "player_input", "I wait.");
    const reply = row(4, "life_narration");
    const events = [
      row(1, "mission_started"),
      row(2, "travelled"),
      input,
      reply,
      row(5, "skill_check"),
      row(6, "life_narration"),
    ];
    expect(jobReceiptTurn(events)).toBe(input.id);
    const button = {
      ...row(7, "life_narration"),
      data: { decision: "deliver", jobRequest: "deliver-2" },
    };
    expect(jobReceiptTurn([...events, button])).toBe(button.id);
    expect(lifeExchange([input, button], button).player).toBeNull();
    expect(jobReceiptTurn([...events, { ...button, data: { decision: "deliver" } }])).toBe(
      input.id,
    );
    expect(jobReceiptTurn([...events, row(7, "travelled")])).toBe("7");
  });

  it("removes the exact card instruction while retaining the player's own text", () => {
    expect(
      playerWords(
        "Inspect the parts. Test the connector.\n(ENGINE: this action leans on basic_tech. Propose a skill_check with that skillId and a DV from the published table, and stop. Do not decide what it turns up.)",
      ),
    ).toBe("Inspect the parts. Test the connector.");
    expect(playerWords("I ask the ENGINE about the parts.")).toBe(
      "I ask the ENGINE about the parts.",
    );
  });
  it("shows the input that produced the passage instead of an unanswered newer input", () => {
    const earlierInput = row(1, "player_input", "Hello.");
    const earlierReply = row(2, "life_narration", "Good evening.");
    const input = row(3, "player_input", "What came in?");
    const passage = row(4, "life_narration", "Something good.");
    const events = [
      earlierInput,
      earlierReply,
      input,
      passage,
      row(5, "player_input", "A new request"),
    ];
    expect(lifeExchange(events, passage)).toEqual({
      player: input,
      earlier: [earlierInput, earlierReply],
    });
  });

  it("keeps the departure's input with the arrival when both passages belong to one turn", () => {
    const input = row(1, "player_input", "Say goodbye and head home.");
    const departure = row(2, "life_narration");
    const trip = row(3, "travelled");
    const arrival = row(4, "life_narration");
    expect(lifeExchange([input, departure, trip, arrival], arrival, true).player).toEqual(input);
    expect(lifeExchange([input, departure, trip, arrival], arrival).player).toBeNull();
  });

  it("does not attach an old player line across another reply or a boundary", () => {
    const input = row(1, "player_input");
    const reply = row(2, "life_narration");
    const next = row(3, "life_narration");
    expect(lifeExchange([input, reply, next], next).player).toBeNull();
    expect(lifeExchange([input, row(2, "day_began"), next], next).player).toBeNull();
  });
});
