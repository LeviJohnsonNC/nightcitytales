# Character models · verification

The owner accepted Solo in #595, then approved the full cast. [PR #597](https://github.com/LeviJohnsonNC/nightcitytales/pull/597) is the review branch. It includes the Solo and can be merged independently of the prototypes. The owner decides when to merge.

## Delivered

- The [review guide](REVIEW.md) has the matched daylight comparison, phone views and local routes. It also links to the player, equipment and movement guides.
- Fitted faces, body proportions, a shared skeleton, garments, all 14 haircuts, worn armor and its condition, carried and held items, implants, hands, expressions and Role movement. The player's appearance follows them from the editor to the apartment and into a fight.
- Coverage includes the ten Roles, the other named fighters, the people who accompany or visit the player, ordinary opponents, the recurring cast and the drones and turret. Compact meshes are available for distant views. The combat inserts and preview use detailed parts. Life can draw a local face when it has no portrait.
- The integration with `main` at `f908d0fb` keeps the newer Life art and the retirement of the old fixed-pose board. No rules, inventory, saved-character schema, portrait billing or campaign transactions changed.

## Review evidence

| Check          | Result                                                                                                                                                                                                         |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cast gallery   | 142 entries. Ten roles, three player examples, 27 other named human fighters, seven street crew looks, 91 city entries and four machine states. Several people share base heads. Magpie appears in two states. |
| Framing        | 556 gallery configurations and 1,464 phone views. Separate checks cover outfits, gear, motion, back prints, eyes and hands.                                                                                    |
| In a fight     | Saint → Bulwark → Saint returned the same picture without a new graphics context or model request while targeting. Checked small landscape controls and the change in a captured drone.                        |
| Recovery       | Simulated missing texture, missing mesh, recovery and context loss. A failed actor does not determine the rest of the cast’s detail.                                                                           |
| Review package | The owner's local comparison viewer, gallery and two silent films are outside the repository. The cast reel uses a dedicated camera. Gameplay frames come from unsaved browser fixtures.                       |

## Last changes and tests

- At `ccf1917e`, the 78 browser cases produced 76 passes, one desktop-only keyboard case skipped on phone and one phone wardrobe timeout. The home camera and Faces of Night City cases passed there.
- At `89b19ce1`, the room rests during inspection, the role canvas matches the displayed size and both views recover after a lost context. All 640 role animation samples stayed inside the frame at 320, 390, 640 and 740 px. Lint had zero errors and 17 warnings. Typecheck, 6,706 tests across 479 files and the production build passed. Both wardrobe cases passed within the original timeout. The separate combat, cyberware, equipment and appearance run passed 23 cases and skipped the desktop-only keyboard case on phone.
- At `9856e456`, the inspector gives the deploy button its own space and the portrait lens uses the available width. Tested the same six files in isolation at 320, 390, 430, 711, 780 and 1,280 px for the portrait and full figure. The 320 px check also cycled all eight devices. Chromium on Metal and WebKit both passed recovery checks. Lint, typecheck and all seven preview surface tests passed on the branch. The eight affected browser cases passed on desktop and at phone width, including saving, reloading and resetting a look. Across these revisions the 77 applicable browser cases all have passing results. See [GitHub checks](https://github.com/LeviJohnsonNC/nightcitytales/pull/597/checks) for CI at the current tip.
- Regenerating the face measurements, 48 mesh binaries, ten room textures and ten role icons reproduced the tracked files. The local films and gallery were checked offline in Chrome and WebKit. The review guide has the scene commands and selected asset sizes.

## Limits and handoff

The editable traits and equipment drive the model. Arbitrary written descriptions and saved portraits can differ from what those controls can express. Some clothes and helmets cover markings or hair. Routine views use lighter meshes. The figures in the action shots have close-up detail.

The captures and browser tests used local fixtures. A physical phone, thermal performance and the same live, signed-in character across a save and resume remain unverified. No hosted campaigns were written during the review. The next useful check is to compare one character and their gear in the apartment and in a resumed fight on a phone. Earlier development checkpoints are available through `89b19ce1` in the history of this file.
