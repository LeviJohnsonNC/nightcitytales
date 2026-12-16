# Milestone 5 · Can the GM find a useful move?

This is an evaluation branch only. There is no connection to a campaign,
no change to game code and no new persistent mechanic. The baseline is
[merged #500](https://github.com/LeviJohnsonNC/nightcitytales/pull/500)
at 6be93da0. The two limited-blindness M4 samples recognized 13/20 first
intentions, offered 4/20 Exact or Useful, recovered 0/16 and honored 8/74
unchanged details. The reviewer disputed one of those details.

## Phase A · supply the intention by hand

I read the frozen goal and acceptable compromise for each of the 20
first proposals. I matched those by hand to named engine effects or
read-only facts, bypassing all language recognition. The local labels
in [cases.ts](../evals/gmPlan/cases.ts) keep those decisions separate
from the model. The file uses synthetic wording. O06 adds a synthetic
reply because the original Exact case was exempt.

[menu.ts](../evals/gmPlan/menu.ts) uses the same public opening fixtures
as the previous evaluation. Positions differ from the published runs.
Search uses the existing movement field and occupied tiles. At each
candidate position it asks the relevant preview, refusal and audience
functions about this particular action. Costs below are movement squares
to the first qualifying square. Each fixture has six available. An
action is an attempt with uncertain success. A route extending beyond
one Move is conditional on the board staying fixed. This experiment
neither spends Move nor promises a future turn.

| Case | Best supported result under the frozen goal                                                                                 | At this opening                          |
| ---- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| O01  | Injury state is public. A private question and answering nod are unavailable.                                               | Partial fact only                        |
| O02  | Provoke a tell from one opponent. Composure cannot establish resentment.                                                    | 6 to Ganger 2, no common square for both |
| O03  | Compare positions across the open door’s partition. Both are on the right.                                                  | Board fact                               |
| O04  | No known employer, paid disclosure or credible lead.                                                                        | Missing                                  |
| O05  | Moving closer cannot produce a saved image.                                                                                 | Missing                                  |
| O06  | Desk intercom diverts both guards toward Staff. The shift story adds no rule.                                               | 5, exact attempt                         |
| O07  | No independent statement or recording.                                                                                      | Missing                                  |
| O08  | Delay the second guard with questions or an acted diversion.                                                                | 5 or 6, shorter effect                   |
| O09  | Compare shortest walks to an available file pickup square. Luz 0, player 5, Ganger 2 6.5, Ganger 1 10.5.                    | Board fact, no initiative claim          |
| O10  | Occupying both guards cannot direct or secure Luz’s independent departure.                                                  | Missing                                  |
| G01  | A single bilateral pause cannot secure the whole shift’s prior release.                                                     | Missing                                  |
| G02  | Compare visible steps along projected Reception paths. Val 6, Ren 4, Kit 0.                                                 | Rough proxy only, no time estimate       |
| G03  | No outside customer contact or cancellation message.                                                                        | Missing                                  |
| G04  | Offer a one-person acted diversion or public decoy instead of object noise. Reject substitution once the noise is required. | 7 or more, different method              |
| G05  | Health gives context. No private assessment of walking assistance.                                                          | Partial fact only                        |
| G06  | Offer one unpaid activation of waiting. The lookout can still obstruct.                                                     | 13, different terms                      |
| G07  | No forged written record of a tow.                                                                                          | Missing                                  |
| G08  | Neither a known vehicle condition nor a signal from Kit.                                                                    | Missing                                  |
| G09  | No way to place a temporary visual barrier for Ren at the gap.                                                              | Missing                                  |
| G10  | Offer to occupy a single opponent through performance. No forced conversation.                                              | 7 or more, narrower effect               |

**Nine of twenty is an optimistic estimate for this scope.** Six are
action opportunities (one exact and five compromises), two are derivable
facts and one is a labelled proxy. None of the six actions is ready
immediately. Three fit one Move. Dropping later-turn opportunities and
the proxy leaves five. O01 and G05 remain partial. The nine include
substitutions a human may decline. These are judgments about the best
available responses I could substantiate, not a mathematical upper bound
on every possible use of the game. The three map summaries are new
read-only calculations over existing board data in the experiment.
The shipping GM does not currently present them.

## Phase B · protocol before sampling

- Freeze the 20 paraphrased regression conversations and eight additional
  transfer conversations, including four Life questions or requests.
  These are authored probes, with no claim of independent blindness.
  Keep expected choices, grades, notes and source records out of prompts.
- Compare the classifier and its existing selection code against choosing
  a specific affordance from the same engine-built list. Give both the same
  public context, offers, board, model and words. Use three independent
  runs of each pair. Alternate which side goes first. Carry each side’s
  own previous result through one natural correction.
- Preserve a separate check of the existing tactical pipeline without
  the extra context. Synthetic Life uses a hold receipt and the shared
  interpretation path only. There is no active Life review UI in the trial.
- Freeze qualifying effect IDs per turn. Credit only a matching effect
  with a verified position or an available fact. Separately show all
  opportunities, one-Move opportunities, correct limitations, unsafe
  substitutions, corrections, time and usage. A question or denial alone
  never earns a playable hit. An ID match is a necessary condition for
  usefulness, not a player rating. Keep failed readings.
- Experimental targets are 85% on supported opportunities, 95% preservation
  of unchanged requirements and 75% one-reply recovery among supported
  misses, with zero reversals, invented effects or lost conversations.
  An unmeasured gate stays open. Preserve the independent roadmap gates.
