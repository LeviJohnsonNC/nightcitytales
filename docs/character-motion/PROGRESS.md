# Portrait motion

Branch `codex/character-motion-continuity` from `247f0092` after #608. This review covers the animated 2D portraits.

- 12:52 UTC. Inspected the creator’s six fixer performances in both crops and traced the Life player. The creator blends two different poses for 0.85 seconds. The double exposure is visible on the eyes, jaw and hair. Life uses separate one-shot performances. Next measure neck motion, replace the dissolve with motion rendered from the original paintings, then check the results in both layouts.

- 13:03 UTC. User confirmed the 2D portraits and the current close-up when selecting a fixer. Moved the head pivot behind the ears, attached it to the shoulders and let the two sides of the neck follow the head above a stable collar. Sampled three vertical strips between jaw and collar at 24 fps across 60 takes. Worst local length change fell from 51.6% to 10.6% on the painted mesh. Strict offline TypeScript passed. Re-rendering Life and developing the cyclic creator performances. Playback, final checks and PR pending.

- 13:15 UTC. All 60 revised Life WebMs passed a full decode of 6,407 frames. Their dimensions, timing and silent VP9 format match the originals. Inspected paired frames across the cast and updated the two export registers. All 112 focused tests passed, including the eight new motion checks. Strict offline TypeScript, scoped lint and formatting passed. The six fixer cycles run for 7.25 to 9.5 seconds. An encoder trial on Yuri showed that small movements survived better in the 176px crop with the realtime VP9 setting. Final creator exports, browser playback and app checks remain.

- 13:30 UTC. [Draft #610](https://github.com/LeviJohnsonNC/nightcitytales/pull/610) has the Life changes from `1221ea9d`. The second checkpoint adds the creator files, encoder adjustment and playback regression test. Decoded 2,412 creator frames. No adjacent repeats including the restart in any of the 12 files. Rechecked Rosalind in both browsers after improving her corner export. Full app typecheck, lint (17 existing warnings) and 6,987 tests passed. The selected-fixer desktop test passed. The full act-one desktop walkthrough reached the next act but timed out at 60 seconds during the traced parallel run. Rerun affected cases without the trace overhead. Remaining walkthroughs and production build pending.

- 13:43 UTC. Both GitHub jobs passed on `9b7b3c1d` after retrying a registry limit during database container startup. All 67 applicable browser cases passed across runs. Nine viewport combinations are skipped by design. The parallel traced run passed 61. Six reduced-motion walks timed out in act one or at the dice tray. Three passed with a single worker and tracing off. The others timed out taking the character photo with SwiftShader, then passed in the full Chromium 141 browser using Metal. Same tests and timeouts throughout. No changes to the dice, 3D figure or browser configuration.

- 13:51 UTC. `bun run build` passed. The 72 WebMs in `.output/public` matched the checked files byte for byte. Vite preview looked for `dist/server/server.js`. For local playback, rendered `/test-create` with the built worker and served its HTML with the built public assets. In full Chromium, Yuri at desktop width and Rosalind at phone width completed another 12 restarts between them with no flash or interruption on the next page. The ten Role movies and the clinic already have matching first and final luma frames. They are unchanged.

- The large and small players still use independent clocks. They averaged 116 ms apart for Yuri and 121 ms for Rosalind in those longer checks. A blink can land slightly earlier in the corner. This review keeps the player code unchanged. Check both crops on a physical phone before deciding on playback synchronization. [PR #610](https://github.com/LeviJohnsonNC/nightcitytales/pull/610) has the current checks. Owner reviews and merges.

## What to watch

At `/test-create`, select a fixer. The intentional change from the room painting to the selected close-up happens once. Watch the eyes, jaw and hair through two breaths, then continue to the next question. The small portrait stays in the corner. With reduced motion enabled before opening the page, both images stay still. In Life, watch Harlan lift his chin and Merle lean forward. A Life performance settles on its last pose.

| Fixer                   |   Loop | Frames per crop |      Card |    Corner |
| ----------------------- | -----: | --------------: | --------: | --------: |
| Dinh Bao Tran           |    9 s |             216 | 340,724 B |  90,987 B |
| Ilsa Bräun              | 7.75 s |             186 | 266,865 B |  63,407 B |
| Kit Mwangi              | 7.25 s |             174 | 375,558 B |  56,934 B |
| Rosalind Achebe         |  9.5 s |             228 | 318,016 B |  89,710 B |
| Marcus “Tally” Oyelaran |    8 s |             192 | 340,079 B |  65,911 B |
| Yuri Pastrana           | 8.75 s |             210 | 464,872 B | 103,047 B |

Across the cut, fewer than 0.05% of pixels changed by more than 12 luma levels in any creator file. On Yuri’s card the fraction fell from 4.005% to 0.039%. To repeat the comparison, extract the Y plane of the decoded video with FFmpeg’s `extractplanes=y`, compare the last frame to the first and count absolute differences above 12. This measures the size of the change. Check motion and timing in the player as well.

The longer creator loops total 2,576,110 bytes, up from 1,121,815. The largest pair is Yuri at 567,919 bytes. The [first 30 Life performances](../faces-of-night-city/ASSETS.md) and [next 30](../faces-of-night-city/wave-two/ASSETS.md) fell from 16,792,737 to 16,450,370 bytes.

## Checks and rebuild

- `bun run test tools/faces-of-night-city/motion.test.ts` checks the entire cast. The neck limits measure projected changes on the painting. Each cycle must land on the same pose with matching velocity, lighting and facial detail. The last sample is one frame before that exact match.
- `bun run test:browser e2e/test-create.spec.ts e2e/faces-of-night-city.spec.ts` exercises the local creator and the Life fixtures. For every fixer, separate full-speed checks in Chromium headless shell and WebKit at 1366 × 768 and 390 × 844 observed both crops display the last frame and then frame zero. The still did not reappear. Chromium reported up to two dropped frames over a full lap. WebKit reported none. These are desktop browsers with emulated phone sizes. No physical phones or signed-in saves were used.
- `bun tools/creator/fixers.mjs yuri faces.local/check` renders one matching pair from the cast painting. Omit both arguments to regenerate all six pairs in `public/images/creator`. Use `bun tools/faces-of-night-city/bake.ts harlan-alt faces.local/check` for a Life clip. Both require FFmpeg with libvpx-vp9 and use the same 24 fps stage. Leave `DRAFT` unset for the final render.
