# Life and Job art II

[Generation and framing notes](catalog.json) · [First collection](../life-jobs/README.md)

The starting inventory at `487101d5` includes 1,113 Life paintings. The city has 203 venues. Of these, 57 already have day and night views, two have fixed lighting below ground or under cover, and 144 depend on a single atlas painting. The engine can describe 16 kinds of room with four lighting choices and four conditions. There were paintings for 200 of those 256 combinations.

The new set will cover the 56 missing room combinations and paint the other time of day for 144 places. The original atlas illustration stays available in the dossier. The city clock, confirmed setting, and room description decide what appears in play.

## Progress

- 02:05 UTC, December 30. Checked the merged starting point, inspected the 144 atlas paintings and encoded five rooms needed by the story sample. The first selector check reproduced missing hard white and neon light for damaged rooms. Next confirm those cases, finish the room catalog and review each venue at both hours.
- 02:10 UTC, December 30. Painted and reviewed the first 16 rooms. Added two missing light and condition combinations to the existing selector. All 2,666 rooms across 1,881 jobs matched at 10:00 and 20:00. The 58 focused tests passed. Next complete the remaining 40 room combinations and the venue views.
- 02:25 UTC, December 30. [Draft PR #629](https://github.com/LeviJohnsonNC/nightcitytales/pull/629) open. 48 room paintings are local. Chromium showed the first 37 at desktop and phone widths. Adjusted eight crops, then rechecked all eight in Chromium and WebKit. Restored the isolated checkout’s missing dependencies with the frozen lockfile. The 58 tests and type checking passed for the first 37. Next complete and check all room and clock combinations.
- 02:39 UTC, December 30. [56 new room paintings](rooms.md) complete the 256 room combinations. 62 focused tests passed, including partial descriptions. All 2,666 rooms in the 1,881-job sample matched at both hours. Chromium checked every new room on desktop and phone. Verified both WebP sizes, unique files and the 12,371,142-byte total. Next complete 144 venue pairs.
- 02:52 UTC, December 30. [36 venue pairs](gallery.md) now join the 56 new rooms. Verified the two clock boundaries, unknown times, conflicting outdoor settings and coordinate suffixes. All 63 focused tests and type checking passed. Inspected all 36 in the game at desktop and phone widths, adjusted nine crops, and checked those in WebKit. Next finish the other 108 pairs.
- 02:59 UTC, December 30. 104 of 200 paintings registered. A trip to Chopper’s just before dawn reproduced a 0.15% crop instead of 15%. Life and the travel shot now share one conversion to percentages. The sunrise trip passed on desktop and phone, as did the 79 focused tests, type checking and a two-hour review of 15 places with local campaign fixtures.
