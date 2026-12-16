# Revising a proposal in play

The player can ask to test someone's reaction without expecting a reply.
A later change of listener keeps that condition. Asking for an actual
answer requires a different outcome. A silent observation can respect
a request for no contact. An audible cue cannot.

In an encounter, review a social idea and edit the person, delivery or
conditions in the reply box. The review shows which conditions it kept
and which were dropped. If a suitable square is reachable on this Move,
**Preview Move** offers the cheapest square from which the existing
engine preview accepts the same people and action. Return to the review
after moving to check again. No move is made by the reviewer.

At a seller, open **Talk the price down** and choose **Pitch it in my
own words**. Review a pitch, revise it, or restore the preceding draft.
**Use this pitch** selects one of the existing approaches and shows the
ordinary Trading roll. Only rolling uses the attempt. You can always
back out and choose a pitch directly. The ordinary Life input still
sends a Life turn.

## What is shared

The [condition edits](../src/engine/conversation.ts) use short quotes
from the current input. An unchanged condition stays in the draft until
released or the draft is discarded. The reader cannot choose an outcome,
discount, price or die. Numeric terms remain the player's words. Neither
a social roll nor a pitch can bind an exact payment. A proposed incentive
can receive a disclosed unpaid alternative. A mandatory payment blocks it.

The [tactical reader](../src/features/gm/sceneIdea.ts) uses the existing
scene roster and review. The [Counter reader](../src/features/gm/pitchIdea.ts)
receives the current seller and counter, public pitch labels, the draft and
the new words. Both use the authenticated, metered server reader. Only the
[existing checks](../src/engine/socialAttempt.ts) and the
[shop controller](../src/features/life/useShop.ts) can price or resolve an
attempt. No change to persisted state or campaign rules is required.

The [research study](gm-transfer.md) compared two readers with short
menus. The production change uses the game's actual rules and controls.
It does not import the study's fixture names, menus, simulated reservation
or scoring logic. Free-form purchases and automatic entry from Life into
initiative remain outside this change.
