# Milestone 3 · A Dependable Game Master · 2026-12-16 02:05 UTC

Goal · Carry the requested outcome, roles and conditions through a
correction and check the actual preview before offering it.

## Checkout

- /workspace/nightcitytales · LeviJohnsonNC/nightcitytales.
  [PR #498](https://github.com/LeviJohnsonNC/nightcitytales/pull/498)
  merged at 1174e2fd. Remote main rechecked there. Published build
  ca69de6fd2d04be8 in the [two #498 samples](gm-understands.md#published-playtest-assessment).
  4/20 useful, 0 Exact and 0/16 recovered. Limited blindness and a
  shared Chrome profile. Both saves held.
- Pushed codex/dependable-gm from 64ee652e. Includes the three earlier
  documentation commits for #498. Implementation commits c8f9a2aa,
  031ad46e, 8f89b12d, 47459166 and 0a5e53d6, followed by the validation
  notes in 310df861 and the [milestone record](dependable-gm.md).
- [Draft PR #499](https://github.com/LeviJohnsonNC/nightcitytales/pull/499)
  is open against main. This follow-up only updates docs/AI_HANDOFF.md.
  No merge, deployment or campaign starts. Keep attachments/ and all
  private evidence outside Git. Preserve Lovable history.

## Implementation and checks

- engine/proposal and scenePlan, gm/sceneIdea and protectionIdea.server,
  play/sceneIdea, proposalBoundary, fieldReview, useDispatchPlan, usePlay
  and combatBoard/FieldDialog. Existing auth, confirmation and write owners.
  No new tactical mechanics, database changes or Life transitions.
- dependableReview and reviewOffice in play/**tests**, e2e/combat-review
  and fixtures/combatReview, evals/proposal.eval.ts. README, ROADMAP
  item 5 and docs/dependable-gm.md. Synthetic data only.
- 0a5e53d6 · Local production client and server b4bdfc9ed7d6f3d9.
  Build, types, changed file lint and formatting passed. Earlier full
  code lint 10 unrelated warnings. Full suite overlapped the last edits,
  5,865 passed and one new test failed. All direct reader suites
  rechecked on 0a5e53d6, 86/86 including that case. Browser 34/36 then
  both cold entry timeouts passed separately. The first needed a warm
  Vite server. Original timeouts. See the milestone record for revisions.
- Real OpenAI, three repeats per case. Office 3/3, held-out ordinary Life
  conversation 1/1, full Garage 7/9. Two private readings unclear and
  one delegated reading interpreted as delay. No conflicting broadcast
  offered. Final clarification uses the requested station method and exit.
  Strict offline replay of the same 51 model responses plus three local
  edits passed 13/13. A separate live recheck of only the two affected
  cases passed both at three repeats on 0a5e53d6. The Life test covers
  interpretation only. Logs in /tmp/nct-m3 are ephemeral.

## Next action

Review draft PR #499 and its checks. Merge and publication remain
with the user. After publication
verify both build IDs before testing. Freeze two fresh blind Office
and Garage samples before directed checks. Track what the player can
actually do. If corrections hold, try one everyday Life question with
a known answer. Keep further combat expansion on hold.
