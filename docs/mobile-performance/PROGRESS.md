# Mobile performance

Night City Tales · `codex/mobile-performance-pass` from main `c4b4b8f5`. The owner reviews and merges. No engine, saved-game, database or deployment work.

## 30 December 2026

- The first local batch uses the existing prop shader on attached courtyard lights, prepares expensive pet geometry outside the animation loop, and reduces repeated pet shadows under pressure. Changes live in `src/features/play/courtyard` and `src/features/home/stage`.
- Targeted lint and typecheck passed. 24 focused tests passed including cancellation and fallback. Compared all six model variants to main on disk. Vertex data, rest geometry, indices, weights and bone bindings matched byte for byte. Browser verification is pending.
- Next address room lighting, adaptive rendering and controls, playback timing, fighter transfers and first-load assets.
- Earlier prototypes ran on a Mac with mobile browser settings. They do not verify this branch or predict iPhone frame rates. A physical phone and a signed-in campaign remain untested.
- `be10b9dc` is on [draft PR #632](https://github.com/LeviJohnsonNC/nightcitytales/pull/632). The next batch adds the shared graphics preference, earlier mobile fallback, independent canvas budgets, bounded foreground catch-up and visibility resets. 41 focused tests passed, including 116 ms shot intervals and fast-forward. Typecheck passed. Targeted lint had three existing Fast Refresh warnings. Browser layout and timing checks are still pending.
- `54e5b451` committed locally. The next batch reuses a smaller room buffer during turns, progressively restores the resting view, and limits idle paints. Browser verification pending.
- Mobile room checks passed for camera, photo, decorating, worker, shared graphics setting, lighting restoration, saved Get Ready timing, powered TV controls and furniture changes. The original photo check caught a resolution mismatch under automatic fallback. Captures now keep the displayed dimensions, request full shadows and complete the exposure. The original check and the new buffer-reuse test passed after that correction. Targeted lint and typecheck passed. The first WebKit pass at 390 × 844 on Mac showed 1,656 × 1,449 room lighting at close rest, 1,171 × 1,025 while turning, and full resolution again with 28 rounds. The final canvas stayed 780 × 1,688. Performance selected 585 × 1,266 and eight rounds.
