# Milestone 3 · A Dependable Game Master · 2026-12-16 02:21 UTC

Goal · Test whether a player can state a goal, correct one detail and
get a usable response that preserves the rest in two different settings.

## Release verified

- /workspace/nightcitytales · LeviJohnsonNC/nightcitytales.
  [PR #499](https://github.com/LeviJohnsonNC/nightcitytales/pull/499) merged
  into main at eb7b4e6b. Final PR head e6524419 has the same tree.
  Remote main c71327f8 adds formatting in two Markdown files only.
  Implementation 0a5e53d6. No database or Life transition changes.
- [CI](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/49698391878)
  passed both jobs on e6524419, including 5,866 tests and migration replay.
  See the [milestone record](dependable-gm.md) for live model, offline replay
  and browser results and their limits. The Life case covers reading only.
- Both merged and remote main sources produce `b4bdfc9ed7d6f3d9`. The public
  site initially served #498. At 02:15–02:16 UTC the published client,
  play route and revision endpoint matched #499. Both test launch URLs
  returned the same client assets. No authenticated game or campaign used.
  Capture Client and Server in Game build at entry and after refresh.
- The [#498 samples](gm-understands.md#published-playtest-assessment)
  used `ca69de6fd2d04be8`. Four of twenty first offers were useful,
  none Exact and none of sixteen misses recovered. Prior exposure and a
  shared profile limited independence. Both saves held.

## Test preparation

Local documentation commit on codex/prepare-499-playtests from c71327f8.
Changes cover docs/AI_HANDOFF.md, docs/dependable-gm.md and four files
in docs/playtests/499. No push, deployment or campaign start. Keep the
untracked attachments/ directory and all private evidence outside Git.

- [01 · Quiet Inquiry](playtests/499/01-quiet-inquiry.md) and
  [02 · Last Call](playtests/499/02-last-call.md) are standalone briefs.
  [03 · Directed](playtests/499/03-directed.md) follows both blind runs.
  [04 · Reviewer](playtests/499/04-reviewer.md) has the launch prompts,
  attribution table, #498 comparison and decision criteria.
- Checked local links, packet isolation, setup URLs, build gates, response
  stages and 23 directed case groups. Prettier and whitespace checks
  passed. No code changes or new model evaluations. Blind play and
  authenticated UI verification remain open.

## Next action

Use two fresh chats and separate disposable Chrome profiles. Give each
tester only their assigned independent brief. Freeze both complete reports
before any directed work. Each original chat follows up on its own save.
One fresh reviewer compares both. Track known answers separately from
action previews and distinguish reopening changes from reply recovery.
Keep additional combat mechanics on hold. If corrections transfer, try
one ordinary Life question about an established fact with a single correction.
