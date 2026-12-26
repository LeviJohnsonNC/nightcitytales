/** A home as a campaign keeps it, and what is still to be paid for it.
 *
 * The room is written in one place and the money in another, and a connection can drop between
 * the two. So the room is written with its bill: what there was, and what there will be. Whoever
 * reads it next can see whether the money ever moved, and move it. */
import { readHome, type HomeRoom } from "./room";

/** `sold` is money for the home itself, and is only owed once it has changed hands. */
export type Bill = { from: number; to: number; sold?: true };
export type KeptHome = {
  v: 1;
  /** Goes up by one each time, so that a page left open somewhere else can tell it is behind. */
  rev: number;
  /** Which open page wrote it. */
  by: string;
  /** What that writing took off the balance. */
  charge: number;
  bill: Bill | null;
  /** Spent on it, less what was sold, since the last line about it in the campaign's record. */
  tab: number;
  /** Where it is. Kept somewhere else, it is a room that has been moved out of. */
  at?: string;
  room: HomeRoom;
};

export function readKept(raw: unknown): KeptHome | null {
  const kept = raw as KeptHome | null;
  if (!kept || typeof kept !== "object" || kept.v !== 1) return null;
  const whole = (n: unknown): n is number => Number.isSafeInteger(n);
  const room = readHome(kept.room);
  if (!room || !whole(kept.rev) || typeof kept.by !== "string") return null;
  const { bill } = kept;
  return {
    v: 1,
    rev: kept.rev,
    by: kept.by,
    charge: whole(kept.charge) ? kept.charge : 0,
    bill: bill && whole(bill.from) && whole(bill.to) && bill.to >= 0 ? bill : null,
    tab: whole(kept.tab) ? kept.tab : 0,
    ...(typeof kept.at === "string" ? { at: kept.at } : {}),
    room,
  };
}
/** What the balance should be, once an unfinished bill has been seen to. If it is neither what it
 * was nor what it was going to be, it has moved since, and the benefit of the doubt is theirs.
 * What a home sold for is no part of this: that waits until it has been sold. */
export const settled = (kept: KeptHome | null, balance: number) =>
  kept?.bill && !kept.bill.sold && kept.bill.from === balance ? kept.bill.to : balance;

export type Writing = {
  room: HomeRoom;
  spent: number;
  rev: number;
  by: string;
  at: string;
  /** Bought over a counter, which has its own line in the record. */
  told?: true;
};
export type Written = { ok: true; kept: KeptHome } | { ok: false; reason: "behind" | "short" };
/** What to write, given what is there now. `spent` is everything since `rev`, so that sending it
 * again after a dropped connection charges for it once. */
export function writeKept(kept: KeptHome | null, balance: number, now: Writing): Written {
  const at = kept?.rev ?? 0;
  // One further on, and it was this page: the last try got there after all.
  const again = kept !== null && kept.rev === now.rev + 1 && kept.by === now.by;
  if (at !== now.rev && !again) return { ok: false, reason: "behind" };
  const from = settled(kept, balance);
  const owed = now.spent - (again ? kept.charge : 0);
  const to = from - owed;
  if (to < 0) return { ok: false, reason: "short" };
  return {
    ok: true,
    kept: {
      v: 1,
      rev: now.rev + 1,
      by: now.by,
      charge: now.spent,
      bill: to === balance ? null : { from: balance, to },
      tab: (kept?.tab ?? 0) + (now.told ? 0 : owed),
      at: now.at,
      room: { ...now.room, eurobucks: to },
    },
  };
}
