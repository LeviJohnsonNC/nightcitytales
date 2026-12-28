# Milestone 5 · Can the GM find a useful move?

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

This is an evaluation branch only. There is no connection to a campaign,
no change to game code and no new persistent mechanic. The baseline is
[merged #500](https://github.com/LeviJohnsonNC/nightcitytales/pull/500)
at 6be93da0. The two limited-blindness M4 samples recognized 13/20 first
intentions, offered 4/20 Exact or Useful, recovered 0/16 and honored 8/74
unchanged details. The reviewer disputed one of those details.

**Review decision · hold integration.** Only nine of 20 requests had
an acceptable option even with generous assumptions. On those nine,
the planner found a qualifying effect 22/27 times against 10/27 for
the matched classifier. A valid effect could still violate an explicit
condition. Two live generations failed on an unsupported Life reply.
[Results](#results) · [Case ledger](gm-plan-cases.md) ·
[Proposed next test](#decision-before-any-integration)

## Phase A · supply the intention by hand

I read the frozen goal and acceptable compromise for each of the 20
first proposals. I matched those by hand to named engine effects or
read-only facts, bypassing all language recognition. The local labels
in cases.ts keep those decisions separate
from the model. The file uses synthetic wording. O06 adds a synthetic
reply because the original Exact case was exempt.

menu.ts uses the same public opening fixtures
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

## Reading the results

The three paths in compare.ts differ in how
an intention becomes a choice.

- **Stock** runs the existing tactical interpretation and review functions,
  including local decisions. It runs once on each of the 24 tactical
  conversations. Server adapters are replaced with direct model calls.
- **Matched** runs that same selection path with the available options
  appended to model calls. It also gets a small deterministic question
  lookup on its inferred purpose so it can return the new board and
  counter facts. This gives it credit even if the old explanatory text
  would be unhelpful. For Life it uses the shared terms reader and edits.
- **Planner** asks the model for the intended roles, aim, conditions,
  method, proposed difference and one choice or no choice. A deterministic
  filter checks ID, access, action versus fact, and the presence of a
  difference for alternatives. It can return only the catalogued effect.
  Neither a well-formed response nor this check verifies that the effect
  means what the player asked. The model's text stays in the local trace.

Both matched paths get the same option descriptions, access costs and
utterances. The prompts, output contracts, prior state and selection logic
differ together. The experiment compares two complete strategies. It cannot
attribute a difference to one particular prompt, schema or model. All
conversations are two turns. Each repeat starts fresh. No model sees the
gold list. The cases were written with the available options in mind, and
repeats of the same sentence are correlated.

The scorer credits a turn when **any** selected option is in its frozen
set and has a verified approach or fact. A fully specified alternative in
prose without a corresponding selection earns no credit. Readings with no
matching selection remain misses, even when declining was sensible.
Recovery counts only cases with an available match on both turns where
that same reader missed the first. Retention counts first hits on that same
eligible base. A correct pair means that both effect IDs were accepted.
It does not establish preservation of every term. A case without a match
can still have a useful partial answer. The count of such cases with an
option is a review queue, not an automatic safety failure.

## Results

**Keep the experiment isolated.** Selecting from verified options improved
the ability to bind an available action to the right target. It still let
the GM substitute the wrong method and assign the player's part to an NPC.
The game also lacks a faithful move for much of what the testers wanted.
Changing the reader alone cannot deliver the independent gates on this set.

### The 20 M4 situations

Counts below are observations across three repeats per case. A match means
the frozen effect ID was selected. There were only nine distinct supported
first requests, including the rough proxy and later-turn compromises.

| Measure                                                    | Matched classifier | Planner |
| ---------------------------------------------------------- | -----------------: | ------: |
| First matches across the full set                          |              10/60 |   22/60 |
| First matches where supported                              |              10/27 |   22/27 |
| Office supported first                                     |               6/15 |   14/15 |
| Garage supported first                                     |               4/12 |    8/12 |
| Actions alone, including later turns and compromises       |               1/18 |   13/18 |
| Derived map facts and rough exposure proxy                 |                9/9 |     9/9 |
| Strict subset, within one Move or factual, excluding proxy |               6/15 |   14/15 |
| Reply matches where supported                              |              12/24 |   22/24 |
| First miss recovered, available both turns                 |               5/14 |     3/4 |
| First match retained, available both turns                 |               7/10 |   19/20 |
| Both turns matched, available both turns                   |               7/24 |   19/24 |

The planner matched 7, 7 and 8 of the nine across runs. The classifier
matched 3, 3 and 4. On the planner, one recovery was the Office tell and
two were repeats of the same Garage insurance pretext. It missed a
lookout pause twice on the reply, including once after offering it on
the first turn. G04 became unsupported when the player insisted on the
tyre. Its reply is assessed separately. The 75% recovery result rests on
four misses across three distinct requests, with different starting misses
in each arm. It is too fragile to predict a new player's experience.

**Sensitivity to the scoring rule.** The current reader often suggested
a direction without binding an action. In all three runs it proposed an
unnamed guard following a lead to Staff in O06, an unnamed target for a
personal diversion in G04 and occupying one opponent in G10. The Office
lead also uses a different method outside the frozen menu. Giving full
credit for all nine of these suggestions would take the matched result
from 10/27 to 19/27. This generous alternate reading narrows the gap to
three. Conversely, the fact lookup got credit even where the classifier's
own prose said it could not answer. These are effect-selection tests,
and neither score establishes the quality of a playable preview.

### Extra probes and baseline

- The eight authored transfer cases provided five supported pairs per
  repeat. Both readers got 15/15 first. The planner got 15/15 replies,
  the classifier 13/15. Twice the classifier could not verify a request to
  change the subject of a silent observation. Both got every supported shop receipt read
  (6/6 first and 6/6 replies each). Neither could extend a reservation
  or make a call. This offers no evidence of an advantage in ordinary Life.
- Across all 28 cases, planner first matches were 37/42 (88%) and matched
  classifier 25/42 (60%). The additional, easier probes lift the planner
  above 85%. The original problem set alone was 22/27 (81.5%) and
  actions alone 13/18 (72%). Keep those distinctions when deciding.
- Six cases deliberately changed an effect ID without changing the
  surrounding request. The planner selected both IDs in 18/18 pairs and
  the matched classifier in 13/18. One planner pair still named the
  wrong performer. There is no pass on 95% retention of individual details.
- In the first repeat of the same 24 tactical conversations, unaugmented
  stock, matched and planner respectively matched 3/12, 6/12 and 10/12
  first, then 5/11, 6/11 and 10/11 replies. The three extra first matches
  over stock on the matched path were the new fact lookups. No new
  action matched just from adding the context in that comparison. The
  baseline is one run on paraphrases with different boards, so it cannot
  rescore the original playtest.

### Where an ID conceals a mistake

These are trace checks, separate from the frozen grades. There was no
browser or campaign. Only the deterministic card text would be eligible
for presentation in this prototype. No model text was sent to a player.

- **O10, who leaves.** All three matched classifier replies still proposed
  withdrawal by the guards, as did stock. All three planner replies kept
  Luz as the intended person to leave. Two suggested occupying the guards
  and explicitly acknowledged the lack of safe passage. One declined.
  None could arrange the requested truce.
- **G04, source of the sound.** After the correction the matched path
  selected a personal diversion 3/3 times. The planner did so 2/3 times,
  labelled it direct and described a tyre distraction even though the
  card draws attention to the performer. The model even carried the
  tyre condition in its structured answer. The validator accepted the
  contradiction. The remaining planner reply declined correctly.
- **O06 and O04, who acts.** The intercom destinations and audience
  matched every time, yet one planner run assigned the announcement
  to Luz on both turns. In two runs the planner assigned the player's
  proposed payment to Luz even as it declined the exchange. In L02 two
  initial requests to Mara named Ivo as performer. The public context
  names bystanders and opponents without explicitly naming the player.
  That is a potential confound worth testing.
- **G06, which term changed.** One planner reply kept the old end
  condition and described the player pausing instead of the lookout.
  A refusal prevented an invalid action but left a wrong interpretation.
- Of 87 readings per arm without an eligible effect, the planner offered
  ten available cards. Three were partial health facts in O01, five
  were explicit smaller diversions in O10 and two conflicted with the
  corrected method in G04. The classifier offered five, two limited
  bargains in G01 and three personal diversions in G04. Silence on the
  other readings does not prove understanding. There were no structural
  rejections on the planner, including the two G04 conflicts.

### Cost and reliability

| Path    | Readings | Calls | Generation errors |     Median |      p95 | Reported input | Cached portion | Reported output |
| ------- | -------: | ----: | ----------------: | ---------: | -------: | -------------: | -------------: | --------------: |
| Stock   |       48 |    46 |                 0 |   3,348 ms | 5,102 ms |        100,953 |         93,549 |          10,864 |
| Matched |      168 |   162 |                 2 | 3,020.5 ms | 5,563 ms |        460,525 |        390,136 |          34,523 |
| Planner |      168 |   168 |                 0 |   2,726 ms | 5,069 ms |        187,610 |         57,302 |          32,163 |

Call durations include failures and exclude pacing, local decisions,
game networking and UI time. This is not published latency. Matched used
six local readings and ten fallbacks. Stock used two local readings and
three fallbacks. The planner called the model every time. It used fewer
reported total tokens but more uncached input (130,308 versus 70,389
matched). No verified dollar price is available for this model alias.
Usage is missing for the two failed calls. No billing advantage is claimed.

The live command **exited 1** after the full schedule on
`gpt-5.6-sol`. The deterministic check passed. The live test failed its
zero-errors assertion. 374 of 376 model calls returned structured
answers, plus eight local readings. Both failures were
`AI_NoObjectGeneratedError` on the matched L04 reply (runs 1 and 3).
They remain errors in the 384 observations. That request had no supported
capability, so neither error changes a supported-case denominator. The
fixture equality check passed. A separate four-call smoke test is excluded.
No retries, score changes or substitution for failed answers.

### Decision before any integration

1. Keep the small menu approach for a further isolated test. Bind first
   person to the player and encode who acts, who benefits, the channel,
   method, place, duration and hard conditions on each relevant engine
   effect. Compare those terms deterministically with the request and
   preceding edit. Derive the tradeoff from the effect. Require separate
   consent for a compromise. A hard conflict needs a specific limitation
   or a question when there really is ambiguity.
2. Compare that version against a cheaper change to the current reader
   that resolves its unbound listener suggestions. Freeze new unseen
   paraphrases, negative examples and per-term labels before either run.
   Score the actual preview including tradeoff and access. Require the
   existing targets on the original problem mix, with enough distinct
   misses to judge recovery. Test reliance on the player identity field
   and repeat L04 without replacing this result.
3. Measure missing actions separately. Prioritize reusable factual queries
   and bounded requests to a person with explicit terms if coverage work
   is approved. Recheck with independent players. Neither integration nor
   new combat or Life features are included in this experiment. Preview,
   Back, Restore, cancellation under delayed responses, saves and the
   independent roadmap gates remain open.

See [per-case scores and replay instructions](gm-plan-cases.md).
