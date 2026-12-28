# Night City Tales · character models

The owner approved [the Solo in #595](https://github.com/LeviJohnsonNC/nightcitytales/pull/595) and authorized the full cast, including enemies. Work from main e1928373 in /private/tmp/nct-character-art-01a2af4d. The owner’s checkout stays untouched. Earlier prototype #594 remains superseded. Keep campaign data, mechanics, descriptions, equipment and the existing owner-led PR process intact. Local evidence and logs live under /private/tmp/nct-character-evidence-01a2af4d/cast. No hosted saves or paid game requests.

## 2026-12-28 00:57:04 UTC · codex/night-city-character-models at e1928373

Approved target 6fc50f8d and its offline viewer are preserved in #595. Full-cast work starts independently on current main, including the recently merged Life faces. Mapped the shared Studio used by the editor, apartment, visitors, skirmish and cinematic inserts, role portraits, plus the older peopleAtlas path. Initial source plates for new heads are in progress. No production changes yet.

Next — Bake shared textured geometry and fit multiple faces to the existing skeleton. Keep the Solo standard through clothing, chrome and injuries, then check each view, including hostile actors and the fixed-pose fallback.

## 2026-12-28 01:05:28 UTC · codex/night-city-character-models at e1928373

Prepared the original Solo surfaces and eight new bare heads for production. Split clothing, shadows, palms and visible chrome by side. The offline packer in tools/art/models round-tripped both meshes (162,793 bytes board and 706,538 detail). Scoped Prettier/ESLint, three decoding/coverage tests and project typecheck passed, exit 0. The first checkpoint adds assets and tools only. No live Studio wiring yet. #595 finished 2/2 jobs.

Next — Wire the new materials and packed meshes to Studio. Verify Vex under the game's own lights before adding cut and wardrobe variants.
