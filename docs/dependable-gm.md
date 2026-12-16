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

## Next decision

After user review, merge and publication, match **both** build IDs
before and after refresh. Start fresh, separate Office and Garage
sessions. Withhold all examples and directed checks until the two sets
of proposals, replies and grades are frozen. Reuse the scoring rules
and [targets](../ROADMAP.md). Record whether the actual control would
do what was requested. Separate correct facts, relevant alternatives,
honest limitations and genuine questions.

Check for lost roles or reversed purposes first. If reliable conversation
transfers, try one ordinary Life interaction against an existing fact and
measure the same correction behavior there. More tactical actions can
wait. Human evaluation, real phones and committed outcomes remain separate
checks.
