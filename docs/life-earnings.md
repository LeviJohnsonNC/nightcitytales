# Earning eddies in Life

## Try it from 0eb

Pick **Suggest actions**. Asking costs nothing. The lead gives a real location, the
walk, hours and pay. An open factory can hire any Role without a deposit, gear or
a roll. At The Tool Crib, **Look for a shift** spends an hour finding out about
sorting returns. **Take the shift at The Tool Crib** goes straight to the work.
Walking costs time and no eddies. The shift itself pays 50eb for four hours.
A Job offer can time out while you work. It stays your decision.

To try a different idea, type it into Life. At a club with a silent PA, the
manager wants the crowd to stay. Offer to repair the amp, enlist a willing
contact with a spare rig or put on your own set. Or skip the manager and offer
the people in line portraits for tips. The customers, the work and the equipment
you bring matter. You can try something the game has never suggested.

| Who pays                   | Outcome                                          | Time               |
| -------------------------- | ------------------------------------------------ | ------------------ |
| Shift lead                 | 50eb guaranteed, one shift a day across the city | 4 hours            |
| Business with an open need | 100eb for beating DV 13                          | 2 hours either way |
| Customers in a crowd       | 75eb for beating DV 13                           | 2 hours either way |

These are trial house rules. The business and the crowd have separate budgets.
A rolled attempt uses that opening for the day, even if it fails. Rephrasing the
proposal or switching Skills cannot reopen it. A refusal before the dice leaves
it available. The engine checks doors, audience hours, the Skill and any required
kit. A borrowed item must have a willing contact, and goes back after the work.
A failed save spends nothing.

Work, cash finds and winning wagers share a 150eb daily ceiling. A loss costs the
covered stake and leaves the amount already earned unchanged. You see the full
wage before you roll. Your earnings count on the day you began, even if you finish
after midnight. Job fees, actual sales and money returned on a loan stay outside
this limit. A 600eb Job pays four days of maximum Life income in one settlement.

## What to verify

- From zero, earn 100eb and take it to an armorer for a Light Armorjack. In a
  separate campaign spend the same earnings on a two-seat sofa at home.
- Pin a Neural Link with 420eb on hand. Earn 100eb, check **Within reach** and
  visit an available ripperdoc. After installation check the implant, Humanity
  and 20eb balance on reload.
- Ask for a local gig with a Job pending. Take a local shift, then ask the
  fixer separately. Check that only the player can take or decline the Job.
- Offer an unpaid favor, name an imaginary customer, or try to take photos
  without a camera. Each should leave the wallet unchanged.

## Balance test

Run `bun run tools/pacing/life-income.ts` from the repository root. This is a
sensitivity test with 192 matched seeds per policy. The calendars use the wire
die and its broke and chasing modifiers, the game's Job selection, tier, fees,
settlement, check dice, walking times, healing rate and prices. Everyone starts
with 0eb, a container in New Westbrook and Kibble. Keep the familiar district
for Job selection fixed at The Glen, with no faction enemies or fixer penalties. The first month is free. Deduct
1,100eb on day 60 and again on day 90. No sales, loans, crafting or starting
assets count as earnings.

The schedule is an assumption. On average one day in five is idle. Life takes a
shift and pitches a two-hour show in the evening. Jobs asks around once on each
free day and takes every offer. Mixed also takes local work on quiet days. Each
policy uses a Skill Base of 10 against DV 13. The stress pair uses Base 14 and
no idle days. If the show fails, the repeat earner tries the crowd too. The
harder Job case uses Base 8.

Model a quick Job, a generated story and a longer written one as 1, 2 and 4
active days and 10, 18 and 35 turns respectively. Charge turns on acceptance and
pay only on completion. Approximate the outcome with one decisive roll. Each
finished Job consumes 10eb of ammunition. A quarter of successes and half of
failures also cost 20eb of armor repair and 6 or 12 HP respectively. Recover
at BODY 6 before taking more work. Costs become liabilities if unpaid. These
durations and injury rates are estimates. The run does not play out combat,
individual negotiated endings or model conversations.

### Results

Median net eddies per elapsed day, after expenses and bills. Each column is the
median of that measure across the same 192 seeds. Affordability means the first
day the balance covers the price, before making any purchases.

| Schedule              | 30 days | 60 days | 90 days | Per turn at 30 / 90 | First day at 100 / 500eb |
| --------------------- | ------: | ------: | ------: | ------------------: | -----------------------: |
| Life                  |   98.33 |   80.00 |   72.78 |       23.88 / 18.00 |                    1 / 5 |
| Jobs                  |  109.50 |  120.75 |  151.33 |       19.67 / 28.59 |                    2 / 2 |
| Mixed                 |  127.50 |  141.50 |  172.50 |       19.86 / 27.93 |                    1 / 2 |
| Expert repeating Life |  147.50 |  129.17 |  122.78 |       28.37 / 23.66 |                    1 / 4 |
| Expert taking Jobs    |  188.33 |  254.33 |  286.00 |       26.68 / 43.98 |                    1 / 1 |
| Harder Jobs           |   69.50 |   75.00 |   94.94 |       11.90 / 18.64 |                    4 / 4 |

At 30 days, ordinary Jobs saw a median five offers, five quiet searches, one
failed Job and two recovery days. Life worked 24 shifts and pitched 24 shows.
Mixed play filled five quiet days with local work. At 90 days the median net
balances were 6,550eb for Life, 13,620eb for Jobs and 15,525eb for mixed play.

Jobs led on elapsed days in both matched comparisons. Even perfect Life play
tops out at 4,500eb gross in 30 days, below the expert Job median of 5,650eb net.
Life gets to 100eb sooner in the ordinary schedule and does better per estimated
turn in month one. The comparison includes a return walk each local night but
counts no extra turns for waiting until the evening or sleeping. Individual Jobs
can fail. In the harder run four of 192 characters fell short of a bill by day 90.
These are reasons to keep local work useful. The next thing to measure with
players is how many turns a Job takes and how often they actually repeat a shift.

## Model and save checks

The GM harness passes a player's unsuggested words through the strict play schema,
a fixed winning roll where there is one, settlement and reload. The script checks
the payer, exact wallet delta, one receipt, no unintended Job decision and zero
unearned cash. Run it offline with
`EARNINGS_EVAL=offline bun run eval evals/oneGm/earnings.eval.ts`. Choose the
second set with `EARNINGS_SET=follow-up` or the integration set with
`EARNINGS_SET=integration`. Live mode needs separate approval, a private output
directory, credentials and an explicit spending limit.

- The first live set at a club and market paid 8 of 10. A drawing pitch lacked
  supplies and the alternate spelling of Wardrobe & Style failed to resolve.
  Replaying those replies offline with the alias paid 9 of 10. The artist now
  gets an explanation of the missing supplies.
- Ten fresh ideas at the same two venues paid 10 of 10. The six negative
  controls reused cached replies. After integrating the trust changes, four
  additional pitches paid at a pharmacy, bar, studio and factory. Six newly
  generated negative controls left both wallet and Job decisions unchanged.
- Follow-up and integration runs used live first readings and a scripted
  post-roll voice. These small samples exercise interpretation and persistence,
  not a general success rate. All use isolated campaigns and no hosted saves.

The browser test `bun run test:browser e2e/life-earnings.spec.ts` uses the Life
screen with a local campaign, scripted replies and fixed dice in Chromium at a
desktop size and a phone size. It does not require a production account.

## Saves and deployment

The change requires [the income migration](../supabase/migrations/20261229010000_life_income.sql).
It was applied to the live project on 29 December 2026 as `drizzle/migrations/0040_life_income.sql`.
Apply it through the normal deployment process and confirm both authenticated
RPCs on the target before testing there. The app checks for `life_income_day`
before offering paid work. A missing RPC leaves the older find and wager path
available. Other failures surface to the player. No existing save needs rewriting.

The reader includes old cash receipts and the open quote, independently of the
200-event narrative window. `apply_life_income` locks the campaign, checks stale
terms, the daily balance and a unique opportunity, then writes the outcome in
one transaction. Travel has its own receipt. A retry reuses the payment. A
midnight finish records the new day. A saved roll can show its receipt even if
the next narration fails. A quote left behind when another tab changes the
place or time stops blocking fresh attempts.

The game still trusts the client engine for dice and campaign state, as in
ordinary Life. The database enforces ownership and transaction consistency.
In a disposable database run the [migration replay](../supabase/replay/README.md)
and `supabase/replay/life-check.test.sql`. It includes the income checks.
