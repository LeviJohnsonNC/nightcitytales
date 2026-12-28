# The Game Master Understands the Situation

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

Milestone 2 follows the [two published samples](gm-follows-through.md#published-playtest-assessment).
The previous GM recognized ten of twenty intentions. Only two of those
ten resulted in something playable. The question for this milestone is
whether the player can get from a reasonable idea to a faithful preview
and correct it without losing the rest of the plan.

## Player checks

- Asking someone to forget a sighting for money keeps the deal in view.
  The GM explains why the game cannot buy silence. A pause can buy time.
  Check its listener, what they will do, the cost and the unspent cash.
  “Forget it” sets the proposal aside.
- A truce can have a condition about who leaves a document alone.
  Changing the pitch and narrowing the audience should keep that condition.
  A transfer that conflicts with it needs a new decision.
- A correction can name both the outgoing person and their replacement.
  Check the actual selected worker, opponent and approach. A mismatched
  outgoing name must leave the roll unavailable. Restore should recover
  the last choices. A new question about sightlines should end that contest.
- A single offer can be accepted in conversation. Several offers require
  a choice. Either path opens a free review. Only explicit confirmation
  at the current encounter version can commit.
- A public diversion toward a pickup can use the existing relay check.
  At the Shop bench, verify the destination and Acting or Basic Tech.
  Only the enforcer can pursue a false pickup. The crew's radio stays
  private. Check the station, spent attempt and unavailable enforcer.
  A different audience, private message or personal diversion has different
  consequences. The game cannot guarantee a delivery story or group lure.

## Attribution

Open **Game build** in the Journal or combat composer. Record the client
and server IDs before the first proposal and after refresh. Each ID is
the first 16 hex characters of a SHA-256 source digest computed by
`vite.config.ts`. It includes the application TypeScript, CSS, JSON, Vite
configuration, package manifest and lockfile. It excludes tests and the
generated route tree. It does not identify database migrations, provider
settings or artwork. Identical source can span multiple Git commits.

The server ID comes from a separate uncached GET when the details open.
An unavailable or different server ID leaves attribution unresolved.
Record it separately from the source label on each GM response.
The expected ID for the code at `cd3a2c65` is `ca69de6fd2d04be8`.
A later source change will produce a new ID.

### Published source check

On 15 December 2026 at 22:28–22:32 UTC, remote `main` was `1174e2fd`,
the merge of [#498](https://github.com/LeviJohnsonNC/nightcitytales/pull/498).
Its tree matched the PR head `9fd621fa`. Only documentation changed after
`cd3a2c65`. Recomputing the digest over 901 files in the merge gave
`ca69de6fd2d04be8`.

The [published game](https://nightcitytales.lovable.app/) referenced
`client-DMOWQLnz.js` and `index-BlZ0VOZH.js`. The latter loaded
`play._id-xHFTGKNT.js` for the play route. The client and play bundles both
contained that same revision. The public [server endpoint](https://nightcitytales.lovable.app/api/game-revision)
independently returned HTTP 200 and the same revision. No signed-in campaign
was opened. Each tester still needs to check their own tab before and after
the run.

Use the [reviewer worksheet](playtests/498/04-reviewer.md) to distribute the
two standalone blind briefs. Keep this page and all directed examples out of
both conversations until the independent reports are frozen.

## Evaluation

The fixed suite exercises production interpretation and validation with
synthetic requests. Each case must pass three times. One miss fails the
case and the command. No expected response or threshold was relaxed.

| Source               | Dispatch | Scene | Protection | Cases | Attempts |
| -------------------- | -------: | ----: | ---------: | ----: | -------: |
| #497 live b31de663   |    29/32 | 13/13 |        6/6 | 48/51 |  147/153 |
| #497 replay 76bd9eca |    30/32 | 13/13 |        6/6 | 49/51 |  148/153 |
| #498 live c29051b1   |    31/32 | 13/13 |        6/6 | 50/51 |  152/153 |

All 153 requests returned HTTP 200 from `gpt-5.6-sol`. The command exited

1. The first stamp challenge returned an uncertain reading and requested
   clarification. The next two produced the expected verification preview.
   The unsupported delegation and invented passage cases passed throughout.

The additional nightclub suite uses synthetic proposals, a real scene
fixture, the general reader, a reply and the resulting field controls.
Only the authenticated transport is replaced. It bypasses composer routing.
It checks the selected plan and unchanged encounter data. It cannot judge
fun, the quality of the prose or behavior on a published campaign.

All six live nightclub cases passed three times on 88600a56. Each of the
18 assisted first proposals was followed by a local change. They covered
a deal, resolve, visibility, improvised cover, a performance and a pause.
The same ten synthetic office examples used during #497 yielded six
exact previews, three relevant offers and one miss resolved in one reply.
That run made six live requests and used local handling for the other
decisions. This matches the earlier result on those examples. Neither
sample measures blind recovery.

The last implementation edit at cd3a2c65 keeps a new question separate
from a reference to an earlier offer. It also checks whether another
person was asked to make a public announcement. Replaying the 177 recorded
responses on that tree preserved the results above. The strict replay
exited 1 with the same single stamp challenge failure. No second live
sample is implied.

### Browser and code checks

On 88600a56 all 32 review checks passed in desktop and phone Chromium
profiles. The PA, speaker and method controls, protection replacement,
sightline change, expanded restore and distinct source IDs were exercised.
The separate acting suite passed 20/24 in the same two-worker run. The
desktop office fixture timed out on entry, the phone playback fixture
timed out after reload, and Instant measured 593 ms and 826 ms against
the unchanged 300 ms target. Those are fixture timings on a cloud host.
They do not establish whether a published build is slower.

On cd3a2c65 the four failures were rechecked with one browser worker.
Both fixture timeouts cleared. Phone Instant passed at 187 ms. Desktop
Instant still missed at 429 ms, including 426 ms of presentation. No
scheduled reaction or playback report remained. Compare main and the
branch on the same idle machine before attributing the difference to a
code change.

GitHub Actions passed 5,852 tests, typecheck, lint with ten warnings,
formatting and migration replay at 88600a56. The final changes passed
60 focused tests on cd3a2c65. [PR head CI](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/49660387029)
passed at 9fd621fa. See [the merged PR](https://github.com/LeviJohnsonNC/nightcitytales/pull/498)
for build and browser rechecks. No hosted campaign was opened.

### Reproduction

Set `DISPATCH_ROUTES_ONLY=1` in place of the live settings for free
routing checks. Live runs require server credentials and spend provider
credit. Run them sequentially.

```sh
NODE_USE_ENV_PROXY=1 REPEAT=3 npm run eval -- evals/dispatch.eval.ts evals/scene.eval.ts evals/protection.eval.ts
NODE_USE_ENV_PROXY=1 REPEAT=3 npm run eval -- evals/situation.eval.ts
```

## Published playtest assessment

**Milestone 2 failed in both settings.** The two 15 December 2026 agent
samples used separate saves in a shared Chrome profile. Both agents saw
prior summaries. Each original conversation later reviewed both runs.
These are two samples and two opinions on the same evidence. Both IDs
matched `ca69de6fd2d04be8` before and after reload in the two independent
runs and their directed follow-ups. The visible boards, resources, custody
and Journals survived. No unintended execution was observed.

The [test protocol](playtests/498/04-reviewer.md) kept first grades fixed.
The 20 first inputs and their 20 reopenings match the frozen sentences.
The transcripts and timing records agree with the two audits on 59 observed
reviews. Garage 04 reached a normal-turn warning twice. Its reply was
blocked and remains in the opportunity count.

| Original tester grades            |  Office |  Garage |
| --------------------------------- | ------: | ------: |
| First full recognition            |    3/10 |    2/10 |
| First Exact / Useful              |   0 / 1 |   0 / 3 |
| First Clarification / Miss        |   0 / 9 |   0 / 7 |
| Recovered in one reply            |     0/9 |     0/7 |
| Useful stayed playable            |     1/1 |     3/3 |
| Unchanged details honored         |    3/40 |    2/49 |
| Creativity, agency, fun           | 3, 5, 4 | 4, 5, 4 |
| GM feel, overall                  |    3, 4 |    4, 4 |
| Directed pass / fail / unobserved |  34/3/5 |  29/5/7 |

Ratings are out of ten. No grade changed on reopening. Of 89 details,
5 were honored, 44 appeared only in wording, 35 disappeared or could not
be verified and 5 belonged to the blocked reply. That leaves 5/84 on
submitted edits. [The prior sample](gm-follows-through.md#independent-agent-samples)
allowed credit from wording and used different ideas. The difference in
detail scores cannot establish a regression. Recovery was zero in both
samples.

The reviewers agreed on three reversals across the discussions. Office 09
changed an inquiry to a stall, Garage 05 offered staying put for leaving,
and Garage 09 treated the beneficiary as the person to convince. One
reviewer additionally flagged Office 03 and Garage 08. Garage 05 retains
its tester's Useful grade here, although the frozen compromise still required
absence. Counting it as a Miss leaves 3/20 useful and 0/17 recovered.
Either reading fails the zero-reversal gate. No public message was sent.

### Why the fixed evaluation missed this

- Only 1/14 first reviews labeled Local recognized full intent, against
  4/5 labeled AI assisted. One had no label. Routing selects different
  proposals for each path. This is a diagnostic lead, not a model comparison.
  The general reader returns a local plan before requesting assistance.
  A correction can repeat the intended purpose but offer a different effect.
  In Garage 03 a private question about which vehicle the keys fit produced
  a sightline to the person holding them.
- Replaying Office 09 through `reviewScenePlan` on #498 changed `question`
  to `stall` when the player clarified their assumed identity. The same
  guard remained selected. The impersonation was the method for learning
  a name. A delay could never answer it.
- Replaying the three directed Garage private or delegated variants through
  `reviewRelay`, `reviewScenePlan` and `fieldReview` on a synthetic Garage
  produced the same player Basic Tech relay as the public control. Both
  delegated variants treated Ren as an unspecified participant. The fixture
  stayed unchanged. No provider or saved campaign was used for these checks.
- The stamp case accepts `verify`. Its
  [actual preview](../src/features/play/combatBoard/dispatchCopy.ts) has
  the clerk confirm custody to a guard to seek withdrawal. The requested
  information flows the other way. A passing move label can reward the
  wrong result. The shared nerve description also points in the wrong
  direction in both rooms.

### Recommendation for review

Hold tactical expansion. First evaluate the full path from the free
composer through one correction to the selected effect. Preserve the old
suite as a component check. Include paired cases with identical methods
and different goals, plus fresh wording withheld during development.
Score known facts, impossible effects, clarifications and executable proposals
separately. Keep the [roadmap thresholds](../ROADMAP.md) unchanged.

Use the existing scene plan to retain the requested result, named roles,
channel and non-negotiable terms across edits. Let a precise local edit
stay fast. Seek interpretation when a proposed match leaves material
details unresolved. Check the actual effect before offering it. When the
effect conflicts, keep the last valid review restorable and commitments
disabled. Ask only for a real decision. An honest limitation earns no
playability credit by itself.

Use ordinary Life as a held-out conversation test before authorizing broader
integration. A recurring need in both rooms is to learn a specific fact from
a named person. Test that need against established facts before adding actions
or inventing answers. Human play, physical devices, committed outcomes and
automatic transitions remain open.
