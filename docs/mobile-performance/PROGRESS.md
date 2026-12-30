# Mobile performance

Night City Tales · [PR #632](https://github.com/LeviJohnsonNC/nightcitytales/pull/632) · `codex/mobile-performance-pass` from main `c4b4b8f5`. The owner reviews and merges. No engine, saved-game, database or deployment work.

## 30 December 2026

- `be10b9dc` batched lights on board surfaces and moved pet geometry preparation off the main thread. All six model variants matched main byte for byte in the geometry, indices, weights and bindings. Cancellation and fallback tests passed.
- `54e5b451` added Auto, Performance and Quality, separate canvas budgets, bounded playback catch-up and resets after suspension. Focused checks included 116 ms frames and fast-forward.
- `fe2eee21` reused a smaller lighting buffer on turns, restored detail progressively and limited idle paints. A photo comparison caught a size mismatch. After the fix captures kept the displayed dimensions and finished the exposure with full shadows. At 390 × 844, the close view went from 1656 × 1449 to 1171 × 1025 during rotation and back to full size at rest. Performance kept eight rounds.
- `028e70e2` streamed optional close-up models in pairs. The first blocked-model test exposed combat samples loading in a muted room. Fixed both scenes. Muted checks and the graphics dialog accessibility check passed. Excluded a WebKit run during severe host memory and disk pressure.
- `75e39884` kept current poses for active fighters and always repainted a resized room. Rejected a one-frame pose delay. It helped one fight but made aiming worse at a packed club. Over 18 comparison runs, the median shot p95 was 28 ms on Auto at Air and 47 ms in packed Totentanz. The crowded return grew the fighter texture to 2048 × 1024. Room counters showed about 60% fewer submitted lighting pixels during close turns. A registry data limit prevented a hosted migration check from starting.
- `d05f07ab` packed taller fighters together. The crowded Auto upload peaked at 1024 × 768. Frozen board lighting matched main at both venues. Slow callback, worker, missing model and graphics context recovery checks passed. The migration replay passed. Disabling portraits in a test reduced the first long frame at Air. Starting them earlier had a similar benefit while retaining the art.
- `83f02a80` started only the visible portraits during loading and shared the initial body read for up to a second. One request replaced two. WebKit and Chromium showed matching equipped portraits in both scenes. All seven implementation commits are pushed.

## Verification and next action

- [Device checklist, timings, caveats and trial data](REVIEW.md) for the production comparison of `c4b4b8f5` and `83f02a80`. In 18 fight trials the median shot p95 fell from 55 to 25 ms at Air and 68 to 34 ms in packed Totentanz on Auto. Getting to the board took 0.12–0.21 s longer. Every shot regained control with the expected action count.
- In 12 room trials the recurring preparation pause fell from 157 to 22 ms in the studio and 145 to 20 ms in corporate. No consistent turn timing gain. Four Auto runs had an isolated 159–181 ms pause outside the room callback. It also occurred without the worker. Flushing and disabling antialiasing did not solve it. Neither experiment shipped.
- At `83f02a80`, typecheck, build, 7,697 tests across 529 files, CI including migration replay and scene visual review passed. Lint had 14 existing Fast Refresh warnings, zero errors. All 5,459 public files matched source. Both WebKit and Chromium checked mute, unmute, interrupted requests, decoding and cue starts with speaker output suppressed.
- Local browser checks covered phone and desktop layouts, including equipment, portraits, returning from the map, camera, photos, daylight, TV, Get Ready, regular and reduced motion, weapon changes, enemy turns, keyboard and fast-forward. See the review for rendering conditions.
- Remaining gate for the owner is the affected iPhone, including a signed-in save, a real listening check and a repeat after ten minutes of play. Capture the remaining room pause on the device before further tuning. No merge or deployment.
