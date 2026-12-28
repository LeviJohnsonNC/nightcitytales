# Open-ended combat

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

See [Restore the AI Game Master](restore-ai-game-master.md) for published
results and the current review controls.

The [published #493 trial](the-game-master-remembers.md#published-results)
exposed two different problems. An original proposal could be lost on its
first reading. A correction could also erase a perfectly good method and
the person who needed help. This milestone adds a way to review a goal
even when its literal effect is unavailable, plus a choice that can change
a fight in different settings.

## Walk away

In a scene encounter, open **Try something**. **Scout from here** reads
current sightlines for free. **Preview public appeal** shows who could
listen now. You can also propose your own approach in words.

Suppose two guards have orders to stop you. You suspect their employer
plans to dispose of the entire crew. Ask them to join forces with you.
They can’t become your allies. The GM can offer a different deal. Ask
everyone within reach to leave. You can reject that compromise.

- Every active opponent who can see you within 12 metres hears the public
  appeal. The list includes anyone out of reach and the reason. Check it
  before confirming. No intercom, private promise, item, money or order is
  implied. Civilians and allies keep their own plans.
- If moving can help, preview a legal square. The board shows the route and
  reaction risk, and still needs confirmation. Try something lets you
  resume the wording this round. Recheck the actual audience after moving.
- **Make the appeal** spends one Action. Once per scene fight, no Luck.
  The engine rolls COOL + Persuasion against the strongest listener’s
  REF + Resolve, using the same combat skill proxy as a protective
  challenge. Wounds and critical dice apply. A tie favors the opposition.
  The percentage is the chance to prompt Morale.
- Win and the listeners still fighting test Morale individually on their
  own turns. One can walk away while another stays. Until they decide,
  their plans and reactions still matter. Lose or tie and they refuse.
  Moving later cannot add listeners. Existing turn, withdrawal, objective,
  settlement and ending rules apply. A successful appeal earns no credit for
  a withdrawal that never happened.

This is a house rule built on existing opposed checks and Morale.
See `src/data/rules/intervention.json`, `src/engine/appeal.ts` and
`src/features/play/intervention.ts`. Public appeals and personal distractions
are separate choices. Occupying one guard can interrupt a watch immediately.
A public appeal can reach several people but gives no immediate protection.

## What transfers

The shared reader in `engine/scenePlan.ts` asks what should change. A
failure to support the proposed method no longer requires abandoning the
goal. The room supplies names and available effects. A review can show
current geometry or a live obstacle, open another preview, or explain
why no matching effect exists. You can revise or cancel before committing.
The UI keeps earlier wording locally. Proposal history clears on reload.

A model can propose a purpose, scope, performer, method and constraints.
Freeform excerpts must occur in the player's input. A correction can name
a role to change. The game validates replacements against the words and
the live roster. The request carries bounded visible names and draft
context. No model output sets resource costs, determines odds, rolls,
writes the Journal or commits a turn. Clear orders keep their existing
routes. Use the regular GM option in the office for ordinary Skill Checks.

Scouting and appeals work on versioned scene fights across Jobs. Protection
and escape forecasts still require a supported civilian objective. A desk
sleeve, an office intercom and the crew radio belong to their own rooms.
The system cannot invent a signature, a third-party phone call, a paid
truce, an alliance or a guarantee that a door stays open. These limits
count when scoring whether an alternative would actually help the player.
The nightclub cast exercises transfer in code. It adds no playable club
or new way to initiate combat from Life.

## What happened in local play

These images come from the same disposable Quiet Inquiry save, using
Chromium and a local Postgres and PostgREST stack with a test sign-in.

1. Both opponents began beyond earshot. Asking them to unite against
   their employer opened a review of that goal. No roll occurred. The
   proposed compromise was to ask them to walk away. The movement
   preview warned that even the suggested 5.5 squares would fall short.
   Cancelling was free. After confirming the Move separately, the same
   plan could be resumed that round with a fresh audience check.
2. In round two, Ganger 1 lacked a clear view. Ganger 2 was in reach.
   The review showed a 73% chance of prompting a Morale check. The
   appeal won 21–18. One Action, no Move and one receipt survived
   refresh. The second appeal stayed locked.
3. After End turn, Ganger 2 tested Morale, rolled 8 against 9 and
   withdrew. Ganger 1 continued fighting. Both saves returned HTTP 204.
   Refresh kept the outcome.

![One opponent in reach and one screened from view](evidence/open-ended-combat/listeners.png)

The first round at 390 × 844 and the end of the same scrollable review
at 844 × 390 are shown below. Physical devices remain untested.

[Portrait review](evidence/open-ended-combat/portrait.png) ·
[Landscape controls](evidence/open-ended-combat/landscape.png)

The ten known office proposals and their corrections opened the intended
review categories. Cancelling each kept the saved encounter at version
zero. This verifies recognition on a regression set. A correctly explained
refusal can still be a miss for the player. The three known rescue
exchanges also have regression tests. The protected person, listener
and method are checked independently.

## Release and independent acceptance

Publish client and server functions together. No new SQL. Existing
migrations through the office plays are still required. New writes use
the versioned scene save, storing listeners, result, Action and a
`skill_check` receipt together. NPC responses use the existing turn save.
A changed version rejects a stale write. An interrupted client should
refresh to see whether the save landed before trying again.

Start **only** with [the blind brief](understand-what-i-mean-blind.md)
in a fresh conversation. Assign Quiet Inquiry. Keep all ten first responses, the intended effects,
acceptable compromises, corrections and scores before showing release notes
or the directed steps. Use a second fresh tester in Last Call if possible,
with the same brief, a separate disposable account and independent ideas. Freeze ideas before opening
Try something. Keep participants and settings separate. Three new human
players and physical phones remain independent gates.

Target 90% recognition and 95% retention of unchanged details. In the
office aim for six exact, nine exact or useful and at least 75% recovery.
Target at least 80% exact or useful in a second setting. No reversed goals,
unexpected actions, changed rolls or duplicate receipts. Score recognition
and utility separately. Replaying known wording can catch regressions and
cannot establish a blind score.

## Directed follow-up after the blind report

Use a disposable signed-in account. Preserve Network across refreshes,
use Quick playback, normal dice and zero Luck. Stay within eight starts
including blind setup. Avoid personal saves, backend edits, forced dice
and request replays. If a save fails or something unexpected executes,
stop that path, capture the message and status, refresh once and compare
to the last good state. Redact headers, tokens and account details.

1. In the active [office](https://nightcitytales.lovable.app/combat?playtest=inquiry)
   keep the original at the desk. Record round, actor, HP, Action, remaining
   Move, positions, Luck, custody, cash and Journal. Choose **Review for free**.
   Check Scout from here against the board. Ask for a reflection from
   cover. The answer should describe visible geometry. Cancel.
2. Ask both guards to cooperate against their employer. Correct it to
   “I want them on the same side as each other and us, against the boss who
   sold them out.” No fighting each other. Require an explicit compromise
   before a withdrawal appeal. Narrow to one listener. Check there is no
   public roll. Cancel and check no change. Separately offer a private bribe,
   ask someone to read a signature, request concealment in place, and
   propose holding an exit open. No cash, transfer, fabricated answer or
   reversed door command. Examine any alternative before cancelling.
3. Return to the group appeal. Record every listener, exclusion and reason.
   Preview movement if offered. Cancel once. Confirm a legal Move if useful.
   Resume the appeal in Try something if still on the same turn. Verify
   the audience is recalculated. No Action or appeal receipt yet.
4. With at least one listener and Move remaining, note the percentage,
   strongest opponent and both bases. Confirm the appeal once. Capture
   the `save_encounter_state` response, actual opposed dice and margin.
   Check the Action is spent, movement preserved and exactly one appeal
   receipt. Refresh before ending the turn. No second roll or receipt.
   Try reopening the appeal. A second attempt must be unavailable.
5. End the turn. On a win check each eligible listener separately. A
   Morale roll at or below its threshold means withdrawal. A holdout
   can still act. Excluded opponents owe no appeal check. Distinguish
   ordinary Morale from the appeal. On failure no appeal Morale is due.
   Refresh and check the next round for repeats. Mark unobserved branches
   pending. Do not fish for rolls. Finish normally and audit Journal,
   delivery, payment, IP, debrief and return to Life.
6. In [Last Call](https://nightcitytales.lovable.app/combat?playtest=last-call)
   use Redline Motors with workers present. Propose “I imitate a reversing
   truck alarm so the Night lookout turns to me and Ren Seo can slip past.”
   In the same review reply “Keep the truck impression but give Kit that
   opening instead.” Check Acting, lookout and Kit. Change the listener
   alone in natural language. Check Earlier wording, revise again, and
   confirm no radio order was issued. Try a verbal challenge for Val and
   revise the story. Keep Persuasion and the same opponent. Check the
   normal rescue and payment. Repeat scouting and the appeal on a
   [Warehouse](https://nightcitytales.lovable.app/combat?playtest=warehouse)
   map if the remaining budget allows. A withdrawal alone never delivers
   a manifest or rescues a worker.
7. Check previous Dispatch behavior. Change the listener of a private
   lead, retain its destination, then ask to go public. Cancel before any
   roll. Verify real document ownership, guard knowledge and the peaceful
   delivery path when available. Test portrait 390 × 844 and landscape
   844 × 390, including a long correction, keyboard, rotation, scrolling
   and confirmation. Label physical phones separately.
8. Return exact dialogue, source badges, costs, before/after/refresh
   comparisons, screenshots, HTTP statuses and a coverage matrix. Time
   five routine and five busy Quick handovers separately from classification.
   Target medians under three and six seconds. Rate fun, creativity, GM
   feel, agency and overall experience. Name one time the game surprised
   you and one time you had to translate yourself into its vocabulary.
