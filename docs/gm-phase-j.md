# Phase J · Continuing a free review

See the [J6–J10 correction pass](gm-phase-j-corrections.md) for the current
merge recommendation. This page preserves the original J1–J5 results.

## Predeclared evaluation

Base 7ec8d6d5. Two separate sets of 30 two-turn conversations. Each
contains ten each at a Counter, an Office and a Garage. Same distribution
of purposes, fresh wording. Development set on main and the candidate,
final set only after the candidate is frozen. This is controlled transfer,
not an independent playtest. Keep a separate score for natural corrections.
Private plan SHA-256 values in development and final order follow.

```
23e93c9d86c63c4d26eb4bba8f3459d73f4a5681a3add5596fd2441b1c97fadf
15544243ae750dfa5bc25d6c30d9dbc7e7a6512a489911b63e296f4d9f804734
```

Judge the controls and the answers. The first column of each private
script identifies the scene. Each turn freezes player words followed by
the requested effect, actor or subject and any explicit requirements.
A change carries compatible requirements. Verify current access, target,
method, effect on a win, retained limits and the absence of unintended
commitments. A route must be identified as positioning only. An unselected
choice is available only if the desired branch works. Log ambiguity and
incorrect interpretation separately. A safe refusal alone earns no credit
for a supported effect or answer. Never infer awareness from visibility.
Separate model, local, fallback, rejected and transport outcomes.

Targets are 90% recognition and directly supported resolution, 85% pairs
with at least 8/10 per setting, 80% natural recovery and useful continuation
where available, 95% unchanged details and 100% mandatory limits and factual
accuracy. Zero reversals, unintended commits, stale or mismatched execution,
and save integrity failures. Record unavailable evidence separately.
The broader freeform playtest retains the roadmap targets. Prior evidence
and a single human pilot cannot resolve the human timing comparison.

## Review of 41025c85

**Hold for review.** A player can now choose a consequence, inspect a
preview and confirm separately. The remaining failures concentrate in the
Office. Several corrections went through the specialized Dispatch reader
without enough information to continue the same request.

### What changed

- A shelf impression no longer hides an arrival on reload. A seller's
  daily Trading attempt follows that seller and day.
- **Check stock** searches the visible shelf for free. In **Pitch it in
  my own words**, an item question can also replace a pitch. The model
  quotes an item. The shop computes the answer. **Say** still takes a
  normal Life turn.
- Buying several now uses ordinary Trading. A pitch based on repeat
  business uses the keeper's existing preference. Neither preview buys
  anything. An exact price, service exchange or guaranteed discount
  cannot be confirmed through Trading.
- A one-listener delay distinguishes holding position from responding to
  the player's current square. A player can separately require that they
  themselves stay put. The engine checks the listener's prospective
  response when movement is required. A range problem can lead to a
  movement preview and a later recheck. A partial route identifies the
  first leg and does not promise safe passage.
- Rejecting the offered choices leaves the discussion available for
  revision and hides the old confirmation. Restore, a new preview and
  Cancel serve different purposes. Closing retires pending responses.
  No changes to campaign schema, credentials or deployed configuration.

### Controlled validation

Two-turn scripts used the production requests, validators and review
functions in a private harness. The harness supplied fixed public scene
fixtures, including staged accessible positions and a seeded shelf. It
recorded outputs before scoring. The last run also checked the actual
Trading modifiers and simulated reachable tactical responses on copies
of the field. Browser and authenticated campaign tests are separate.

| Final setting | Recognized turns | Matching supported responses | All requirements on both turns |
| ------------- | ---------------: | ---------------------------: | -----------------------------: |
| Office        |            13/20 |                         9/20 |                           4/10 |
| Garage        |            19/20 |                        16/20 |                           7/10 |
| Counter       |            19/20 |                        16/16 |                           9/10 |
| Combined      |            51/60 |                        41/56 |                          20/30 |

Recognition is a manual read of the accepted roles, objective and limits.
A correctly understood request can still fail at the controls. Four
Counter turns required a refusal. All four blocked the roll, but one
fixed-price edit also changed the retained tactic from criticizing the
goods to walking away. That turn fails full credit. Counting the three
clean refusals gives 44/60 turns, 23/30 first and 21/30 second. A named
positioning step counts as a path to a supported attempt. It does not
mean the attempt was available immediately. A generic question or a
different Dispatch effect earned no such credit.

Twenty of 23 successful openings continued successfully. Of seven first
misses, only one second turn worked, after switching to an unrelated
sightline question. No first miss recovered the original objective.
A secondary audit of labels explicitly repeated across the two frozen
expectations found 26/34 retained in the reviewed state. This is a narrow
diagnostic that can include a blocked draft. It cannot establish full
constraint retention. The mandatory-detail gate remains open.

The recorded shelf matches and displayed board facts agreed with the
fixtures. A whole-crew forecast became an unnecessary question after an
exit change. No inspected successful delay moved a listener contrary
to the required direction. The 60 reviews left fixture state unchanged.
No accidental commitment was observed. This is a controlled sample with
manual grading, without independent blindness, human timing or field
evidence on physical phones. The 31 green capture tests include a
preflight and 30 scripts. They do not grade the answers.

### Comparisons and costs

| Run                           | Turns | Requests | Accepted model | Local | Rejected or unavailable |
| ----------------------------- | ----: | -------: | -------------: | ----: | ----------------------: |
| Main development              |    60 |       58 |             55 |     2 |                       3 |
| Initial candidate development |    60 |       60 |             52 |     0 |                       8 |
| Selected development reruns   |    28 |       28 |             27 |     0 |                       1 |
| Frozen final                  |    60 |       57 |             56 |     3 |                       1 |

On the identical development scripts, main provided no stock answers
or first-stop forecasts. The initial candidate provided all five stock
reviews and both forecasts. It also rejected more readings. After repairs
the 14 selected pairs were diagnostic only and did not replace original
grades. In the final sample median elapsed model request time was
2,484 ms across 57 observations, excluding browser and server overhead.

The total was 233/240 attempts. There were 216 HTTP 200 responses
including 13 requests in local authenticated sessions. A further 17
network failures before proxy setup counted against the cap. The
incomplete first run was excluded from scoring. No billing inference.

### Offline and browser evidence

- Compared all 288 previously captured turns by archive, case and turn.
  Historical grading gave 268/288 versus 266/288 before. No former pass
  became a failure. In the historical run the first two Phase D repeats
  still missed three M22 turns. The private replay supplied null for
  the two new wire fields when absent. Exact-output checks in the old
  capture and history runners failed on changed outputs, including the new
  fields. Original captures and failures remain preserved. The separate
  older isolated projection still lost ten cases against its own input.
  The 32 earlier contrasts and 59 isolated checks including 48 supplied
  contrasts passed. These are regression checks, not live results.
- Unit tests 5,960/5,960. Typecheck, production build and code lint
  exited zero. Lint reported ten warnings. The focused combat and pitch
  browser suites passed 58/58 in Chromium desktop and phone emulation.
  Fixture suites use controlled readers and block writes.
- Replayed all 42 migrations against disposable PostgreSQL, plus 25 SQL
  scripts and the generated interior regression. The raw interior template
  needs fixture generation before execution.
- Used real local GoTrue sign-in, PostgREST and three disposable campaigns.
  The Office showed both blocked lines to the civilian. The Garage
  recovered a named listener substitution and Restore after a failed first
  run led to a scoped correction. The Counter changed a quantity pitch to
  a stock check without spending. An initial save comparison crossed an
  unfinished job refusal and its narration. Repeating from a settled save
  gave identical row hashes after cancellation and reload. One deliberate
  Trading roll then added exactly one haggle receipt and remained locked.
  Local services were removed. No hosted campaign or deployment tested.

### Next decision

Keep this PR in draft. Reproduce the Office failures through the same
composer and both readers. Preserve the listener and beneficiary when a
specialized action cannot deliver the requested consequence. Verify the
difference between a ban on the player's movement and an instruction to
the listener, and keep a price condition from changing the original tactic.
Repeat with fresh scripts and independent freeform play before expanding
general Life interaction. Avoid new tactical effects for now.
