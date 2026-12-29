/**
 * Somebody out of the new interview, for tests: whatever they answered, saved the way the
 * creator saves it, with the rows of the old Lifepath filed beside it.
 */
import {
  CAST_PLAN_KEY,
  DANGERS,
  enemiesOffered,
  enemyOf,
  enemyRecord,
  fixerCandidates,
  friendEntry,
  friendOf,
  friendsOffered,
  ORIGINS,
  payersOffered,
  suppliersOffered,
  WANTS,
  YOU_KEY,
  type You,
} from "@/engine";
import type { FullCharacter } from "@/lib/backend";
import { makeCharacter } from "@/features/life/__tests__/lifeTurnHarness";

type Answers = Partial<Omit<You, "payer" | "supplier">> & {
  seed?: number;
  fixer?: string;
  friend?: string;
  enemy?: string;
  ripperdoc?: string;
  landlord?: string;
  old_flame?: string;
  payer?: string | null;
  supplier?: string | null;
};

export function madeCharacter(said: Answers = {}): FullCharacter {
  const { seed = 41, fixer = fixerCandidates(seed)[0]!, ...rest } = said;
  const { ripperdoc, landlord, old_flame, ...more } = rest;
  // Nobody picks these at creation. A test does.
  const others = Object.entries({ ripperdoc, landlord, old_flame }).filter(([, name]) => name);
  const { friend = friendsOffered(seed)[0]!, enemy = enemiesOffered(seed)[0]!.name, ...you } = more;
  const danger = you.danger ?? DANGERS[0]!.level;
  const base = makeCharacter();
  return {
    ...base,
    finance: { ...base.finance, eurobucks: 500 },
    lifepath: {
      general: {
        friends: [friendEntry(friendOf(friend)!)],
        enemies: [enemyRecord(enemyOf(enemy)!, danger)],
        [CAST_PLAN_KEY]: { seed, picks: { fixer, friend, enemy, ...Object.fromEntries(others) } },
        [YOU_KEY]: {
          from: ORIGINS[0]!.id,
          want: WANTS[0]!.id,
          payer: payersOffered(seed, fixer)[1]!.id,
          supplier: suppliersOffered(seed)[0]!.id,
          ...you,
          danger,
        },
      },
    },
  } as unknown as FullCharacter;
}

/** The first seed somebody turns up on, for a card the dice do not deal every time. */
export function seedWhere(dealt: (seed: number) => boolean): number {
  for (let seed = 1; seed < 4000; seed += 1) if (dealt(seed)) return seed;
  throw new Error("nobody deals that card");
}
