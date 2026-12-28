# Four characters · milestones 1–5

[PR #601](https://github.com/LeviJohnsonNC/nightcitytales/pull/601) · `codex/character-likeness-pilot` · visual baseline `2beabe3d` · integrated main `86af701a` · verified implementation `41748142`

[Open the comparisons, reproduction steps and timing measurements](REVIEW.md). Only Null, Sterling, Diesel and one custom facial structure are in scope. Vex is the unchanged Solo control. The owner's visual review is pending. Keep wider casting on hold.

## Completed work

| Milestone     | Checkpoint                                        | Result                                                                                                                                                                                 |
| ------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 · Reference | `04efb453`                                        | Matched front, turn, profile, picker, apartment and first attack. Kept the existing source artwork.                                                                                    |
| 2 · Anatomy   | `05da2634`                                        | Fitted four heads, their UVs, normals and attachments at both resolutions. Removed a lip crease that reached into the cheeks in the first study.                                       |
| 3 · Movement  | `d9138c3a` to `18e21fae`                          | Replaced an overly bright eye prototype with a convex iris and occluding lids. Checked half and full blinks. Adjusted skin, makeup, hair, hardware and stubble.                        |
| 4 · Presence  | `caf7bccc` to `d6f07835`, `41748142`              | Individual rest poses, garments, material lighting and a fitted shooter camera. The last adjustment anchors Null and Sterling's wrists during turns.                                   |
| 5 · Review    | `beaaa99f` to `00d0a86a`, refreshed at `41748142` | Split the model packs, checked recovery and refreshed three picker portraits. Four matched boards are in this folder. The offline comparison and two videos were delivered separately. |

## Integration and validation

- Preserved main's creator and handoff at `d9e69468`. Renamed the creator's photo helper at `5f6dbb76` to avoid a collision with `Photo.tsx` on a case-insensitive volume. Both typecheck and the creator's browser checks now pass.
- Lint passed with 19 existing warnings. Typecheck, 6,773 tests in 485 files and the production build passed. GitHub passed lint, typecheck, tests and migration replay on `41748142`.
- All 32 applicable Playwright cases passed across the Metal runs. The two photo downloads needed a local browser because Playwright's remote download API does not expose a local path. Creator, appearance, apartment, combat and keyboard completion used the original tests and deadlines.
- Stock Vite preview looked for `dist/server/server.js`. The build emitted a Cloudflare worker in `.output`. The ten built-scene checks used that worker with a temporary local adapter. Audio was out of scope. The host-only music URL was unavailable locally.
- No live campaign, paid endpoint or physical phone was used. The offline studio, application fixtures and browser timings are described in [the review](REVIEW.md).
- During a separate local software-rendered pass, appearance and combat exceeded the default suite time limits during other work. With the worker alone, appearance at both widths and the phone fight passed. The 120-second desktop fight timed out reading flash data. The trace showed Saint at 16 HP, one action left and End turn available. Keep the deadlines and compare with the baseline.
- Main has advanced to creator part 2 in #602. Next, preserve both branches' work and verify the combined application before owner review.
