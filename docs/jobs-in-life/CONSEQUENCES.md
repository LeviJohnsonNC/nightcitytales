# Jobs that follow you home

Base `ab6bede7` on `codex/jobs-that-follow-you-home`. This is the work log for the follow-up to [Jobs in Life](REVIEW.md). Player stories and save data stay private.

## Goals

- Exercise Opera, a retrieval, an unfamiliar generated story and a personal request. Separate scripted evidence from uncoached play.
- Author distinct costs and real alternatives to pivotal missed checks in all eight remaining written jobs. Respect existing saves, story secrets and ending conditions.
- Make the people involved, the work they offer and life away from work react to what the player actually did.
- Give generated jobs distinctive decisions, competing interests and consequences.
- Validate the campaign loop, saves, UI, existing jobs and release gates. Keep deployment and the merge with the owner.

## What changes for each job

Each rolled step has a stated risk and a specific consequence for missing it.
Some also offer one different method after a miss. Which methods appear
depends on the character, their company, their equipment and what they
actually did. The new method uses the same difficulty and has its own risk.

| Written job                                                                  |   Rolls | Decisions with another approach | Methods | Trust costs | Messages | Place details |
| ---------------------------------------------------------------------------- | ------: | ------------------------------: | ------: | ----------: | -------: | ------------: |
| [A Night at the Opera](../../src/engine/stories/aNightAtTheOpera.ts)         |      16 |                               3 |       6 |           1 |        6 |            15 |
| [Staying Vigilant](../../src/engine/stories/stayingVigilant.ts)              |      20 |                               4 |       9 |           1 |        8 |             6 |
| [Popcorn-Flavored Kibble](../../src/engine/stories/popcornFlavoredKibble.ts) |      12 |                               3 |       6 |           2 |        8 |             5 |
| [Reaping the Reaper](../../src/engine/stories/reapingTheReaper.ts)           |      12 |                               3 |       6 |           2 |        8 |             5 |
| [Haven’t Got a Stitch to Wear](../../src/engine/stories/stitchToWear.ts)     |      11 |                               3 |       7 |           1 |        7 |             5 |
| [Agents of Desire](../../src/engine/stories/agentsOfDesire.ts)               |      15 |                               4 |       8 |           3 |        8 |             8 |
| [Drummer and the Whale](../../src/engine/stories/drummerAndTheWhale.ts)      |      15 |                               4 |       8 |           2 |        7 |             6 |
| [Bathed in Red](../../src/engine/stories/bathedInRed.ts)                     |      15 |                               4 |       8 |           1 |        7 |             4 |
| [One Red Night](../../src/engine/stories/oneRedNight.ts)                     |       9 |                               4 |       8 |           3 |        8 |             5 |
| **Total**                                                                    | **125** |                          **32** |  **66** |      **16** |   **67** |        **59** |

These are authored possibilities. A single event can affect both a person
and a place. A costly mistake can reduce the trust you earn from a person
once per job. Each place gets at most one detail from that job, and at most
one person leaves a message about it. A later job with the same person can retire the old
message. An uneventful delivery can stay quiet.

The [campaign replays](../../src/features/life/gm/__tests__/story.test.ts)
check all eight follow-ups through the return to Life. The
[generated story tests](../../src/engine/tales/__tests__/firstMeeting.test.ts)
check twelve plots with three possible truths and four tiers, including the
earlier saved versions. The [busy-day tests](../../src/features/life/gm/__tests__/gmTurn.test.ts)
check that the GM hears the right callback and the unrelated business stays open.

The [apartment checks](../../src/features/life/gm/__tests__/people.test.ts)
put a fixer’s message and a housemate’s invitation on the same morning.
They check that returning the call and sharing coffee are separate decisions.

## Review and limits

[PR #653](https://github.com/LeviJohnsonNC/nightcitytales/pull/653)
includes main `00e0c098`. The implementation checked is `d5a2b327`.
There is no additional migration or deployment.

- All 8,451 tests in 557 files passed, along with typecheck, formatting and
  the production build. Lint reported 14 existing Fast Refresh warnings and
  no errors. The [database replay](../../supabase/replay/job-offer.test.sql)
  interrupts settlement and retries it with a different payment and
  disposition. The original receipt, cash and contact standing must still
  agree on return to Life. [CI for the implementation](https://github.com/LeviJohnsonNC/nightcitytales/actions/runs/53089504878)
  passed both jobs, including the replay on a fresh database.
- The integrated build at `f821f2cb` passed 54 desktop and phone cases in
  Chromium, 27 phone cases in Mac WebKit and both offline GM pilots. After
  the correction to four generated details, the affected browser cases passed
  again in both engines. On `d5a2b327`, two household checks in Chromium
  and nine cases at 320 pixels passed. Additional checks in both browsers
  confirmed that the fixed header left the draft, stakes, roll button and
  connected call visible. The recovered draft still accepted keyboard edits.
- A production build of main with the same dependencies put the compressed
  story bundle at 395 kB. With these changes it is 439 kB. Both builds warn
  about large chunks and an ignored inline imports option. This is a size
  comparison. Loading time on the player’s phone remains unmeasured.
- The [uncoached playtest](REVIEW.md#a-fresh-run-without-coaching) belongs
  to the owner. Play on a physical phone and desktop, including a return
  after a break. The scripted visits use isolated saves and controlled dice.
  They cannot measure real GM dialogue, live service delays, signed-in save
  recovery or how the sound comes across on a phone. Private review images
  and notes stay outside the repository.

## Progress

- 2027-01-01 02:09 UTC. Verified the merged tree, isolated checkout and open PRs. Running four local browser scenarios and the two offline One GM probes before edits. No metered GM configured here. The owner will play independently. The two #644 migrations remain listed as pending. No changes to hosted data.

- 2027-01-01 02:17 UTC. Baseline ab6bede7. Both offline One GM visits passed, including the misread instruction. Desktop Chromium 5/5 and phone 4/5 including the Opera ending and both withdrawals. The phone retrieval paid correctly but its map import exceeded 10s at jobs-in-life.spec.ts:332. Isolating in WebKit. Inspection found 82 of 109 rolls still defaulted to the same miss in the other eight stories, six Opera-specific suggestions in the shared engine and a generic trust line when an old contact rings.

- 2027-01-01 02:23 UTC. The unchanged phone retrieval passed on Mac WebKit, including the map and return to Life. Baseline Chromium timing remains recorded above. Added room-specific risks and outcomes to every remaining written roll, including five in Opera. All eight other missions now have new approaches at 29 decisions (60 routes). Tests fork reachable campaigns at real decisions. Typecheck, scoped ESLint, diff checks and 122 tests passed, including 600 simulations per story and the existing One GM turn harness. Next connect consequences to settlement and Life, then the generated stories and all release checks.

- 2027-01-01 02:24 UTC. Pushed 13318a7b in [#653](https://github.com/LeviJohnsonNC/nightcitytales/pull/653). Integrating main e640d91f with the recorded deployment of both #644 functions. The only conflict was this project's handoff. Compared both Drizzle files to their Supabase sources byte for byte. This supersedes the earlier pending note. Our checks do not touch the hosted database.

- 2027-01-01 02:38 UTC. 4040fd43 pushed with main’s Drizzle note. Local milestone under test adds settlement facts, place memories, specific calls and priced mistakes to all nine written stories, personal nights and quick handoffs. No new writes on load. Typecheck passed before adding tests. First coverage pass caught the missing spa detail and an incomplete day fixture, both addressed locally. Next finish re-entry and aftermath UI, verify reloads and contact identity, then generated work and release checks.

- 2027-01-01 02:43 UTC. The Life changes are ready for browser integration. All 359 checks in the 15 relevant suites pass, including every new failure flag, day tick and reload, authored and personal simulations, exact people and addresses, call priority, expiry, quiet delivery and old receipts. Scoped ESLint passed. Typecheck and formatting passed after correcting two test fixture types. The offline web guidance lookup lacked registry metadata, the standalone lookup succeeded and touched no project dependencies. CI was green on 4040fd43. Next version only future generated jobs, exercise the new paths in the campaign and check release gates.

- 2027-01-01 02:55 UTC. 29f023a4 pushed. Added a versioned draw for all 12 generated plots. The parked job is reconsidered after settlement, on equal rotation and faction terms. Earlier ids and quotes keep their original paths. All 421 focused checks passed with scoped ESLint and typecheck, including 144 new draws across all 36 truths and four tiers, both directions of the hotel choice through the campaign with a disagreeing scripted GM, and full generated runs. Next verify and refine desktop and phone re-entry, check the cross-job return, then run release checks.

- 2027-01-01 03:03 UTC. 05661c11 pushed with all three milestones. Chromium at desktop width confirmed earned hotel help after a reload and the studio failure, camera recovery, payment and lost trust. In the full cast, an ordinary character story displaced the call first, then a separate 14-day run displaced it every single day. The one-person unit check missed this. Next preserve urgent and dated commitments, have post-job calls compete ahead of flexible stories, ensure a direct callback resolves the right opportunity, and retest full-cast re-entry and travel. Browser fixture changes remain local.

- 2027-01-01 03:09 UTC. The full-cast run now brings a job caller back ahead of optional story beats, behind fixed trouble, commitments and grudges. An unanswered call survives incidental moves. The phone fixture ran the studio story through a recovery, an earlier cost visible in Aftermath, Life on a later day, an editable callback, a reload, departure and return. A second phone run covered the hotel decision and earned help. Desktop covered both through the call and recovery. Scoped lint, typecheck and 213 checks passed including interrupted message saves after correcting fixture imports. 05661c11 CI green. Next carry faces into calls and contacts, polish the choices, review generated consequences and run all gates.

- 2027-01-01 03:11 UTC. f9d52523 pushed. The next local batch keeps the correct portrait through voicemail, a connected call and Contacts, brings shared work into the dossier and separates the two optional offers. All 149 written appearances match their files after decoding, including 24 with reordered fields. The 132 relevant checks passed, typecheck passed, scoped lint has one existing Fast Refresh warning. Four Chromium phone and desktop scenarios passed with visual inspection. Next review later generated risks, interests, input and outcomes. Run broader signed-out release checks after that.

- 2027-01-01 03:22 UTC. 83e3925f pushed. Added later risks and branch-specific traces to new generated jobs, with the busiest rescue exits leaving visible damage. Checked 113 combinations of truth and plot ending and all 144 plot, truth and tier samples. All 212 focused checks passed. Sending the printed sentence failed on two plots because the object ended with ‘plan’ before ‘to’. Now all 24 drafts and deliberate rewrites pass with ambiguous, quoted and cross-party controls. Narration cannot reveal the deal’s proof early or add separate purchases on commitment. Corrected tests, 255 passing, typecheck and scoped lint green. Next run the eight written stories through actual campaign turns after a miss and a reload, then broader verification.

- 2027-01-01 03:32 UTC. bbf63db1 pushed. Ran eight new campaign routes with scripted GM tags and fight results, actual travel, rolls, a save between the miss and the new approach, settlement replay and return to Life. Seven passed initially. An ordinary directions filter ate the bathroom investigation in Bathed in Red. A similar errand in a generated story and ambiguous endings surfaced in the wording audit. Narrowed the exceptions to the complete requests in their own scenes, checked competing endings and kept questions, quotes and conditions out. All 214 intent and campaign checks now pass. Gave test skills complete row IDs after the first typecheck, then reran all eight routes, typecheck and scoped lint successfully. Next full browser and release checks.

- 2027-01-01 03:40 UTC. 3c367fda pushed. All 54 Chromium Jobs checks passed at 1366 and 390 px, including retrieval and the map after preparing the local server. The expanded studio receipt contradicted a saved relationship with a blanket claim that nothing had happened. Removed that line and redundant amounts, kept the numbers behind the change in trust, and tied the first Life recap to the shared work. Blocked old contacts with the same key but a different identity. All 153 related checks, scoped lint and typecheck passed. Local follow-up adds keyboard and accessibility checks to the affected screens. Next the browser review of these changes, WebKit and release checks.

- 2027-01-01 03:43 UTC. The changed settlement and recap paths passed all 12 desktop and phone Chromium reruns. Scanned the Job choices, Aftermath and voicemail for accessibility and inspected the phone receipts and recap. The personal cost and payment both show. The future message only shows on its day. Next Mac WebKit and narrow phone layouts.

- 2027-01-01 03:50 UTC. e990573f pushed. All 27 Mac WebKit phone cases passed. Improved the wrapping of the Job clock and the draft action. Rechecked nine narrow Chromium scenarios at 320 pixels and the affected twelve Chromium phone and desktop and six WebKit phone cases, all passed. Updated README, ROADMAP, One GM and the review guide, checked links, formatting and both SQL copies against main. Added an interruption after cash and trust writes and a conflicting retry through return to Life in the disposable job-offer SQL test. Fixture JSON is valid, actual replay pending in CI because this Mac lacks psql and Docker. Next full local checks and CI.

- 2027-01-01 03:56 UTC. 6fa43408 pushed. Migration replay including the interrupted settlement and conflicting retry passed on GitHub. Local format, types, 8,368 tests in 554 files and lint passed with 14 existing Fast Refresh warnings. An additional 27,000 simulated runs exposed three Opera outcomes whose callers lost priority to an unconditional invitation. The new regression failed before the change. Gated the invitation on the actual conversation, then 128 focused checks, local types and lint, and both offline GM pilots passed. A 12,000-run follow-up allowing in-room introductions reached every Opera caller. One loss in another job needs directed coverage. Two exploratory probes expected a special combat plan. Ordinary fights intentionally have no such plan. Verify the encounter roster and resulting flags instead, then recheck the final implementation and build.

- 2027-01-01 03:57 UTC. The directed route reached the previously unseen loss through the real open scenes, an overnight change, and a scripted battle result. With the supporting evidence, exactly one person calls. Without it the same ending produces no call. The earlier simulation gap was the probe relying on a fight id matching the event id. No combat rules changed. All written trust costs and place details appeared in the random runs. Next validate this last caller change with the full suite, build and CI.

- 2027-01-01 04:03 UTC. The caller fix at 5d6d10dc passed all 8,369 tests in 554 files. A final inventory check found that a broken scanner could still appear in suggestions and a broken set of picks could unlock another attempt. Both failed in scripted play before the fix. Job methods and suggestions now check condition together with quantity, including at resolution. Repair restores the option. Two directed regressions, scoped lint and typecheck passed. Next the complete checks, browser replays on this revision and PR review.

- 2027-01-01 04:09 UTC. 9110acb6 pushed. Both offline GM pilots, all 8,370 local tests, lint, formatting and CI migration replay passed. Another campaign probe found that a model-suggested fight could crowd out a submitted second approach and an invented handoff could survive the check preview. Reproduced both before isolating the preview. Verified three mistaken replies through the actual turn, 682 checks across 18 suites, scoped lint and types. Audited 138 suggested actions across the written stories and 36 generated variants against real skills and difficulty. Next replace the generic success text at these decisions, recheck the game and review CI.

- 2027-01-01 04:14 UTC. 9110acb6 passed both CI jobs. 0fdcfc47 is the local preview fix. Added short, spoiler-safe success text at 32 written decisions and 12 generated decisions. All 138 suggested routes resolve to the intended goal and difficulty. Across four focused suites 212 checks passed after replacing a brittle first-word test. Updated the scripted browser GM to pass through the goal after three previews exposed its old canned response. The three changed scenes passed at 320 pixels. Also confirmed the stakes and button share the actual viewport before tapping. Next full desktop and phone checks, test suite, build and CI on this revision.

- 2027-01-01 04:22 UTC. ce431af9 pushed. Static checks passed with 14 existing warnings and both offline GM visits passed. Chromium passed 53/54. The mobile Opera replay logged a page event during the dev server’s 22:19:04 stylesheet hot update while a test file was being edited. Recheck on a stationary tree. A separate busy-day probe with ten other situations reproduced a missing voicemail in the narrator’s context, a stale message competing for the scene after later work, and the wrong message for two people sharing a first name. Prioritize the person being called and the delivered message within the existing limits. Expiry and supersession now apply before Life selects the scene. Two campaign regressions including the unanswered second message, all 109 related checks, types and scoped lint passed. Next browser checks without edits, full suite, build and CI.

- 2027-01-01 04:28 UTC. c06eaac9 pushed. All 54 Chromium cases passed, including the interrupted Opera test, with the dev server held steady. Main moved to 00e0c098 during the callback work. Integrated #652 with a normal merge, preserving both handoffs. The only conflict was this index. Added tests for returning a job call and accepting a housemate’s invitation at the same time of day. Neither action answers the other. All 382 checks across 13 related suites passed, along with typecheck, scoped lint and local guide links. Next repeat release checks on the combined build and verify the open PR.

- 2027-01-01 04:37 UTC. f821f2cb passed CI including database replay, all 54 Chromium and 27 Mac WebKit Jobs cases, both offline GM visits, formatting and lint with 14 existing warnings. A comparison of 400 generated offers and later scenes exposed four inconsistent details. The hearing day, walker, hotel and clinic part now reuse the plot’s own draw. Four new regressions failed before this change and passed afterward. The same 400 comparisons now agree, along with all 138 approach previews, 464 checks in 11 suites, typecheck and scoped lint. Next recheck the affected browser cases, household integration, narrow layouts, full tests and production build.

- 2027-01-01 04:47 UTC. d5a2b327 pushed. Full suite, production build, types, the changed browser cases and the fresh database replay passed. Checked the 27 local captures and their private review page at 320, 390 and 1366 pixels. See the [verification summary](#review-and-limits). Both CI jobs passed. Next check the final PR status and compare the owner’s playtest notes with these scripted runs.
