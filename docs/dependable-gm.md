# A Dependable Game Master · Milestone 3

A player posing as the relief dispatcher might want a name. They might
also want to keep a guard talking for a turn. Only the second request
should offer a stall. Both should keep the right guard selected when the
player clarifies the story.

[The two #498 sessions](gm-understands.md#published-playtest-assessment)
produced four useful offers on twenty first readings and no recoveries
after sixteen misses. A safe cancellation is valuable. It earns no credit
for understanding a request or giving the player something useful to try.

## What changes in play

- Use **Review for free** on a scene encounter. A longer or conditional
  proposal can ask the GM to interpret the purpose even when the wording
  already resembles a tactic. Clear orders, direct selections and named
  Office tactics keep their existing paths. The source label distinguishes
  a local decision, a model reading and a fallback.
- A review can show who is asked to act, who hears them, who benefits,
  where the action is directed, the channel and the player's restrictions.
  A correction can change one of these without restating the rest. A
  replacement goal can keep a condition. Use **Restore previous review**
  to undo an edit. “New plan” followed by a new proposal clears that context.
- Ask a question and the GM can show information from the existing scene,
  including the job brief, work routine, posted assignments, watch or
  visible condition. The preview cannot invent a conversation or an NPC's
  answer. A question about who authorized a transfer cannot be answered
  by having a clerk confirm possession to a guard.
- A public false pickup can send the enforcer to a named pickup. The
  existing preview requires the player to make that announcement. A private
  request or a different speaker must be resolved before it is offered.
  Paying someone to leave cannot be satisfied by a check that keeps them
  where they are.
- A limitation on its own is still a miss for playability. A relevant
  alternative must describe the difference and leave the decision to the
  player. Reviewing an idea never spends the turn.

## Where the decisions live

[Composer routing](../src/features/play/usePlay.ts) and
[review edits](../src/features/play/useDispatchPlan.ts) use the existing
authenticated reader. The [proposal request](../src/features/gm/sceneIdea.ts)
contains bounded text, names, exit labels, station and prior review where
applicable. A strict schema separates the goal and named roles from the
proposed method. The model has no write capability.

[The engine](../src/engine/proposal.ts) checks quoted evidence against
the player's words and binds identities to the current cast. The
[preview check](../src/features/play/proposalBoundary.ts) reads facts
through the existing scene readers. It can withhold a conflicting action
before [the review](../src/features/play/fieldReview.ts) offers any
confirmation. Version checks, costs, dice, saves and settlement stay with
the existing owners. There is no database change.

## Evaluation

Use synthetic fixtures only. The live command costs API credit.

```sh
bun run test src/features/play/__tests__/dependableReview.test.ts
bunx playwright test e2e/combat-review.spec.ts --workers=2
REPEAT=3 bun run eval evals/proposal.eval.ts
```

The browser loads the production composer and review dialogs with a
substitute model transport. It rejects and records writes. The live
suite calls the real review model and runs its output through the scene
reader and field preview in memory. It bypasses authentication and
metering, and does not open a campaign. Neither establishes deployed
latency or the quality of blind play. The earlier Dispatch move-label
evaluation remains a separate component check.

The final case uses an ordinary question at a laundry and a change of
listener. It examines understanding and retention only. No Life turn,
new mechanics, NPC knowledge or transition into initiative is enabled.

## Validation record · 16 December 2026

Implementation 0a5e53d6. The local production client and server both
contain `b4bdfc9ed7d6f3d9`. The preceding published
build verified in the [#498 sessions](gm-understands.md#published-playtest-assessment)
was `ca69de6fd2d04be8`.

| Check                            | Result      | Interpretation                                                                                                                                                                                                                          |
| -------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Office live · 031ad46e           | 3/3 cases   | A real question stayed with the guard through a correction. A pretext bought a delay preview. The stamp question offered no reverse verification.                                                                                       |
| Ordinary Life live · 031ad46e    | 1/1 case    | On its first run the new listener, private channel and restriction held. The test checked the information request and roles. It did not answer when the laundry opens.                                                                  |
| Garage live · 031ad46e           | 7/9 cases   | One false private reading suppressed a public offer. One delegated plan came back unclear.                                                                                                                                              |
| Garage live · 8f89b12d           | 7/9 cases   | With the station guidance, all public attempts selected the correct exit and Basic Tech. Two private readings returned an unclear goal. One delegated reading called it delay. All private and delegated broadcasts stayed unavailable. |
| Strict offline replay · 0a5e53d6 | 13/13 cases | Same 51 model responses from the latest applicable samples and three local destination edits. The two affected cases now retain the pickup and ask about the incompatible channel or speaker.                                           |
| Targeted live recheck · 0a5e53d6 | 2/2 cases   | All six fresh private and delegated readings retained the destination and withheld the public player action. The other eleven cases were outside this recheck.                                                                          |

Each live case required all three repeats to pass. The two full Garage samples
cover the same nine cases. Only the station prompt changed between them.
Neither Office nor the laundry has a station. The final change uses the
existing station reader when a complete method and exit are present and
the request conflicts with the public channel or player speaker. This can
clarify a blocked proposal. It cannot enable an uncertain broadcast.
The six new live readings were separate from the replay. Earlier live
variation remains a reason to check fresh wording.

Of 48 tactical observations in the replay, 12 offered a concrete action,
21 checked available information and 15 explained a limit or asked for
a decision. The three repeats and corrections count separately here.
Only the access case required an affirmative answer backed by the job
brief. These counts cannot predict player-rated usefulness or recovery.

To replay a synthetic verbose log locally, set `PROPOSAL_REPLAY` to the
log file and use the same ordered cases and repeat count. The runner
validates the recorded objects, checks their quoted evidence against the
proposals and requires every record to be consumed. It never requests
a model on this path. Keep raw logs and all user evidence outside Git.

### Code and browser checks

- Production build, typecheck, formatting and lint of changed files passed.
  Repository code lint earlier in the work reported ten unrelated React
  refresh warnings and no errors. The build still reports large chunks and
  deprecated server-function validators.
- The full unit run began before the last correction and exited 1 with
  5,865 passes and one failure. The new private announcement test received
  an unclear goal and no place. All four direct reader suites passed on the
  final implementation, 14/14 plus 72/72, including that case. There was
  no full green local run on one revision. The subsequent CI run passed.
- Chromium on desktop and an emulated Pixel 7 passed 34/36 review cases
  in one run. Two desktop cases timed out waiting for the fixture to
  start. The sightline case passed with one worker. The remaining case
  passed on a warm Vite server with the original timeout. All 36 passed
  across runs. The private correction was also checked on desktop and
  phone after the final logic change. The only subsequent runtime edit
  removed a redundant property check that TypeScript flagged. No physical
  phone or authenticated production campaign was used.

## Published source check

[PR #499](https://github.com/LeviJohnsonNC/nightcitytales/pull/499)
merged at 02:06:57 UTC on 16 December 2026. The merge eb7b4e6b has the same
tree as the final head e6524419. [CI on that head](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/49698391878)
passed both jobs, including lint, formatting, typecheck, all 5,866 tests
in 433 files and migration replay with persistence checks. Main c71327f8
only reformatted two documents after the merge. Recomputing the build
identifier from the 903 source inputs on both revisions gave
`b4bdfc9ed7d6f3d9`.

The public site still served #498 at 02:13 UTC. At 02:15–02:16 UTC,
[the server](https://nightcitytales.lovable.app/api/game-revision)
reported `b4bdfc9ed7d6f3d9`. The public client `client-DuOalSrB.js` and
the play route `play._id-Bppx_hQ_.js` referenced by `index-Bs8C75YI.js`
embedded the same identifier. Both test launch pages returned HTTP 200
and referenced that client and index. These were public reads only. No
authenticated review, campaign start or saved state was tested.

## Published playtest outcome

Both [#499 samples](gm-lets-me-try.md#what-the-previous-playtests-showed)
missed the playability and correction targets. Both reproduced a late
answer reopening a cancelled review. The [Milestone 4 work](gm-lets-me-try.md)
starts there.

## Retesting

Keep the [original coordinator and reviewer worksheet](playtests/499/04-reviewer.md)
with the #499 evidence. For a new test, use the new build’s identifiers. Match **both** build IDs in each
session before playtesting and after refresh. Withhold all examples and
directed checks until the two sets of proposals, replies and grades are
frozen. Reuse the scoring rules
and [targets](../ROADMAP.md). Record whether the actual control would
do what was requested. Separate correct facts, relevant alternatives,
honest limitations and genuine questions.

Check for lost roles or reversed purposes first. If reliable conversation
transfers, try one ordinary Life interaction against an existing fact and
measure the same correction behavior there. More tactical actions can
wait. Human evaluation, real phones and committed outcomes remain separate
checks.
