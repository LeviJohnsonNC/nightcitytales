# Jobs that follow you home

Base `ab6bede7` on `codex/jobs-that-follow-you-home`. This is the work log for the follow-up to [Jobs in Life](REVIEW.md). Player stories and save data stay private.

## Goals

- Exercise Opera, a retrieval, an unfamiliar generated story and a personal request. Separate scripted evidence from uncoached play.
- Author distinct costs and real alternatives to pivotal missed checks in all eight remaining written jobs. Respect existing saves, story secrets and ending conditions.
- Make the people involved, the work they offer and life away from work react to what the player actually did.
- Give generated jobs distinctive decisions, competing interests and consequences.
- Validate the campaign loop, saves, UI, existing jobs and release gates. Keep deployment and the merge with the owner.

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
