# Solo · a single character in motion

**Art review only.** Compare the same player slot at the same spot in the cargo container. Both views use the apartment camera, zoom and lamps. The right-hand figure is one hand-fitted character study. His look is fixed for the comparison. The original Solo preset has a different outfit.

![Current Solo and new 3D Solo in the same cargo container](matched.webp)

| Face without glasses                                       | Apartment at night                                         | Apartment in daylight                                              |
| ---------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------ |
| [![Textured face with exposed eyes](face.webp)](face.webp) | [![Full room and matching portrait](room.webp)](room.webp) | [![Daylight view of the same actor](daylight.webp)](daylight.webp) |

![The Solo in the Totentanz firing insert](combat.webp)

## What to look for

- Rotate the face under daylight with the shades off. Check the eye sockets, jaw, stubble, haircut, shaved temple lines, studs and ear silhouette. The head is shaped from front and profile views. Separate locks, lid motion, gaze and brow movement add detail in close-up.
- Follow the folded red lapels, shoulder quilting, webbing, wrist band, cyberhand, thigh pockets and boot soles as he turns. One skeleton drives both levels of detail. The relaxed hand comes out of the pocket before the walk starts.
- Watch the two grips in the club. The camera uses the detailed mesh for the insert and returns to the compact one on the board. A copy of the arm transforms fits the palms to the rifle. The original grip, muzzle and shot result stay with the game.

## Open the study

Use the project’s frozen Bun installation. From the repository root, build an offline page and open the resulting file in a WebGL 2 browser.

```sh
bun tools/art/hero/proof.mjs /tmp/solo.html
```

Drag or use the arrows to turn and tilt. Pinch or scroll to zoom. Keys **1**, **2** and **3** frame the face, jacket and full body. **G** toggles glasses, **L** changes light, **P** cycles Idle, Walk, Guard and Aim, and **R** resets the view. The viewer respects reduced motion and offers pause and play.

## Reproduce the checks

```sh
bun tools/art/hero/verify.ts
bunx tsc -p tools/art/hero/tsconfig.json
node tools/art/hero/viewer-check.mjs /tmp/solo.html /tmp/solo-viewer
bun run dev --host 127.0.0.1 --port 5837 --strictPort
```

With the dev server running, use a second shell. The scene tools accept a loopback URL and use only the unsaved `/test-home` and `/test-fight` fixtures. Avoid the authenticated campaign harness.

```sh
node tools/scenes/hero-study.mjs http://127.0.0.1:5837 /tmp/solo-room control walk tight timing at=6.99,2.42 angle=0.36 --retina
node tools/scenes/hero-fight.mjs http://127.0.0.1:5837 /tmp/solo-club frames --retina
node tools/scenes/hero-fight.mjs http://127.0.0.1:5837 /tmp/solo-phone phone --retina
```

- Add `--metal` on a supported Mac with full Playwright Chromium. Use `--webkit` for a separate run with Playwright WebKit installed. The default is headless Chromium. The **timing** option samples 120 live display intervals for each actor before any recording clock is installed.
- For the apartment replace `walk` with `frames` to record 30 stills per second and the corresponding bone transforms in `poses.json`. The script checks relaxed arms, both arrivals, shadow submissions, GL errors and cleanup. The club test selects the seeded Solo, shoots at Saint, checks the six-point hit, waits for the controls and verifies removal of the adapter.

## Cost of this actor

| View             | Vertices | Body and equipment triangles |  Shadow triangles used | Body and equipment draws |
| ---------------- | -------: | ---------------------------: | ---------------------: | -----------------------: |
| Room             |   21,298 |                       35,942 |                  3,690 |                        3 |
| Board with rifle |   22,458 |                       37,400 |                  3,690 |                        4 |
| Firing insert    |  144,524 |                      259,658 | Board mesh for shadows |                        4 |

The six original WebP sheets total 2,049,126 bytes. Uncompressed RGBA8 with mipmaps takes an estimated 48 MiB. Geometry and textures together account for about 50 MiB in the room renderer or 64 MiB in the combat renderer, where the two meshes share textures. These estimates exclude driver overhead, decoded images, temporary geometry and the rest of the scene.

On one M1 Pro using Chromium Metal at 390 × 688 and 2× density, the stock and study runs averaged 8.34 and 8.32 ms between animation frames. Their 95th percentiles were 9.9 and 10.1 ms. The initial room mesh and upload took 219 ms after decoding. Preparing both combat meshes and the badge took about 600 ms. This measures one Mac and one actor. Startup and texture memory need attention before any crowd test.

## Review boundary

All assets and renderer code stay in `tools/art/hero`. The room adapter temporarily borrows the local player's draw and update methods. The combat adapter finds the fixture studio on first draw, restores the discovery hook immediately and replaces just the player for the inspection. Stock actors, rules, campaign data and production routes are unchanged. No live model generation or account is required.

The open question is whether this face, silhouette and motion meet the art target. This experiment covers one build, outfit, implant arrangement and rifle. It does not derive arbitrary characters from descriptions or prove other loadouts, crowds, a hosted campaign or physical phone performance. The wider draft #594 remains paused. After art approval, a deliberately different second character would test which parts of this approach transfer.

[Checkpoint and validation record](PROGRESS.md)
