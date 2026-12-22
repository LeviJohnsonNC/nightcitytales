# Spend the evening

> Switched off since 22 December 2026. [One GM](one-gm.md) runs these three places in
> ordinary Life. `VITE_LIFE_ONE_GM=0` and a rebuild brings this back.

An optional Life scene at Xanadu, Club Atlantis and Woodland Park. Say what you
do and say in your own words. There is no mission and no required ending. **Back
to Life** leaves whenever you like.

## It just happens

Since 21 December 2026 **nothing in an evening asks for confirmation.** The
owner's words, after playing: "this is a roleplaying game, I want flavor, I want
style, I want interesting prose." Don't bring back a review step, a proposal, a
pending draft or a switch. `turn.test.ts` holds the messages he typed.

1. **Read.** One call (`reader.ts`) turns the whole message into ordered acts.
   It fills obvious gaps, so an order at the bar goes to the bartender.
2. **Hold it to their words.** `faithful.ts` drops what they didn't say. Only an
   item they named or clearly meant is bought, one of it unless they gave a
   number, at the listed price. A price question buys nothing. An attack or a yes
   to terms has to be theirs too.
3. **Settle.** `engine/evening.ts` carries the acts out in order. One that can't
   happen fails by itself and the rest goes on. Going to somebody is part of
   talking to them. Things ordered together are one round of time.
4. **Write.** One call (`scene.ts`) writes the scene, dialogue and prose
   together, from what actually happened. A scene has at most one speaker, who
   gets only what they could know, so a message to two people is two calls. A
   version that names a made-up price or gives away what wasn't given is asked
   for once more. If that fails too, a plain account is shown. **The turn is never
   lost to the writing.**
5. **Save.** Evening, clock, cash and receipt in one transaction, as before.

**Play stops for three things, always inside the scene:** one missing choice that
only the player can make ("Beer or soda?"), somebody's offer, threat or terms, and
a private remark that others would hear. An interruption ends the turn there.
Whatever they typed after it doesn't happen and costs nothing. A private remark
simply goes unsaid, and the rest of the message carries on.

## Leaning on somebody

The owner asked for this after playing: trying to talk a bartender out of
something should be a chance to use the character's Skills. It is an opposed
check, as printed: STAT + Skill + 1d10 against theirs, and the player has to beat
them. `engine/eveningCheck.ts` owns it, with its numbers in
`data/rules/evening-checks.json` (house rule, server only).

| Approach   | Player rolls  | They resist with |
| ---------- | ------------- | ---------------- |
| persuade   | Persuasion    | Persuasion       |
| deceive    | Acting        | Human Perception |
| bribe      | Bribery       | Persuasion       |
| intimidate | Interrogation | Persuasion       |

- **The game decides what a roll can win, never the GM.** Something off their
  menu on the house, a look at or the loan of something of theirs that could be
  handed over, what they know, or a change in how the night's trouble goes.
  Anything bigger gets no roll, and they say no in the scene.
- **One try per ask, per person, per night,** won or lost. Rewording it doesn't
  buy another roll.
- **It rolls by itself** unless the stakes are high: a bribe, or trouble in the
  room. Then the scene stops before they answer and a **Roll** button shows the
  odds. Doing something else lets it go.
- A bribe is paid only if it works, at a figure the player typed. Its size helps
  or hurts. A serious wound counts against the player.
- The roll shows under the scene, with the arithmetic a click away. The prose
  never mentions dice.

Not yet: Luck, IP for checks, and physical attempts like picking a pocket.

## The rest

Portions stay at the venue for the day. Leave for ordinary Life to travel or cross
midnight. The room, people and prices fold away after the first exchange.

At Xanadu an evening can become [a fight and back](xanadu-one-night.md).

## Enabling

Apply 20261219010000_life_evenings.sql, 20261220010000_evening_recovery.sql and
20261221010000_evening_fight.sql in that order. See
[rollout](evening-candidate.md#rollout) for grants and checks. It needs the usual
Supabase service key, auth and Life model credentials. The build enables evenings
by default. Set VITE_LIFE_EVENINGS=0 and republish both sides to withdraw access
without deleting visits.

# History · the first study

Everything below describes the build it names. Confirmations, signed proposals
and the Experimental GM are gone.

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
  baseline-input.json. The scripts for the old
  evening reader were removed with it.
