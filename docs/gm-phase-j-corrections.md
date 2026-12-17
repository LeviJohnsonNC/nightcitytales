# Phase J · Corrections and merge review

**Hold the gameplay merge for one independent check on the final code.**
The Office improved from 4/10 to 9/10 complete conversations on different
controlled scripts. Both live misses blocked a listener change. The original
run fell short on detail retention, and the fixes came after scoring. No
opening failed, so natural recovery remains unmeasured. Keep the present
scope through review. No new combat mechanics or general Life rollout.

## J6 · What failed

Replay reproduced all 60 recorded [J1–J5](gm-phase-j.md) reviews. The
original grades stand. Rechecking the actual composer and simulating
successful Dispatch responses added two qualifications.

- A player could reach the protection composer where the isolated reader
  had refused a request. Routing into review belongs in the test.
- In two Office conversations the talk action could make a guard skip an
  attack and hold position for one activation. One opening needed a
  three-square approach. An available engine effect, a named route and an
  immediately usable control are three different observations.

Other failures included losing the listener across readers, selecting an
opponent the player had left open, confusing a movement restriction with
a refusal to act, losing members of a group on an exit change and changing
a seller pitch on a price-only edit.

## J7–J8 · Candidate d14f2778

The composer and evaluation now share the review entry decision. An
Office correction can carry a common listener and beneficiary out of a
Dispatch discussion. An unselected offer stays unselected. An unnamed
opponent leaves the choice open. A restriction on the player's own
movement is independent of asking another person to stop. A group
forecast keeps its scope when changing exits. Adding a mandatory price
keeps the tactic and blocks an unsupported deal. Rolls, movement and
purchases still require their own confirmation.

## J9 · Frozen live results

Fresh controlled scripts used fixed public fixtures, production readers
and validators, and manual grading against the resulting controls.
A supported path includes an explicit listener choice or a concrete
positioning step. Four turns needed positioning and two opened a roster.
No credit for a disabled prior draft. Four Counter turns required refusing
an exchange, guaranteed success or an exact price. All four correctly
withheld the roll and kept any applicable tactic.

| Setting | Recognized turns | Supported responses | Complete pairs |
| ------- | ---------------: | ------------------: | -------------: |
| Office  |            19/20 |               19/20 |           9/10 |
| Garage  |            19/20 |               19/20 |           9/10 |
| Counter |            20/20 |               16/16 |          10/10 |
| Total   |            58/60 |               54/56 |          28/30 |

- The opening passed 30/30 times. Continuation passed 28/30. **Natural
  recovery has no denominator.** In a separate test, 18/18 deliberately
  wrong archived drafts were corrected in one fresh reply, six per setting
  against a minimum of 15 overall. Five of six three-turn conversations
  passed every turn.
- Of 44 target attributes repeated across the two expectations, 40 reached
  working controls (90.9%, target 95%). The two blocked edits lost two
  credits each even though the prior draft was visible. This narrow
  measure counts repeated objectives as well as explicit constraints.
  No observed breach of a mandatory restriction, purpose reversal,
  incorrect visible fact or unintended execution. Shelf answers concern
  listed names only. A missing ammunition label does not establish
  weapon compatibility.
- The Office missed a listener edit when the model's quote failed
  validation. The Garage produced no usable reading for one silent
  retarget and one pause edit in the three-turn set. Both requests
  returned HTTP 200. All three edits blocked the old confirmation.
- The primary set recorded 57 accepted model readings, one local result,
  one rejected reading and one unavailable reading. Median request time
  was 2,433 ms over 59 calls. These scripts exercised the shared scene
  and pitch readers. They do not establish a live Dispatch success rate.
  Dispatch handoff has separate regression coverage.

## J10 · Follow-up and final replay

Revision 0fbc3237 uses the existing roster selection for an unambiguous
request to repeat a supported action with another listener. A separate
condition naming the old person still needs review. Replaying the 96
turns changed only the three misses. In six additional frozen pairs,
five passed. All six openings used the model and all six edits ran
locally. One opening bundled a leading silent method with its subject,
so changing the subject raised an unnecessary question.

Revision e395950f isolates that method when the remainder exactly matches
the verified observation purpose. Offline replay now meets the recorded
expectations on all 108 turns including 44/44 repeated attributes. Only
the three original missed edits and the two turns of the supplemental
case changed from their respective captures. All fixture states were
unchanged. Replay reuses readings, including the third turn after a
changed second turn. It cannot predict a fresh model response or replace
the live grades.

| Call group                                  | Requests |
| ------------------------------------------- | -------: |
| Two-turn conversations                      |       59 |
| Seeded corrections                          |       18 |
| Three-turn conversations                    |       17 |
| Additional pairs                            |        6 |
| Authenticated campaigns including narration |       12 |
| Total                                       |  112/120 |

All 112 requests returned HTTP 200. No retries. The earlier J1–J5 budget
is separate. Private plans were frozen before their respective runs.
SHA-256 digests in order for pairs, seeded corrections, triples, scoring
criteria and supplemental pairs follow.

```
e4067de751fcd70e68d48cac3e4b085b8af47a68e723a60a2bfabfba6ae1d07a
22ca74a7942975f123890d85fe24308d736f19afda3d90e148dd1439108820dd
375f45794d5b475dccab98e0dc0e75b354c9c1a0b764fcbc079949d53f31ab9e
72967ae923bd7c1d847506e4dd6dff766ac90011dcf15d780288d3b96234c576
bf0138eb4707b113869fa4cfe118c574f5529ffa30f7eb5fea82a567604cf9b2
```

## Browser and persistence

Three authenticated, disposable campaigns ran against local GoTrue,
PostgREST and Postgres after 42 migrations. No hosted writes.

- Office kept the beneficiary through opponent selection and showed
  the required approach. Restore, cancellation and reload preserved the
  tactical save. On e395950f a fresh silent study switched from the
  second guard to the first, restored the second and left all 28
  database comparisons identical across the three campaigns.
- Garage allowed rejection, listener change and Restore. After a
  deliberate one-square move, a confirmed pause succeeded 21–11. The
  enforcer stayed at (7, 11) through its activation. The receipt and
  resulting state persisted into round two after reload.
- The initial Counter comparison crossed narration from a previous
  declined job. The event sequence identified that pending work. From
  a settled baseline a quantity pitch, stock question, cancellation and
  reload left all 28 comparisons identical. A deliberate Trading loss
  added one receipt and the daily attempt stayed locked after reload.

The final code passed 60 desktop and emulated phone browser checks,
5,984 unit tests including 24 targeted correction cases, production
build and [CI](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/50091137439).
The historical score stayed 268/288 with no changed grades. Both
contrast suites passed (59 and 32 checks). The private legacy runners
still have 7 history and 10 Phase F exact-output failures and three
earlier M22 misses across two runs. They remain separate from CI.

## Decision

Give fresh testers the three settings on the same identified build before
showing them these cases. Score ten original proposals and a natural
reply per setting against the actual controls. Separate immediate actions,
approaches, refusals and correct answers. Preserve original grades before
directed checks of Dispatch handoff, listener changes, Restore and Cancel.
Use the [original thresholds](gm-phase-j.md#predeclared-evaluation),
including 95% retained details and 80% same-goal recovery when observable.
Report an empty denominator separately. Stop on any reversal, unsafe
confirmation or unexplained save change. If the controlled scope transfers,
merge this bounded change and revisit wider Life separately. An isolated
wording miss alone need not start a new architecture cycle.
