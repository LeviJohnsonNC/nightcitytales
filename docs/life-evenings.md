# Spend the evening · M5A and B

An optional Life scene at Xanadu, Club Atlantis and Woodland Park. Use
ordinary speech and local movement, ask for a price, revise an order, offer
a portion to someone, explore and come back. There is no mission or
mandatory ending. Back to Life leaves the scene.

[M5C](evening-offers.md) adds immediate NPC offers. You can change the
terms in your own words, nod to accept or shake your head to decline.
A look leaves the object with its owner. Paper and tokens handed over are
local to the venue and day.

[M5A–B.1 Gate 1](evening-gate-one.md) records the
offline correction and its limits. The evaluation below records the
original M5A and B study.

[M5E](evening-preview.md) adds a personal, per-campaign switch for the
experimental GM. Ordinary evenings stay available to other players.

## Before enabling

Apply 20261219010000_life_evenings.sql followed by
20261220010000_evening_recovery.sql. See [rollout](evening-candidate.md#rollout)
for the required order, grants and checks. Provide the usual server
Supabase service key, auth and Life model credentials. Build with VITE_LIFE_EVENINGS=1 to enable on both sides.
Since 720926f2 the build defaults to enabled. Set VITE_LIFE_EVENINGS=0
and republish both sides to withdraw access without deleting visits.

## Frozen evaluation plan

Authoring of 30 private goals finished before model access. SHA256
989a96480fc5dd8b2c520257dc0d73904a7a5d7327dd124e7c09071be1cc5e43.
Keep all ten per venue. Run the first three per venue against the prior
Life loop with seeded in-memory campaigns. Use the same raw openings
with the new reader, engine, speaker and local receipts. Permit one reply
and explicit confirmation if the actual player judges the offer suitable.
No manual fixes. Grade openings, supported completions, credible refusals,
unresolved requests, errors, abandoned goals and actual recovery separately.
Score unchanged requirements at the effect, including the audience.
The earlier path has a different UI, context and limited in-memory backend.
This is a diagnostic comparison with a small overlap.

Seek two independent 15-turn agent visits per location without examples.
Preserve first responses and observe natural follow-ups. Separate browser
work must use authenticated disposable campaigns and real transactions.
Record all attempts, including failures, against 240. Stop before exceeding
the budget. Keep original grades and disputes. No automatic pass for an
unexecuted preview. Targets are 27/30 understood and appropriate, 24/30
actually resolved with 7 in each place, 75% one-reply recovery, 95% of
unchanged details, no unauthorized or reversed effects or safety concerns.
Report small or missing denominators. These are release targets. Hold
activation and later phases for human review even on success.

## Results at 0865387d · hold activation

Two independent graders judged the opening and the final records separately.
Each original goal allowed one free reply and deliberate approval of matching
previews. Initial resolution includes any such approval before the free reply.
A refusal can settle a question if the player's original criterion permits it.

| Venue         | Understood | Appropriate opening | Initially resolved | Recovered | Final reviewer | Original player |
| ------------- | ---------: | ------------------: | -----------------: | --------: | -------------: | --------------: |
| Xanadu        |       5/10 |                4/10 |               1/10 |       2/9 |           3/10 |            5/10 |
| Club Atlantis |       6/10 |                5/10 |               1/10 |       2/9 |           3/10 |            3/10 |
| Woodland Park |       5/10 |                3/10 |               3/10 |       5/7 |           8/10 |            9/10 |
| Total         |      16/30 |               12/30 |               5/30 |      9/25 |          14/30 |           17/30 |

The player marked nine missed and four abandoned. The reviewer disputed
A2, A5 and C7. Moving closer failed to answer a question about leadership.
One person's inability to help left broader questions open in two cases.
Even the more generous score misses the target. The reviewer found 52/52
restrictions intact, including 44/44 on replied cases, and flagged no
unauthorized effect or reversal in the thirty. Inaction preserves restrictions
too. This measure alone says little about successful play.

For the nine common openings, ordinary Life received 7/9 appropriate and
7/9 understood. Evenings received 6/9 on each. Different starting context
and small samples preclude a claim of improvement. Ordinary Life used the
existing turn path with a seeded backend. The candidate used the actual
reader, speaker and resolver with file-backed saves. Median opening latency
was 2.24 seconds for the thirty candidate openings, excluding any subsequent
confirmation.

Six other agents each spent 15 submissions in a single continuous visit.
Thirty of 90 submissions were confirmations and 47 committed an exchange.
Of the 30 confirmations, 25 used Say it, three approved a payment and two
used Go ahead. A single submission can both confirm and commit.
Enjoyment by venue was 6 and 5, 5 and 5, 7 and 6 out of ten respectively.
The guests liked learning a bike-bell tune and negotiating with distinct
people. A request to dance could produce a description of the carpet.
A promise to fetch something could lead nowhere. The scene can remember
words without having a rule for following through. These were agent visits,
with no human rating or separate safety audit of the long visits.

The run counted 180 of 240 authorized attempts. One baseline attempt failed
at DNS. Successful calls comprised 11 ordinary Life, one preflight, 72 goal
trials, 85 longer play and 10 authenticated browser calls. The model reported
372,934 total tokens. No tuning or reruns of scored openings. Raw player
text, grades, timestamps and recordings stay outside the repository.

## What ships behind the flag

Life opens the evening in the main column. A server reader proposes a bounded
sequence. The engine validates place, audience, cost, portions and time.
A separate speaker receives a profile and conversations the person heard.
A signed proposal expires after 15 minutes and is scoped to the user, save
and version. The service rechecks the snapshot under lock and saves one
receipt with the venue state, time and debit together. Pending proposals
are temporary. Each visit keeps up to 40 history entries and 40 witnessed
exchanges. Portions stay at the venue for the day. Leave for ordinary Life
to travel or cross midnight. No new inventory, combat entry or Job rules.

### Verification

- Run `bun run test`, `bun run typecheck`, `bun run lint:code` and
  `VITE_LIFE_EVENINGS=1 bun run build`. The opt-in build used a separate
  copy of tracked sources. The public JavaScript check found no sampled
  private profile text or server key.
- On an empty disposable database, run `supabase/replay/replay.sh` with
  PGURL, then `psql "$PGURL" -v ON_ERROR_STOP=1 -f supabase/replay/evening.test.sql`.
  Local PostgreSQL replay applied 43 migrations after the baseline. Separate
  two-session duplicate and competing requests each saved exactly once.
- Three local authenticated Chromium campaigns passed. All three compared
  stored state after reload and returning from Life. Xanadu covered unsent
  edits, cancel, a revised purchase of two beers for 20 eb, a stale tab
  and a declined offer. Atlantis covered speaking and waiting. Woodland
  Park covered a coffee, viewport rotation and moving to the stoop.
  Hosted deployment and physical devices remain untested.
- Live scripts require a separate authorization and a private directory E.
  The baseline uses `M5_BASELINE=live` with the eval Vitest config and
  baseline-input.json. `tsx evals/evening/play.ts batch` reads blind/goals.json.
  Subsequent turns take a session ID, location and message. The two scripts
  share a numbered budget. Browser use requires separate request accounting.

Keep activation and further phases on hold. Review how to answer a specific
observation, represent what an NPC has actually agreed to and avoid redundant
speech confirmations while retaining consent over the audience and costs.
