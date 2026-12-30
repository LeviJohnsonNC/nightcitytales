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
