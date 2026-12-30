# Mobile performance

Night City Tales · `codex/mobile-performance-pass` from main `c4b4b8f5`. The owner reviews and merges. No engine, saved-game, database or deployment work.

## 30 December 2026

- The first local batch uses the existing prop shader on attached courtyard lights, prepares expensive pet geometry outside the animation loop, and reduces repeated pet shadows under pressure. Changes live in `src/features/play/courtyard` and `src/features/home/stage`.
- Targeted lint and typecheck passed. 24 focused tests passed including cancellation and fallback. Compared all six model variants to main on disk. Vertex data, rest geometry, indices, weights and bone bindings matched byte for byte. Browser verification is pending.
- Next address room lighting, adaptive rendering and controls, playback timing, fighter transfers and first-load assets.
- Earlier prototypes ran on a Mac with mobile browser settings. They do not verify this branch or predict iPhone frame rates. A physical phone and a signed-in campaign remain untested.
- `be10b9dc` is on [draft PR #632](https://github.com/LeviJohnsonNC/nightcitytales/pull/632). The next batch adds the shared graphics preference, earlier mobile fallback, independent canvas budgets, bounded foreground catch-up and visibility resets. 41 focused tests passed, including 116 ms shot intervals and fast-forward. Typecheck passed. Targeted lint had three existing Fast Refresh warnings. Browser layout and timing checks are still pending.
