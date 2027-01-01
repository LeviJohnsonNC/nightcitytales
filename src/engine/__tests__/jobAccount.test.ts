import { describe, expect, it } from "vitest";
import { jobAccount, readJobAccount } from "../jobAccount";

const start = { type: "mission_started", data: { openingCash: 400 } };
const action = (data: unknown, summary = "") => ({ type: "life_action", data, summary });
const ending = (ended: string, seq: number) => ({
  type: "job_moved",
  seq,
  data: { job: { missionId: "quick", day: 1, ended } },
});

describe("cash between agreement and settlement", () => {
  it("keeps payment separate from spent cash, cash in hand and unrelated activities", () => {
    const sale = action({ moveSeq: 18, jobCash: 215 });
    const account = jobAccount(
      [
        start,
        ending("sold", 1),
        action({ moveSeq: 1, jobCash: 215 }),
        start,
        { type: "story_moved", seq: 14 },
        action({ moveSeq: 14, jobCash: -100 }),
        action({ spent: true, amount: 20 }),
        ending("sold", 18),
        sale,
        sale,
        action({ moveSeq: 1, jobCash: -25 }),
        action({ spent: true, amount: 50 }),
      ],
      445,
      50,
    );
    expect(account).toEqual({ sale: 215, spent: 120, transfer: 50, change: 95, other: -50 });
    expect(readJobAccount({ account })).toEqual(account);
  });

  it("counts a cost attached to a decisive move, and no later moves", () => {
    expect(
      jobAccount(
        [
          start,
          {
            type: "story_moved",
            seq: 12,
            data: { story: { missionId: "story", day: 1, ended: "done" } },
          },
          action({ moveSeq: 12, jobCash: -400 }),
          ending("sold", 14),
          action({ moveSeq: 14, jobCash: 999 }),
        ],
        0,
        0,
      ),
    ).toEqual({ sale: 0, spent: 400, transfer: 0, change: -400, other: 0 });
  });

  it("does not report uncredited proceeds, or invent an opening balance", () => {
    const legacy = [
      { type: "mission_started" },
      action({ amount: 20 }, "Paid 20eb — a cab"),
      ending("sold", 9),
    ];
    expect(jobAccount(legacy, 720, 0)).toEqual({
      sale: 0,
      spent: 20,
      transfer: 0,
      change: null,
      other: null,
    });
    const sold = action({ amount: 320 }, "Sold the item");
    expect(jobAccount([...legacy, sold], 720, 0).sale).toBe(320);
    expect(jobAccount([...legacy, { type: "mission_completed" }, sold], 720, 0).sale).toBe(0);
    expect(jobAccount([start, ending("delivered", 1), sold], 400, 320)).toEqual({
      sale: 0,
      spent: 0,
      transfer: 320,
      change: 320,
      other: 0,
    });
  });

  it("handles a quiet zero and drops unbalanced totals from old or damaged receipts", () => {
    const account = jobAccount([{ type: "mission_started", data: { openingCash: 0 } }], 0, 0);
    expect(account).toEqual({ sale: 0, spent: 0, transfer: 0, change: 0, other: 0 });
    expect(readJobAccount({})).toBeNull();
    expect(readJobAccount({ account: { ...account, spent: -1 } })).toBeNull();
    expect(readJobAccount({ account: { ...account, transfer: 160 } })).toEqual({
      ...account,
      transfer: 160,
      change: null,
      other: null,
    });
  });
});

it("separates a payoff from two combat awards and ignores a repeated receipt and a later fight", () => {
  const fight = (encounterId: string, spent: number, earned: number) => ({
    type: "life_fight_settled",
    data: { encounterId, fightCash: { spent, earned } },
  });
  const money = jobAccount(
    [
      start,
      fight("standoff-a", 90, 0),
      fight("b", 0, 60),
      fight("b", 0, 60),
      ending("delivered", 44),
      fight("old", 0, 90),
    ],
    370,
    500,
  );
  expect(money).toEqual({ sale: 0, spent: 90, fightPay: 60, transfer: 500, change: 470, other: 0 });
  expect(readJobAccount({ account: money })).toEqual(money);
});
