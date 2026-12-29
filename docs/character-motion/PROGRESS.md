# Portrait motion

[PR #610](https://github.com/LeviJohnsonNC/nightcitytales/pull/610) · `codex/character-motion-continuity` from `247f0092` · 29 December 2026

## What to watch

At `/test-create`, select a fixer. The intentional change from the room painting to the selected close-up happens once. Watch the eyes, jaw and hair through two breaths, then continue to the next question. The small portrait stays in the corner. Go back, pick another fixer and watch for matching blinks. With reduced motion enabled before opening the page, both images stay still. In Life, watch Harlan lift his chin and Merle lean forward. A Life performance settles on its last pose.

## Changes

- **Neck and shoulders** · `1221ea9d`. The painted head now pivots just behind the ears and travels with the shoulders. The jaw passes over the throat while the base of the neck stays with the collar. Sampled three strips of the painting between jaw and collar at 24 fps across 60 Life takes. The largest local length change fell from 51.6% to 10.6%. This measures deformation of the painting.
- **Loop** · `9b7b3c1d`. A 0.85-second dissolve showed two poses at once, especially around the eyes and jaw. Each performance now returns to the next breath with matching position and velocity. The card and corner are rendered together. The 60 Life clips keep their original timing and one-shot playback. The ten Role scenes and the clinic already had matching first and final luma frames, so they are unchanged.
- **Playback** · `539c62d6`. On the earlier built page the two players averaged 116 ms apart on Yuri and 121 ms on Rosalind. A late crop now joins at the other crop’s current position as it fades in. The corner keeps running at normal speed. On the selection screen the card corrects any remaining drift over half a frame by temporarily adjusting its speed by at most 8%. The time difference wraps at the end of the clip. This avoids seeking during a visible gesture. Switching people or moving on disconnects the pair.

## Verification

- Typecheck, lint (17 existing warnings), all 6,992 tests and the production build passed. Compared all 72 packaged WebMs byte for byte to the checked files. Decoded 6,407 Life frames and 2,412 creator frames. Neither creator crop had consecutive duplicate frames, including across the cut.
- All 23 applicable creator cases passed together in full Chromium using Metal. Nine combinations are skipped by design because the test targets another viewport. The 46 Life cases passed before the sync change, which only touches the creator. In the first run, six older reduced-motion walkthroughs timed out with tracing and software rendering enabled. The final creator run used one worker and disabled tracing. Assertions and timeouts were unchanged.
- The four focused playback cases also passed in WebKit. They cover the loop, a delayed download on either side, changing fixers and returning from the next page. In both browsers blocking either clip left its still visible and the other playing normally. Reduced motion made no video requests.
- Vite preview looked for `dist/server/server.js`. For the local check, we rendered `/test-create` through `.output/server/index.mjs` and served that HTML alongside the built public assets.
- The final player ran each fixer at full speed at 1366 × 768 and 390 × 844 in Chromium and WebKit. For all 48 restarts the two sides of the cut were accounted for by the browser’s presented-frame counter. The still never showed through. Chromium reported up to two dropped frames over a lap. WebKit reported none. After the initial fade, we sampled the time difference between the two players on each corner frame callback, accounting for wraparound. Over 24 paired runs the average difference was about 5 ms. The largest average for one run was 12 ms. The largest individual sample was 59 ms, so there can still be a brief difference.

These checks used local fixtures and emulated phone sizes. Physical phones and signed-in saves remain untested. See the PR for final GitHub checks. The owner reviews and merges.

## Exports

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

## Reproduce

- `bun run test tools/faces-of-night-city/motion.test.ts src/features/creator/__tests__/fixerSync.test.ts` checks the painted necks, loop continuity and the two clocks. At exactly one period, the pose, velocity, light and facial detail match the start. The last exported sample is one frame before that point.
- `bun run test:browser e2e/test-create.spec.ts e2e/faces-of-night-city.spec.ts` exercises the local creator and the Life fixtures. To isolate the two creator playback cases use `--grep "selected fixer loops|late portrait"`.
- `bun tools/creator/fixers.mjs yuri faces.local/check` renders one matching pair from the cast painting. Omit both arguments to regenerate all six pairs in `public/images/creator`. Use `bun tools/faces-of-night-city/bake.ts harlan-alt faces.local/check` for a Life clip. Both require FFmpeg with libvpx-vp9 and use the same 24 fps stage. Leave `DRAFT` unset for the final render.
