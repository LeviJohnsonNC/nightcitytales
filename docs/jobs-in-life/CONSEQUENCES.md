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
