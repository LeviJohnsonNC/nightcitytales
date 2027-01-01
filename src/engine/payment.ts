/**
 * What a finished job hands over, and what it does to whoever set it up.
 *
 * The player settles this by how the job ends: the ending says whether it was done, and a
 * story's ending can say what it pays instead of what was agreed. Pure, and no dice: a fee
 * that shrank by itself after the work was done was never anything the player did.
 */
import type { JobClosing } from "./openJob";
import type { OracleResult } from "./oracle";

export type PaymentOutcome = {
  key: string;
  text: string;
  /** What was agreed. */
  agreed: number;
  /** What actually reaches the character. */
  paid: number;
  /** The difference, as a positive number. */
  withheld: number;
  /** What this does to the broker's standing, when it does anything. */
  brokerStanding: number;
  roll: OracleResult | null;
};

export function jobPayment(input: {
  agreed: number;
  /** Whether they did what they were asked to. */
  met: boolean;
  closing: JobClosing;
  /** What they went to get, on a job about a thing. */
  item?: string | undefined;
}): PaymentOutcome {
  const { met, closing, item } = input;
  const fee = Math.max(0, Math.round(input.agreed));
  const paid = Math.max(0, closing.pays ?? (met ? fee : 0));

  const told = met
    ? item && `The client paid for ${item}.`
    : item && `${item[0]!.toUpperCase()}${item.slice(1)} stayed behind.`;
  return {
    key: paid > 0 || met ? "paid" : "forgone",
    text: closing.payment ?? told ?? (met ? "The client paid up." : "Nobody pays for half a job."),
    agreed: fee,
    paid,
    withheld: Math.max(0, fee - paid),
    brokerStanding: closing.brokerStanding,
    roll: null,
  };
}

/** The settlement RPC bounds the whole transfer by the authorized amount.
 * Contract terms stay on the receipt even when an ending pays more. */
export function settlementTransfer(payment: PaymentOutcome, extra: number) {
  return {
    agreed: Math.max(payment.agreed, payment.paid) + extra,
    paid: payment.paid + extra,
  };
}

/** "1,250eb agreed, 750eb paid" for the ledger. */
export function describePayment(outcome: PaymentOutcome): string {
  if (outcome.paid > outcome.agreed)
    return `${outcome.paid}eb paid · ${outcome.agreed}eb agreed. ${outcome.text}`;
  if (!outcome.agreed) return "Nobody was paying.";
  if (outcome.withheld === 0) return `${outcome.paid}eb paid in full.`;
  return `${outcome.paid}eb of ${outcome.agreed}eb — ${outcome.text}`;
}
