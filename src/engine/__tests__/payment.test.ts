/** What a finished job pays: what it was worth, or what the way it ended is worth, and no dice. */
import { describe, expect, it } from "vitest";
import { describePayment, jobPayment, settlementTransfer } from "../payment";

const closing = { brokerStanding: 0 } as Parameters<typeof jobPayment>[0]["closing"];

describe("what a job pays", () => {
  it("is the fee, all of it, for doing what was asked", () => {
    const out = jobPayment({ agreed: 1000, met: true, closing, item: "the crate of stock" });
    expect(out).toMatchObject({ key: "paid", agreed: 1000, paid: 1000, withheld: 0, roll: null });
    expect(out.text).toBe("The client paid for the crate of stock.");
    expect(describePayment(out)).toBe("1000eb paid in full.");
  });

  it("is nothing for not doing it, and says what stayed where it was", () => {
    const out = jobPayment({ agreed: 1000, met: false, closing, item: "the crate" });
    expect(out).toMatchObject({ key: "forgone", paid: 0, withheld: 1000 });
    expect(describePayment(out)).toBe("0eb of 1000eb — The crate stayed behind.");
  });

  it("is whatever the ending says when it says, more than agreed or less", () => {
    const pays = (n: number, met = true) =>
      jobPayment({ agreed: 1000, met, closing: { ...closing, pays: n, payment: "In cash." } });
    expect(pays(1400)).toMatchObject({ agreed: 1000, paid: 1400, withheld: 0, text: "In cash." });
    expect(pays(300)).toMatchObject({ agreed: 1000, paid: 300, withheld: 700 });
    expect(pays(250, false)).toMatchObject({ key: "paid", paid: 250, withheld: 750 });
    const alternate = pays(2000, false);
    expect(alternate).toMatchObject({ agreed: 1000, paid: 2000, key: "paid" });
    expect(describePayment(alternate)).toContain("2000eb paid · 1000eb agreed");
    expect(settlementTransfer(alternate, 50)).toEqual({ agreed: 2050, paid: 2050 });
    expect(pays(-5).paid).toBe(0);
  });

  it("carries what it did to whoever set it up, and is always whole eurobucks", () => {
    const out = jobPayment({
      agreed: 333.4,
      met: true,
      closing: { ...closing, brokerStanding: -1 },
    });
    expect(out.brokerStanding).toBe(-1);
    expect(out.paid).toBe(333);
    expect(jobPayment({ agreed: -500, met: true, closing }).paid).toBe(0);
  });
});
