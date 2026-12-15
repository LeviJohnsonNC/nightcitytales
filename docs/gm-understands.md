# The Game Master Understands the Situation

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

## Next decision

Keep combat mechanics stable. Run two fresh independent sessions in
different settings. Capture both build IDs and freeze all proposals
before trying any. Score the first review and one natural reply, then
inspect the actual selected controls separately from the summary. Preserve
the blind scores before using the directed checks above. Use the thresholds
in [roadmap item 5](../ROADMAP.md). Keep human play and physical phones
separate. A shared review that holds across settings should next face an
ordinary Life conversation. Automatic entry into initiative is a later test.
