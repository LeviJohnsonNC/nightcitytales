# Three performances for owner review

Night City Tales · `codex/character-performance-pilot` from `00b94904`. Keep the rest of the cast, saved characters, game rules and timing untouched. Approval of these comparisons precedes any wider work.

## 31 December 2026 · 05:58 UTC

- Isolated worktree /private/tmp/nct-perform-01a2caa3. Verified current main, Blender 5.2.1 LTS and the frozen Bun install. Prior 3D reference pairs are from #628 (Koa and Echo) and #612 (Ember). Koa is a creator recipe, not a saved player identifier. Echo and Ember are review examples.
- Plan to capture the same creator look, raise and recovery, and Totentanz takes before and after, with real human reference, a Blender source rig and reusable poses. Compare paused and moving shots at normal speed and half speed, protect nearby actions, check desktop and phone layouts, test, build, and open a PR. No deployment. Disk has about 3.6 GiB free. Keep uncompressed review frames temporary.
- Work so far is local. Next capture the main baseline. Scratch files and logs in /private/tmp/nct-perform-lab-01a2caa3.

## 06:04 UTC · Main baseline and references

- Captured 54 WebGL frames from the unmodified 00b94904 renderer at fixed times. Chromium verified the Apple M1 Pro Metal backend. Inspected front, profile and opposite views of the original Tech and rifle fixtures and six Totentanz shots. The left hand misses the wrist during Koa's gesture. The elbow and cheek lose their relationship to the stock during Echo's lift. Ember holds a similar brow and closed mouth through her challenge.
- Compared the poses with photographic references for relaxed weight, a wrist check, a low carry, a standing aim and asymmetrical doubt. Use them as observations only. Keep the original actors, costumes, skin, sets, lighting, shot clock and cameras.
- The pilot will run only through unsaved review fixtures. Continue to use the game's real solver and WebGL shaders. Authored action data stays outside the campaign. Work so far is local, pending first rig milestone.

## 06:10 UTC · Authored actions

- Added tools/art/performance for the Koa and Echo armatures, pole and wrist controls, a pose library, and Ember's editable shape keys built on the original fitted head. The two arms use fixed-length chains. The free arm is FK, the pocket and prop hands use targets. New 30 fps tracks are baked into src/features/likeness/performance/takes.json. The original NCM files are read-only.
- Blender 5.2.1 LTS in background mode, saved source, reopened the file and re-exported. Byte-identical 27,151-byte curves, all finite and strictly ordered. Corrected an overlap between two Ember reactions during this check.
- First checkpoint covers source and bake only. Next connect the review-only render paths, check skinning in motion, compare against the main baseline, then run the repository gates. Owner review still required.
