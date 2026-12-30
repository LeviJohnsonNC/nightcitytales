# Life and Job art

Work on `codex/life-and-job-art-direction` from `c4896d2b`. The creator and the signed-in game's save format stay unchanged.

## Coverage on main

- The 1,013 existing Life art slots cover all 71 public floor plans. Looking at generated retrieval jobs exposed eight additional sites with 34 rooms that the player can actually enter. The audit sampled seeds 1 through 50,000 using the game's own generator.
- Of 42 places with authored outdoor ground, 11 have dedicated paintings for the clock. The other 31 include an underground site with permanent lighting. Together they need 61 views.
- Five kinds of retrieval objects share symbolic recovery art. Give them specific illustrations only on confirmed recoveries, retaining the symbolic fallback for an unknown object.

## Progress

- 00:17 UTC, December 30. Baseline inventory complete. Next generate and review the missing art, verify which events and locations can show it, and run catalog, integration, browser and build checks. No player data or live model calls needed for the audit.
- 00:30 UTC, December 30. Reviewed and encoded 18 rooms at the bodega, tower, counting house and gatehouse. Moved home photo selection into the scene resolver so it can respect a confirmed setting. Restricted lead art to actual hints in story jobs. Began matching recovery art to the active job and site. Next test these rules, encode remaining rooms and paint the targets and outdoor views.
- 00:37 UTC, December 30. 18 rooms and 5 recovery close-ups are in the manifest. The scene, answer and job checks passed (146 tests), as did type checking, scoped lint and formatting. Next cover the other 16 rooms and 61 outdoor views, then verify the complete set in the player.
- 00:44 UTC, December 30. [Draft PR #627](https://github.com/LeviJohnsonNC/nightcitytales/pull/627) open. All 34 job-only room views and 5 recovery details are in place. Named doors and entrances no longer establish an interior, and a walk-on cannot stand in for a venue speaker. Checked all 14 retrieval plans, reloads and ordinary non-job visits. 148 focused tests, scoped lint, type checking and formatting passed. Next cover outdoor locations.
- 00:59 UTC, December 30. Completed the first 12 pairs of outdoor views for 63 paintings total. The 149 focused tests include 05:59, 06:00, 17:59 and 18:00 changes. A local Chromium run showed each of the 63 selections with the expected alt text and crop in both the desktop and phone layout. Next finish 18 pairs and the Underground, then review the rest and check the full build.
- 01:13 UTC, December 30. Reviewed and encoded 94 paintings. Checked all 63 rooms across the 14 eligible retrieval sites against the generator. Narrowed the loading dock and cemetery matches to the correct places, and removed repeated venue text in the illustrated view. Next finish the last six night views, verify each selection in the player and run the full suite and build.
- 01:19 UTC, December 30. All 100 paintings are registered in two sizes. [Review the paintings and their triggers](gallery.md). All 192 targeted tests, type checking and lint passed, with 16 existing lint warnings. Checked all 100 in Chromium and WebKit at 1440×920 and 390×844, then rechecked the seven adjusted crops. Verified the 1,113 Life slots and wider views for 43 of 2,666 sampled story room appearances. Next finish the browser regression suite, production build and CI.
