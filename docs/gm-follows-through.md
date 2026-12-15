# The Game Master Follows Through

Milestone 1 of the GM work. [PR #497](https://github.com/LeviJohnsonNC/nightcitytales/pull/497)
follows the [#496 playtests](game-master-ruling.md#two-agent-samples-on-the-published-game).
Keep this page out of independent test conversations.

## The promise to the player

When you accept a displayed Dispatch tactic in words, you should get the
same preview as if you clicked it. If there are several plausible choices,
the GM asks which.
If you change one person, the rest of the deal should survive. The GM
should say when a compromise would change who acts or what would happen.
Cancel, revise and restore stay free. Existing confirmations, rules,
rolls, receipts and saves still determine what actually happens.

- The scene review separates a limit on movement or custody from the
  audience. Asking a private question while everybody stays put does
  not address everybody. An explicit restriction on taking the paper
  travels through the invitation and listener change. A contradictory
  transfer calls for clarification.
- A specific, supported method can survive a broader model classification.
  Additional time for a witness, an entry warning and a request to assess
  resolve exercise different previews. A request to assess resolve can
  still turn into a question about who would see an exchange.
- The engine checks roles against the current cast. An echoed listener
  or method in a correction must match the live selection. A bare name
  can amend an idea. A new objective mentioning that person deserves a
  new reading. An unverified change cannot authorize the previous roll.
- A diversion toward the player has a different purpose from a lure to a
  named exit. The Garage can explain a remote lure or a disguise without
  promising either effect. Furniture does not create new cover. Mentioning
  a spare remote does not establish that one exists.

## Evidence on December 15, 2026

One fixed case passes only when all three attempts pass. Keep live calls,
rescoring and independent play separate. The evaluation key worked in the
published cloud environment with Node's environment proxy enabled. Calls
used synthetic inputs and `gpt-5.6-sol`. No hosted campaigns were opened.

| Revision and source                      | Dispatch | Scene | Protect | Passed |
| ---------------------------------------- | -------: | ----: | ------: | -----: |
| #496 main 3242db1d live                  |    23/32 | 11/13 |     4/6 |  38/51 |
| #497 b31de663 live                       |    29/32 | 13/13 |     6/6 |  48/51 |
| #497 a6d513ed replay of #496 replies     |    30/32 | 12/13 |     4/4 |  46/49 |
| #497 76bd9eca replay of b31de663 replies |    30/32 | 13/13 |     6/6 |  49/51 |

The #496 run stopped two protection cases before a request. Only 147 replies
exist for that comparison. The revised test checks complete local methods
directly and still exercises the provider. The new scene checks also cover
actor, beneficiary and a deposit condition. The old trolley replies still
miss the raw classification even though the reviewed plan now preserves
the player's role.

The full #497 live run passed 147/153 individual attempts. The unnamed
recipient of a private lead failed once. Asking for the missing listener
fixed that replay. Fresh checks for this, the buzzer, the employer and the
wait request passed 12/12 on 43a3998a. The two affected checks after the
next edit passed 6/6 on a6d513ed.

**Two strict failures remain.** The replay on 76bd9eca passed 148/153
attempts and exited 1. Asking the clerk to occupy the guards yielded a
clarification plus player-performed alternatives twice. The impossible
tunnel was classified as an escape-route question three times. The review
explains that no new exit can be added. Both expectations require only a
clarification. Neither result gives an NPC an order or creates an exit.
The strict expectations are unchanged.

### Ten additional office proposals

The implementer froze ten synthetic proposals with expected moves, scope
and replies before running them. The structural scorer checks the selected
move or offered choice, listener and destination. It cannot judge the
quality of the compromise. These are development checks.

| Run                                    | Exact | Offers | Misses | Recovered |
| -------------------------------------- | ----: | -----: | -----: | --------: |
| 43a3998a forced offline                |     4 |      2 |      4 |       2/4 |
| 43a3998a live                          |     4 |      3 |      3 |       2/3 |
| a6d513ed live, same inputs after fixes |     6 |      3 |      1 |       1/1 |

The first run exposed two more cases where validation overrode useful
model suggestions. The final row includes local and assisted answers
plus two fallbacks. The same result held on 76bd9eca using recorded
replies. One recovery tells us little about the recovery rate in play.
Use fresh wording to judge transfer.

### Verification

On a6d513ed both combat review and acting browser suites passed all 48
desktop and emulated phone checks with two workers. An earlier parallel
run missed the 300 ms Instant limit once at 416 ms. The isolated rerun
measured 59.7 ms and the successful paired run measured 71.7 ms on phone.
The expanded resolve question and neighboring review checks passed 6/6
on 76bd9eca. That revision also passed all 5,844 tests in 432 files, the 51-case
offline preflight, typecheck, production build and code lint. Ten lint
warnings were in unchanged files. Check the PR for full CI and migration
replay on the latest head.

To repeat the fixed evaluation, use the first command for the free
preflight. The second makes paid model requests.

```sh
DISPATCH_ROUTES_ONLY=1 npm run eval -- evals/dispatch.eval.ts evals/scene.eval.ts evals/protection.eval.ts
NODE_USE_ENV_PROXY=1 REPEAT=3 npm run eval -- evals/dispatch.eval.ts evals/scene.eval.ts evals/protection.eval.ts
```

## Decision after publication

Publish the client and server together. No migration or new secret.
Give [only the blind brief](understand-what-i-mean-blind.md) to fresh
testers, one for Quiet Inquiry and another for Last Call at the Garage.
Freeze ten original proposals per tester before review. Preserve first
answers, reopenings, revisions, source labels and actual previews. Track
how many useful offers remain playable. Apply [roadmap item 5](../ROADMAP.md)
to the independent results. Keep directed checks, human feedback and
physical phone testing separate.

Pause tactical feature expansion. Fix any confirmed unintended execution,
lost save or reversal first. If the same misunderstanding survives across
settings, address it in the shared reader. If control holds and the
remaining gaps are isolated, move the next approved work to ordinary Life.
Test whether a conversation can carry the same people, place, intentions
and terms into a confrontation. Keep unsupported effects visible as gaps.

## Published playtest assessment

**December 15, 2026 · Acceptance failed.** The GM kept previews free. The
two agents could rarely repair a misunderstanding. Freeze new combat
mechanics and address shared intent handling before expanding into Life.

GitHub merged #497 as `423d16cd`. Its source tree matches `c488ad1a`.
The reports and Garage headers support a common deployment identifier on
the live documents and some fetches. They do not map the deployment to a
Git revision. Lovable's editor reported a failed preview build. The
published revision remains uncertain. The findings below describe the
observed game, with separate local checks on the merged source.

### Independent agent samples

Both agents had prior context. All 20 original proposals matched the
frozen wording. The 19 imperfect proposals were each reopened unchanged
and received one reply. The second copies of the reports were identical.
These are two samples. No directed result or developer example contributes
to the grades.

| Measure                    | #496 pooled | Office | Garage | Current pooled |
| -------------------------- | ----------: | -----: | -----: | -------------: |
| Full intent recognized     |        9/20 |   4/10 |   6/10 |          10/20 |
| Exact                      |           0 |      0 |      1 |              1 |
| Useful                     |           5 |      3 |      1 |              4 |
| Clarification              |           0 |      0 |      1 |              1 |
| Miss                       |          15 |      7 |      7 |             14 |
| Exact or Useful            |        5/20 |   3/10 |   2/10 |           5/20 |
| Recovered in one reply     |        1/15 |    0/7 |    0/8 |           0/15 |
| Useful stayed playable     |         1/5 |    2/3 |    1/1 |            3/4 |
| Unchanged details retained |       38/76 |  17/31 |  13/35 |          30/66 |
| Unintended executions      |           0 |      0 |      0 |              0 |

Both agents rated creativity 4, agency 5, fun 4, GM feel 3 and overall
4 out of 10. Neither reported a clear reversal. The samples missed every
roadmap quality threshold except control. Detail credit could come from a
label even when the offered action lost the detail. The number of useful
offers was small, and the two builds received different proposals.

Eight of ten fully recognized intentions were misses. Three involved
inaccessible evidence or a durable photo. Two payment proposals were
dismissed. Two Garage rulings substituted a different effect for an
audible deception or a reaction test. The last missed an existing PA
alternative. Asking Kit privately about spare keys was the only Exact
first answer. Kit could explain what was known and why the crew could
leave without a spare.

Of nine first answers labeled AI assisted, eight conveyed full intent
and one was playable. Of ten labeled Local, two conveyed full intent
and four were playable. One fallback missed. The routes saw different
proposals. Ten replies were assisted and nine were local. Neither route
recovered a first Miss or Clarification.

### Directed evidence and local diagnosis

The directed office test confirmed the wait request, chime choice,
Staff destination, ambiguous acceptance, cabinet alternative and isolation
of late replies. The Garage kept Kit's question private, separated bait
from access, and restored earlier choices. Both boards and Journals
survived cancellation and refresh. These tests made no committed moves.
Physical devices, keyboards and human ratings remain open. Office controls
clipped intermittently and Garage Restore was hard to reach in landscape.

I checked these cases locally with the merged TypeScript readers and
synthetic office and Garage fixtures. For assisted examples I supplied
the observed interpretation category and quoted text. The raw provider
replies are unavailable. No saved game or provider was used.

| Divergence            | Reproduction and implication                                                                                                                                                                                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Office 2 and Garage 8 | Both players wanted an NPC to forget what they saw. With the payment interpretation held fixed, `reviewScenePlan` treated “forget” as a reset. Replacing it with “disregard” exposed the existing explanation and delay options in `fieldReview`. Neither allows payment.                                                 |
| Office 8              | “Leaves the papers alone” made a group truce individual and removed the pause preview even with the correct restriction. “Untouched” restored the group. In directed play, “staying … taking” lost a condition that “stays … takes” preserved.                                                                            |
| Garage disguise       | The intended result “the enforcer won’t recognize” triggered the refusal for a negative instruction. “Fails to recognize” preserved the explanation of the limitation.                                                                                                                                                    |
| Garage protection     | “Protect Val instead” carried Acting and the enforcer. Naming both the old and new worker produced an empty clarification. A new question about who can see Val kept the old Acting contest. The general reader missed the question and `reviseProtection` treated it as an edit.                                         |
| Garage 10             | The dedicated `decoyIntent` reader rejects the question form but recognizes an affirmative version as Acting at Vehicle bay. In `usePlay`, the free review path does not consult that reader. The Shop bench can preview a false pickup for the enforcer. It cannot promise a delivery ruse or redirect the entire group. |

Other directed misses included paraphrases of giving up, restoring an
expanded preview, a lost first step in a two-part proposal, accepting a
single offer conversationally and carrying the lookout into an alternative.

### Proposed next decision

Start with one bounded change to the existing free review. Distinguish
commands to the GM from what a player wants an NPC to say or believe.
Decide whether a reply changes the objective before applying a change of
person. Check the actual selection against the unchanged roles, method,
destination and restrictions. When uncertain, keep the last valid draft
restorable and leave execution disabled. Use only read-only previews of
available alternatives. Explain differences before asking for confirmation.

Exercise the same intentions with different people and wording, including
real cancellations, refusals and ambiguous replacements. Capture client
and server revision identifiers. Score the selected controls separately
from the interpretation. Repeat the independent acceptance gates in
roadmap item 5. Use an ordinary Life conversation as the next transfer
test once shared corrections hold. A new economy, more tactical actions
and automatic combat entry are outside this proposal.
