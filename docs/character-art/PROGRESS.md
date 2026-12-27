# Night City Tales · character art

All player variations, the ten Role presets, companions, visitors, civilians and opponents in the apartment, wardrobe, both combat views and their thumbnails. Start from 4117a2c9 in /private/tmp/nct-character-art-01a2af4d. Keep the primary checkout untouched. Local captures and logs under /private/tmp/nct-character-evidence-01a2af4d. The owner requested staged implementation through PR review. Leave merging to them. No rules, model calls, saves or hosted campaign writes.

## Checkpoints

### 2026-12-27 14:30:30 UTC · 4117a2c9 · codex/character-models

Local branch only, no PR yet. Confirmed #591 on main. Pending conversation work is separate. Baseline inventory includes 89 moving bodies, 80 heads, 20 held objects, 72 fixed body sheets, 90 fixed heads and ten weapons. Frozen Bun install completed. The design study of Penny is concept art only. Plan shared anatomy and tailoring, faces and gear, lighting and movement, coverage at home and in combat, older pose sheets and Role portraits, then full visual and performance review.

Next — Capture control poses and gameplay before editing the renderer.

### 2026-12-27 14:34:36 UTC · 4117a2c9 · codex/character-models

Stage 1, controls. Built tools/scenes/character-study.mjs using the shipping Preview and test-home. Local Metal runs on M1 Pro at 390×844 and desktop succeeded. Control images include ten Roles, 28 additional presets, six custom looks, close-ups, poses and Penny at home. Startup after loading is separate from steady performance. Baseline home p90 9.1/8.4 ms and returning rifle shot 1,378/1,374 ms (desktop/phone width). Script lint passed. Interactive local fixtures only. Branch local, no PR yet.

Next — Replace the shared character forms, including garments, boots, faces and chrome, and compare the same poses.

### 2026-12-27 14:50:32 UTC · 73161414 · codex/character-models

Draft [#594](https://github.com/LeviJohnsonNC/nightcitytales/pull/594) pushed through 73161414. Local edits to tools/art/people/cut, bakeMesh, wardrobe, likeness tailoring and the moving figures replace 89 body meshes. First 99 focused tests passed before second cut. Reviewed forms2 and forms3 from local Metal. Adjusted shoulders, replaced the separate seat with continuous trouser panels, added armor and four player bases without permanent hardware. Partial rebake in progress. No known blocker.

Next — Inspect the plated cast, rebake all 93 bodies and run focused tests before committing. Heads, materials, motion, legacy sheets and portraits still to do.

### 2026-12-27 14:53:19 UTC · 73161414 · codex/character-models

Stage 2. Local models and the optional movement tail are ready for the first geometry commit on #594. 93 bodies (11,992,890 bytes, down from 15,659,695 for 89). Includes isolated player pop and hoodie versions, fitted shoes, hands, the plated cast and baked contact shade. Local bodyALL2, bodyTest2 (102/102 focused tests), types1, standalone cut tool typecheck, changed-file ESLint and bodyfinal Metal captures passed. Full suite, build, e2e and phone performance checks pending after later changes. No hosted data or gameplay changes.

Next — Rebuild all faces and hair, preserving authored headgear and the player's installed hardware.

