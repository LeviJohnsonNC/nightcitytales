# Four characters · milestones 1–5

[PR #601](https://github.com/LeviJohnsonNC/nightcitytales/pull/601) · `codex/character-likeness-pilot` · visual baseline `2beabe3d` · integrated main `5649f76c` · verified implementation `58f3d7c5`

[Open the comparisons, reproduction steps and timing measurements](REVIEW.md). Only Null, Sterling, Diesel and one custom facial structure are in scope. Vex is the unchanged Solo control. The owner's visual review is pending. Keep wider casting on hold.

## Completed work

| Milestone     | Checkpoint                                        | Result                                                                                                                                                                                 |
| ------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 · Reference | `04efb453`                                        | Matched front, turn, profile, picker, apartment and first attack. Kept the existing source artwork.                                                                                    |
| 2 · Anatomy   | `05da2634`                                        | Fitted four heads, their UVs, normals and attachments at both resolutions. Removed a lip crease that reached into the cheeks in the first study.                                       |
| 3 · Movement  | `d9138c3a` to `18e21fae`                          | Replaced an overly bright eye prototype with a convex iris and occluding lids. Checked half and full blinks. Adjusted skin, makeup, hair, hardware and stubble.                        |
| 4 · Presence  | `caf7bccc` to `d6f07835`, `41748142`              | Individual rest poses, garments, material lighting and a fitted shooter camera. The last adjustment anchors Null and Sterling's wrists during turns.                                   |
| 5 · Review    | `beaaa99f` to `00d0a86a`, refreshed at `41748142` | Split the model packs, checked recovery and refreshed three picker portraits. Four matched boards are in this folder. The offline comparison and two videos were delivered separately. |

## Integration with the second creator

Main advanced again to `5649f76c` while the review was open. Merge `cb1ae4a2` retains the later Chair and its camera implementation, both acts, and the pre-existing handoff. It points the new camera to `developPhoto.ts` and names the `ReadBack.tsx` extension explicitly to keep it separate from `readback.ts` on a Mac. The creator's behavior and content are unchanged. The integrated checks passed with 6,810 tests, typecheck, code lint and all 16 applicable creator browser cases across the two projects.

## Rendering cost and recovery

- A direct comparison on the Mac software renderer showed that the additional material work also cost time when the current character had no fitting. The first solo desktop fight exceeded its time limit with the combined shader. The previous build completed narrowly inside it.
- An alternating experiment used the same Solo head, 214 × 214 surface, light and 16 measured angles in each program. Synchronous draw and readback took 987 ms on average with the mixed program and 843 ms with the new branches disabled. All pixel channels matched. This isolates the difference under SwiftShader. It is separate from the hardware refresh measurements.
- A context without a fitted character can now compile out those branches. A first fitted arrival switches it once to the mixed program. Both Chromium Metal and WebKit rendered the ordinary pair, the switch to Null, the return to Saint, and mixed context restoration with matching coverage. The failure and retry cases passed on both engines.
- On `58f3d7c5` the isolated desktop fight passed in about 1.8 minutes with the original 120-second limit. The phone fight and both appearance tests had passed in isolation. Software rendering remains slow on this Mac. Test timeouts are unchanged.

## Evidence and limits

- The last renderer change passed typecheck, lint (21 existing warnings), formatting, all 6,811 tests in 487 files, production build and the mixed-context recovery checks. Visual comparisons are from `41748142`. A fresh render at `58f3d7c5` checked 600 head and body angles against the review. Of 138,272,400 pixels, 1,606 had any change, with 171 exceeding one channel level and at most 17 changed pixels in any one frame. No visible change was found.
- GitHub passed both checks at `cb1ae4a2`. See the current [PR checks](https://github.com/LeviJohnsonNC/nightcitytales/pull/601/checks) for results on the latest commit. Browser checks cover the creator, mocked appearance save and reload, apartment camera, photo, combat and keyboard completion. Both dedicated phone and desktop viewport projects run against local data.
- Stock Vite preview looked for `dist/server/server.js`. The build emits a Cloudflare worker in `.output`. The local production checks used that worker with a temporary read-only HTTP adapter. Audio was out of scope. The host-only music URL was unavailable locally.
- The paired videos, rotator, expression studies and original-camera comparison are in the owner's separate review. No live campaign, paid endpoint or physical phone was used. The owner's visual decision and merge are pending. No further casting until approval.
