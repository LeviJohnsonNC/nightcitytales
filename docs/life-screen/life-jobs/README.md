# Life and Job art

This page records the first 100 paintings. [The second collection](../life-jobs-two/README.md) adds 200 and updates the room and venue counts below.

[Browse all 100 new paintings](gallery.md) · [Generation prompts, references, focal points and file sizes](catalog.json)

## Where the new paintings appear

At `c4896d2b` the game had 1,013 Life illustrations. The public floor plans already had art. Sampling 50,000 job seeds and checking the eligible sites against the atlas revealed eight more buildings with rooms available only when casing a job. Outdoor locations and recovered objects accounted for the rest of the gaps.

| New paintings | What brings them up                                                                                                                                             |
| ------------: | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|            61 | 30 locations get day and night views. The Underground keeps its tunnel lighting. All 42 places with authored outdoor ground now have art for their own setting. |
|            34 | All 63 rooms at the 14 retrieval sites have artwork. Entering a confirmed area selects its painting. An ordinary visit cannot reveal a job-only floor plan.     |
|             5 | The first confirmed recovery that day at the current job site shows its object. Later recoveries and unknown targets can use the existing symbolic art.         |

For a quick check, try retrieval seed `65`. At Mrs. Suzuki’s Bodega, approaching the stockroom door keeps the previous view. Entering the stockroom shows the coolers. Recovering the recording cuts to the drive for that exchange. Another look around brings the room back.

## What decides the picture

Life and open jobs use [the same scene selector](../../../src/features/life/sceneMoment.ts). The game still owns time, geography, room plans and outcomes. No save migration or additional in-game model call is needed.

| Paintings                                                         | Selection rule                                                                                                                                                                                         |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 379 named areas                                                   | Match the saved venue and area, including its time variant where available. A confirmed place change takes priority over a saved apartment photo or an incidental speaker.                             |
| 200 reusable interiors                                            | Match the known room type, light and condition. For an unsupported combination, show a labeled wider view.                                                                                             |
| 117 venue views                                                   | Use the place and matching ground. Day starts at 06:00 and night at 18:00. Two sheltered places keep their lighting. Seral Grove’s older daylight file remains unused.                                 |
| 72 district views and 16 general outdoor views                    | Use the confirmed street, alley or other ground. A distinct interior ends the outdoor view. The Boneyard cemetery is a camp and the Slammer dock is a loading bay.                                     |
| 48 travel views                                                   | A completed trip on foot or by cab selects the arrival region, travel mode and hour until the next action.                                                                                             |
| 20 venue portraits, 72 cast portraits, 52 keepers and 48 walk-ons | Match the speaker and the available identity. A walk-on cannot fill in for a missing venue speaker. Keep the existing day rotation.                                                                    |
| 84 event illustrations and 5 recovery details                     | Use the event recorded during the exchange. Suppress pending checks. Job and story moves must match the day and the mission when known. Only a recorded story hint can show lead art for a story step. |

## Audit

All 203 atlas places resolve to a picture. At the venue level, 57 change with the clock, two keep sheltered lighting and 144 start with the atlas view. Room art, travel and other confirmed ground can change what the player sees.

The selection audit exercised each of the 1,113 Life entries with local fixtures. It matched 1,112 images and confirmed the sheltered exception above. Both responsive files exist for every entry. All 2,226 WebPs are distinct. The new files together use 25.4 MiB. A single image is at most 72,774 bytes at 512 pixels or 249,934 bytes at 1,024 pixels.

The story sample checked the saved room at 10:00 and 20:00. Counts below are room appearances across the sample, with each counted once. A matched room shares the picture’s type, light and condition. The wider views all carried a “View of” caption.

| Source                                   | Jobs checked | Matching rooms | Wider views |
| ---------------------------------------- | -----------: | -------------: | ----------: |
| All authored stories                     |            9 |             23 |           3 |
| 96 seeds per generated plot              |        1,152 |            960 |           0 |
| 20 seeds per eligible personal storyline |          720 |          1,640 |          40 |

This sample covers known room descriptions. It cannot predict every free-form narration. The remaining five combinations in the sample need distinct room lighting or condition art for a closer view.

The [catalog tests](../../../src/features/life/__tests__/lifeJobsCatalog.test.ts) cover the files, retrieval rooms, authored story rooms and time boundaries. [Scene tests](../../../src/features/life/__tests__/sceneMoment.test.ts) and [GM reply tests](../../../src/features/life/gm/__tests__/answer.test.ts) cover eligibility and conflicting evidence.

## Progress

- 00:17 UTC, December 30. Baseline inventory complete. Next generate and review the missing art, verify which events and locations can show it, and run catalog, integration, browser and build checks. No player data or live model calls needed for the audit.
- 00:30 UTC, December 30. Reviewed and encoded 18 rooms at the bodega, tower, counting house and gatehouse. Moved home photo selection into the scene resolver so it can respect a confirmed setting. Restricted lead art to actual hints in story jobs. Began matching recovery art to the active job and site. Next test these rules, encode remaining rooms and paint the targets and outdoor views.
- 00:37 UTC, December 30. 18 rooms and 5 recovery close-ups are in the manifest. The scene, answer and job checks passed (146 tests), as did type checking, scoped lint and formatting. Next cover the other 16 rooms and 61 outdoor views, then verify the complete set in the player.
- 00:44 UTC, December 30. [Draft PR #627](https://github.com/LeviJohnsonNC/nightcitytales/pull/627) open. All 34 job-only room views and 5 recovery details are in place. Named doors and entrances no longer establish an interior, and a walk-on cannot stand in for a venue speaker. Checked all 14 retrieval plans, reloads and ordinary non-job visits. 148 focused tests, scoped lint, type checking and formatting passed. Next cover outdoor locations.
- 00:59 UTC, December 30. Completed the first 12 pairs of outdoor views for 63 paintings total. The 149 focused tests include 05:59, 06:00, 17:59 and 18:00 changes. A local Chromium run showed each of the 63 selections with the expected alt text and crop in both the desktop and phone layout. Next finish 18 pairs and the Underground, then review the rest and check the full build.
- 01:13 UTC, December 30. Reviewed and encoded 94 paintings. Checked all 63 rooms across the 14 eligible retrieval sites against the generator. Narrowed the loading dock and cemetery matches to the correct places, and removed repeated venue text in the illustrated view. Next finish the last six night views, verify each selection in the player and run the full suite and build.
- 01:19 UTC, December 30. All 100 paintings are registered in two sizes. [Review the paintings and their triggers](gallery.md). All 192 targeted tests, type checking and lint passed, with 16 existing lint warnings. Checked all 100 in Chromium and WebKit at 1440×920 and 390×844, then rechecked the seven adjusted crops. Verified the 1,113 Life slots and wider views for 43 of 2,666 sampled story room appearances. Next finish the browser regression suite, production build and CI.
- 01:30 UTC, December 30. Reviewed the 1,013 earlier illustrations at thumbnail size. Confirmed the location wording fixes and reduced title size on narrow phones. All 100 new paintings passed at 320, 390, 768 and 1,440 pixels in Chromium and WebKit, plus 18 transition cases at phone and desktop widths. The local browser suite passed 77 cases and skipped 11 desktop-only duplicates. All 7,428 unit tests, type checking, touched-file formatting and lint passed with 16 existing warnings. After a disk-space error the production build passed with local hard links for pre-existing media. Verified all 5,046 public files byte for byte, including the 200 normally copied new files, and confirmed the 100 image references in the build. No hosted campaign or physical device was used. Track repeat browser checks and CI on the PR.
