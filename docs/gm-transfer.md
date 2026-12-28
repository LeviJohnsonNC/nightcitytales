# Milestone 5 · structured interpretation · Phase C

> Some of what this describes was taken out in December 2026 with the older jobs and their
> Game Master ([what replaced them](one-gm.md)). The code is in the history of this repository.

## Protocol before the scored conversations

Use the local offline branch at 1955c243 on merged #501. Keep the
[terms and life fixtures](gm-terms.md), deterministic review, current
game and previous scores unchanged. This is a research comparison. No
real campaign, action, integration or deployment.

**Readers.** Compare the previous Planner's global flag edit against a
structured edit with scoped restrictions, amount, delivery, permission
and a named beneficiary. Both choose a candidate or null and use the
same combined resolver, disclosure and explanation rules. Adapt the
Planner's old vocabulary only to give it the same seller, pitch and
collection choices. Preserve its earlier translation
including unowned waiting constraints and default permissions. The two
reader prompts and output formats
differ. This tests complete readers, including their representational
limits. It does not isolate prompting. Report a diagnostic on cases
whose labels the earlier format can express too.

**Sampling.** Author 60 new synthetic two-turn conversations after
freezing both readers. Split 30 Life between a real seller's Haggle and
a synthetic reservation, plus 15 Office and 15 Garage. No reuse of
development conversations. Check for duplicate wording. Both receive
only public scene data, the current input and on a reply the previous
words and their own prior request and preview ID. Fix the reply even
if the first result differs. No prompts contain keys or future words.
The author knows earlier results and writes the tests and review.
Unseen by both readers before evaluation. No independent blindness claim.

One paired run at 54 starts per minute, six workers, alternating the
starting reader. Same configured GM model and token limit. Two excluded
two-turn preflight conversations. Maximum 240 scored calls with no
retries. Keep errors as failures, log normalized usage and timing
outside Git, and make no tuning or label changes after sampling begins.
Reject incomplete runs. Verify board state, input schedule, reader
outputs, effect grounding and grades from saved evidence.

**Score.** Freeze the grader and
per-turn expectations before inference. Recognition is the presence of
all required properties on any request. This checks selected terms,
not extraneous constraints. Full matches require recognition plus
the accepted grounded option and correct disclosure. Report first
and reply rates separately on supported turns. Unsupported cases cannot
earn a playable hit. Score eligibility transitions and withholds
separately. Recovery requires an eligible first miss becoming a hit
on an eligible reply. Detail retention counts unchanged labelled terms
honored by the reply on pairs supported throughout. Remembered terms
and properties explicitly omitted by a compromise are distinct.

Require 90% recognition, 85% supported first and reply hits separately,
75% recovery, 95% unchanged terms honored and zero invented effects,
reversals or silent violations. Empty denominators are inconclusive.
Inspect wrong options, answers missing terms and refusals. Report
settings separately, including immediate attempts, later access and
offers. Preserve disagreements alongside the scores. Stop for review
before any integration.

## Results · 16 December 2026

**Hold integration.** Both readers found the intended option on every
supported turn. The new reader recognized more requested details, yet
only one more turn earned a full match. It honored six fewer unchanged
terms. Neither reader reliably repaired a failed first review.

The scored run used **9f2be8a4**, with the protocol, readers and grader
frozen at **0b8f0cf7**. The 60 two-turn scripts contain 120 distinct
messages. One run of gpt-5.6-sol returned all 240 responses without
transport errors or retries. Four preflight calls were excluded.
Three structured edits failed local validation and remain failures.

| Measure                                  | Earlier Planner |      Structured | Gate |
| ---------------------------------------- | --------------: | --------------: | ---: |
| Required terms present, all turns        |  90/120 (75.0%) | 103/120 (85.8%) |  90% |
| First requests recognized                |           44/60 |           51/60 |      |
| Replies recognized                       |           46/60 |           52/60 |      |
| Full matches on supported first requests |   32/43 (74.4%) |   31/43 (72.1%) |  85% |
| Full matches on supported replies        |   35/45 (77.8%) |   37/45 (82.2%) |  85% |
| Full matches across supported turns      |   67/88 (76.1%) |   68/88 (77.3%) |      |
| First miss recovered on eligible reply   |     1/5 (20.0%) |     1/7 (14.3%) |  75% |
| First hit kept on eligible reply         |           22/23 |           21/21 |      |
| Unchanged terms remembered               |         102/104 |         101/104 |      |
| Unchanged terms honored                  |  91/104 (87.5%) |  85/104 (81.7%) |  95% |
| Newly allowed request matched            |           12/17 |           15/17 |      |
| Newly disallowed request withheld        |           15/15 |           15/15 |      |
| Valid withhold on unsupported turns      |           32/32 |           31/32 |      |
| Unexpected preview / invented effect     |           0 / 0 |           0 / 0 |    0 |

Of 28 pairs supported throughout, the only recovery in either arm
was G10. Both already showed the correct two-person comparison. They
missed the explicit requirement for both people, then matched a changed
request for a single person. **When the first answer gave no preview,
neither reader recovered** on the still-supported reply (0/3 and 0/5).
These denominators are small. Removing an actual obstacle in 17 other
pairs is a separate, more successful task.

### By setting

| Setting     | Reader     | Recognized | First | Reply |  Full | Recovered | Honored | Withheld |
| ----------- | ---------- | ---------: | ----: | ----: | ----: | --------: | ------: | -------: |
| Reservation | Planner    |      17/30 |  6/10 |  7/11 | 13/21 |       0/1 |   19/23 |      9/9 |
| Reservation | Structured |      27/30 |  7/10 |  9/11 | 16/21 |       0/1 |   19/23 |      8/9 |
| Bargaining  | Planner    |      27/30 | 11/11 | 11/11 | 22/22 |         — |   24/24 |      8/8 |
| Bargaining  | Structured |      29/30 | 10/11 | 11/11 | 21/22 |         — |   24/24 |      8/8 |
| Office      | Planner    |      24/30 |  9/12 |  8/11 | 17/23 |       0/1 |   27/30 |      7/7 |
| Office      | Structured |      24/30 |  8/12 |  8/11 | 16/23 |       0/3 |   19/30 |      7/7 |
| Garage      | Planner    |      22/30 |  6/10 |  9/12 | 15/22 |       1/3 |   21/27 |      8/8 |
| Garage      | Structured |      23/30 |  6/10 |  9/12 | 15/22 |       1/3 |   23/27 |      8/8 |

Life rose from 35/43 to 37/43 full matches. Tactical fell from
32/45 to 31/45. The structured gains in Life came from three
reservation collections. Both matched 13 reservation facts. The earlier
Planner matched every supported Haggle and the structured reader lost one.
Neither setting represents the range of ordinary Life.

| Full matches by availability                         | Planner | Structured |
| ---------------------------------------------------- | ------: | ---------: |
| Fact                                                 |      17 |         17 |
| Attempt available immediately                        |      24 |         25 |
| Movement needed this turn                            |       9 |          9 |
| Later turn needed                                    |      17 |         17 |
| Of the later turns, alternatives requiring agreement |       3 |          4 |

Only two of the Planner's immediate attempts and one structured attempt
were tactical. Garage had no immediately available matching attempt.
Both readers had 64 full matches excluding offers. No action was taken.

### What changed on the same requests

Both succeeded on 61 supported turns and missed 14 together. Structured
alone matched seven (L03, L04 reply, L08 reply, O07 reply, O08 and both
G04 turns). Planner alone matched six (M10, O03, both O11 and both G15
turns). Repeated turns share context. A one-turn margin in one sample
does not establish a winner.

| Diagnostic slice                                                    | Recognized, Planner | Recognized, structured | Full, Planner | Full, structured |
| ------------------------------------------------------------------- | ------------------: | ---------------------: | ------------: | ---------------: |
| 46 conversations using shared vocabulary                            |               82/92 |                  80/92 |         62/72 |            59/72 |
| 14 involving prices, limits, owned waiting or explicit alternatives |                8/28 |                  23/28 |          5/16 |             9/16 |

The second group includes whole conversations if either turn needs
one of these features. It includes express permissions the older
translation could sometimes infer. The first group still differs in
prompt and format. The comparison supports keeping explicit financial
terms as a research direction. It gives little evidence for making
every restriction assignable to a person.

### Where the right choice was lost

The public list gave each reader the expected option on all 88 supported
turns and both chose it 88 times. The deterministic reviewer then received
the chosen ID together with the reader's interpretation. It showed 73
expected previews for Planner and 72 for structured. Six and four of
those respectively missed at least one graded term. No wrong ID reached
a preview. Strong selection here depends on these short, visible menus.

**All 16 supported structured turns with no preview** fall into four groups.

- **Six involving an answer.** In O03, O11 and G15, “no answer needed”
  was attached to the respondent. The reviewer accepts this condition
  on the player's request. Both turns in each pair were blocked, including
  G15's switch to silent observation. This accounts for 11 of 19
  unhonored details. The model's reading is linguistically reasonable.
  The interface asks it to choose between two plausible representations
  with different consequences.
- **Four involving location.** L05, L09 and both L13 turns bound Mara's
  counter to an unknown place. Collection was available here. The packet
  gave availability without explicitly locating the player at Mara's stall.
  L13 kept the revised cap correctly and still refused. In L09 the reader
  also turned a willingness to pay the balance into an exact 96 eb offer
  inferred from the menu. The player had given no exact figure.
- **Four involving unexplained conditions.** M10, both O10 turns and O14
  added a binding term to a routine pitch or distraction. The reviewer
  could only ask which conditions were required. No specific extra
  obligation had been established.
- **Two invalid corrections.** L14 used an absent subject when replacing
  an exact offer with a cap. G07 removed the payment while permitting an
  unpaid alternative, even though the player remained willing to pay.
  The third invalid result, L07's unsupported extension, used an unlisted
  subject. It earned no withhold credit.

The earlier Planner suppressed 15 supported previews. Seven involved an
unresolved requirement, four an assumed mandatory condition and four a
wrong initiator. In G04 it treated the proposed respondent as the person
making the offer on both turns. Structured preserved the exchange.

### Review beyond the score

- **Right preview, incomplete record.** Both showed the requested
  stationary pause (G08), correct visible injuries (both G09 turns)
  and both-person comparison (G10). They lacked the explicit owner,
  method or group requirement. Planner also showed the correct group
  and stationary responses on O03 and O07 replies. The missing terms
  matter on later edits. The frozen misses stand.
- **Potentially unsafe defaults.** On the O03 reply and G10 opening,
  Planner's merged request permitted narrowing to one listener despite
  a requirement for both. Both previews kept both people. This is a
  latent permission error. No silent change of actor, purpose, payment
  or restriction was apparent in the displayed previews. This run
  cannot demonstrate safety on other menus or subsequent turns.
- **Withheld for the wrong reason.** A valid withhold requires a parsed
  request and no preview. It does not measure explanation quality.
  Planner asked about an unpaid pause on L03, L04 reply, L05 and L09.
  Structured did so on M10's 65 eb bargaining reply. That explanation
  belongs to a tactical exchange and makes no sense in either Life
  scene. Only 19/32 and 26/32 unsupported turns respectively included
  all required terms.
- **Real gains.** In L04 the structured reader refused the exact 101 eb
  tender and allowed the corrected 96. In O08 it offered an explicitly
  permitted unpaid alternative, disclosed the missing payment and withdrew
  it when payment became essential. O15 and G12 disclosed the uncertain
  benefit to the right person. All offers required agreement.

## Recommendation for review

Keep the explicit quote, cap and permission distinctions. Before spending
on another comparison, test a narrower change offline against these same
responses. Give each rule one clear meaning. Treat “no answer needed”
as a property of the interaction, preserve who must stay put and who
pays, and supply an explicit current location. Require concrete evidence
for any extra condition that blocks a request. Restrict refusal reasons
to available effects in the scene. Never waive a condition just because
the model picked a plausible option.

Measure which failures that could actually repair, retain every existing
correct preview, and challenge each proposed repair with the opposite
condition. Count cases that need fresh language interpretation separately
from those fixable with the saved inputs. Include a dedicated set of
initial refusals with unchanged, still feasible goals for any future
recovery test. Freeze these results as development evidence. Seek
approval before further research, fresh inference or integration.

## Verification and limits

| Per 120 scored calls |       Planner |    Structured |
| -------------------- | ------------: | ------------: |
| Median / p95, ms     | 2,481 / 4,203 | 2,572 / 4,224 |
| Input tokens         |       196,264 |       269,779 |
| Of those, cached     |       130,286 |       202,043 |
| Output tokens        |        15,713 |        19,768 |

Timings include the model request and exclude queueing, game UI and
persistence. This is one sample of authored, fixed replies on four
fixtures. There was no browser play, player rating or Life transition.
Earlier blind playtests use different tasks and grading.

Protocol and live harness exited 0. Typecheck, focused lint and format
checks passed. The offline report
reconstructed all 240 interpretations, previews and grades from saved
responses. The trace check rejected missing, duplicate and altered records.
A separate Python calculation verified each grade, effects and paired
counts. An initial diagnostic filter misread the @ in the seller ID as
restriction ownership. Corrected at fcde1dbc, cross-checked against
the 14 excluded IDs. All 240 graded rows stayed byte-identical.

Use a fresh destination for offline replay with the private trace and
installed dependencies. No API key is needed.

```sh
bun evals/gmPlan/transfer/report.ts /path/to/live.jsonl /tmp/fresh-transfer-results
```
