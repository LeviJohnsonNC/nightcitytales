# Milestone 5 · offline correction

## Scope and scoring

This is a local replay of [Phase C](gm-phase-c.md) at be393683. It uses
the 400 responses from 3d4c81bc and the same 60 authored two-turn
conversations, including repeats. The current and preceding player words,
the frozen merged request, the previous request on edits, the public
menu and the original selected card for ties are available to the resolver.
The expected answer, case identifier, reader identity and future turn are
withheld from it. The reader responses, frozen labels, grading functions,
engine cards and movement calculations remain unchanged.

The baseline must reproduce the archived score exactly. The replay checks
the original input hash, 400 distinct scheduled readings, the merge of
each recorded edit, stable results on duplicate resolution and unchanged
boards, menus and evidence. It fails on a lost baseline hit, a displayed
conflict, an invented effect or any newly offered action on a turn that
requires a decline. It saves failures before reporting the failed check.

### Four views of the same turns

1. **Original.** The actual Phase C decision and terms.
2. **Search only.** Check all current cards against the recorded request
   with the original validator. Favor fewer omitted terms, the previous
   selection on a tie, then shorter travel. This is a diagnostic.
3. **Original terms.** Grade the new previews against the original
   interpretation. This measures how much output improved without giving
   credit for relabelling a method or restriction.
4. **Corrected.** Grade the same previews with the resolver's updated
   terms. Report changed fields and display omissions separately.
   A paid wait and a shorter unpaid option remain different proposals.
   Declines never count as supported hits. Score each reader separately
   even though the offline resolver is shared.

[Meaning](../evals/gmPlan/offline/meaning.ts) checks whether the original
language supports a different interpretation of a method or condition.
[Review](../evals/gmPlan/offline/review.ts) checks effect compatibility,
preserves vetoes and renders one review-only counteroffer where available.
[Tests](../evals/gmPlan/offline/opposites.eval.ts) exercise paired positive
and negative examples. [Replay](../evals/gmPlan/offline/replay.ts) writes
derived rows separately. They preserve the historical calls as evidence.
Their old usage and call times say nothing about offline performance.

The same gates apply. Keep the M4, additional transfer and Phase C new
cohorts separate. All cases are known in this pass. The vocabulary and
wording checks were developed with access to the misses. Repeated inputs
are correlated. A different first preview could elicit a different reply.
Each recorded reply is held fixed, even when the first preview changes.
The result can establish replay compatibility only.
