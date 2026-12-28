# Faces of Night City · Wave 2

27 December 2026 · codex/faces-of-night-city-wave-2 · base e19283738b76d8bda2977c617af5a8a2a7801551 · /private/tmp/nct-faces-wave2-01a2b591. [Wave 1](../PROGRESS.md) merged in [#590](https://github.com/LeviJohnsonNC/nightcitytales/pull/590).

## Portrait and motion plan · 15:31 UTC

- Give the four remaining fixers and six ripperdocs their own physical signatures in all three existing sittings. Keep the camera rules, identity checks, speaker attribution, setting and day rotation. Use the original painted surfaces and the existing offline renderer.
- Started from current main with both Faces and Broadcast. Verified the isolated branch, reviewed the 30 originals and the camera. Frozen install passed on retry with temp directory access. No production edits or blocker. Only local setup and this plan so far.
- Next capture the current Life views, build and check the performances, exercise the cuts with local fixtures, publish visual evidence and verify the final PR. No hosted campaign or paid endpoints.

## Before motion · 15:33 UTC

- Local Playwright on port 5814 captured all three original paintings for each of the ten speakers on desktop and emulated touch, using e1928373 application code and new test data. Both visits passed. Saw two framing problems worth fixing. The large caption covers Tally’s fingers on desktop and Boro’s glass competes with the long name on phone.
- Split the four fixer and six ripperdoc exchanges out of the local test harness. Scoped formatting and lint passed. The captures and scripts stay local in faces.local. No runtime change yet. After splitting the fixture, the four existing standing cast and cut tests passed with one worker on 5814. First checkpoint ready for a draft, with performance work ahead.

## Tally and Dinh · 15:44 UTC

- Draft [#596](https://github.com/LeviJohnsonNC/nightcitytales/pull/596) opened on cccad1ae. Local work in tools/faces-of-night-city adds the two performances, their fingers and wrists, brow and reflection controls, and an optional clearance for hidden surfaces. The original 30 takes and the client are untouched.
- Compared enlarged drafts against the paintings. Rebuilt the table behind Tally’s alternating fingers, softened the fill under glossy edges, adjusted Dinh's glasses, jaw and wrist, and followed the fleck to the ashtray. Checked first, peak, blink and rest frames. First trial encodes stay local.
- Next inspect the last contour adjustments, encode the six at 24 fps, then stage Rosalind and Yuri. Playback and release checks are still ahead.

## Four fixers in Life · 15:58 UTC

- Local since cccad1ae. Added the four rigs, all twelve silent 24 fps VP9 clips, exact portrait selection and camera tests. Rosalind pauses with her index on the braid. Yuri’s chain travels with the hooked finger. Consolidated shared helpers and checked enlarged frames after revisions.
- Focused tests passed 33/33. Browser replay passed 4/4 for all six fixers at 1366×768 and 390×844. Scoped lint and strict compiler checks on the offline renderer passed. The Life crops then showed a caption over Yuri’s hand and half of Tally’s face at 1024×1366. A shorter phone probe tried to seek a correctly unloaded offscreen clip. Revising the framing and scrolling into view before inspecting it.
- Next review the revised shots, commit the fixers and build the clinics. Full gates and PR evidence remain. No hosted traffic.

## Short phone probe · 15:59 UTC

- Both attempts to inspect a playing clip at 320×568 with the reply focused reached an offscreen portrait. The failure screenshot shows the entire face hidden by the fixed mast. The browser considers the full rectangle in view, so scrollIntoViewIfNeeded did nothing. The camera was right to withhold playback.
- The local inspection now scrolls to page top before seeking, leaving the draft focused. Increased specificity of the tablet rule after measuring a 1004 px painting height where the intended cap had lost the cascade. No change to production playback.

## Fixer checkpoint · 16:00 UTC

- The revised five-gesture check passed on the 320×568 phone with draft focused and the 1024×1366 tablet. Inspected those shots and 1440×640 and 1366×768. The sleeve, cigarette, chain and fingers clear the lettering. At the tallest shape, assess the space under seated poses once the rest of the cast is in.
- Publishing the four actors, offline tools, 12 verified clips, Life framing and coverage as a checkpoint on #596. Next up are Sørenson, Kalinić and Zhou. Release checks still ahead.

## Ana and Boro · 28 Dec · 00:08 UTC

- Rechecked worktree, recorded log and live PR after a gap. #596 remains draft, unmerged at ff47ddce on e1928373. Added the two offline performances locally. Ana’s focus travels from the raised finger back to the patient as the binocular loupes settle. Boro’s scope and wrist lock on the tool, his glass rises and his shoulders shake in the other paintings.
- Repaired the painted cloth under the finger, scalp rim and wire loop on enlarged frame sequences. Ana’s three encodes are local. Next check Boro’s final wall fill, encode and stage Meiling Zhou. No technical blocker.

## Three clinic rigs · 28 Dec · 00:13 UTC

- Meiling follows the instrument with her eyes. In the leaning portrait the wrist stays planted and the tip moves above the hand. Compared eyes, fingers, hair boundaries, tool alignment and the gap below the earring at full size and enlarged.
- Strict offline TypeScript, ESLint and formatting passed. Checked all nine local takes with ffprobe, single-track VP9 at 24 fps, 2,442,049 bytes. The eight affected Ana reference frames were byte-identical after consolidating the cloth repair. The first comparison used a shell-reserved variable and was replaced with a checked file loop.
- This checkpoint preserves the offline work. Stage Reg, Ness and Priya next. Register all six doctors and their files together, then test the camera and cuts.

## Ten performances staged · 28 Dec · 00:24 UTC

- #596 includes first clinic tools in 6a8dabb1. All ten actors now have three selected takes locally. Reg’s hands meet and the cup steams, Ness’s lenses reflect the room and the index straightens, Priya checks the street and turns back. Moved her head around the actual hand contact after an initial turn compressed the cheek. Inspected the corrected contact, thumb and curls.
- Strict offline compilation, lint and formatting passed. Reg’s steam needed a slower offline export, which completed. All 18 doctor files passed the single-stream, size, fps, pixel format and duration checks. The player continues to request only the selected asset.
- Next validate portrait rotation and camera exclusions, framing in the real Life layout and the short phone. Then publish the second clinic checkpoint, review motion, measure against the original views and run release gates.

## Ripperdocs in Life · 28 Dec · 00:38 UTC

- Last push 6a8dabb1 passed CI. Publishing all 18 clinic takes, contact selection, the remaining three rigs and the new framing check on draft [#596](https://github.com/LeviJohnsonNC/nightcitytales/pull/596). Base remains e1928373.
- Inspected both lighting states at phone, desktop and tablet sizes. Changed the caption side and placement of the room on wide screens. Kept Boro’s hyphenated nickname intact without changing the actual name. Found and corrected a 32 px landscape jump, then checked Reg’s cup and Meiling’s stylus at the edge of the image. The last 50 primary views have no layout change or horizontal overflow.
- Scoped lint, strict offline TypeScript and 39/39 focused tests passed. Eight browser checks passed on 5814. These cover all 30 new choices, calls, absences, deaths, physical release of interrupted videos and one visible gesture for each actor while typing at four challenging sizes. Review films and measurements against main come next, then release and joint Broadcast checks. No open blocker.

## Playback and timing · 28 Dec · 00:52 UTC

- Draft #596 includes all ten actors at b3cb569b, against e1928373. CI succeeded on that push. Local edits since then cover review and capture tools under e2e and documentation. The shared README and roadmap edits are confined to Life. Checked both diffs after detecting and correcting a truncated local roadmap edit before staging.
- 20/20 matched timing visits passed using Yuri, the largest new clip. Both versions recorded 16.7 ms median browser frame intervals. All 240 candidate cuts released their outgoing takes. A separate uninterrupted Life run completed each of the 30 performances on desktop and emulated phone with the reply still focused. Each device reported all 3,241 presentation timestamps. Playback quality counters also reported seven dropped frames on desktop and one on phone.
- The local player passed on desktop and touch, including all 30 original paintings, stepping, speed, selection and playback into the next take. Both real-time Life recordings passed, including Gio to Yuri to the room, nine other contacts and the still fallback. The films, contact board, broader layout review and combined Broadcast walkthrough are next. All testing remains local.

## Final takes and reduced motion · 28 Dec · 01:04 UTC

- On b3cb569b plus local polish, the caption now changes immediately under reduced motion. A 320 × 481 focused view of Boro had briefly moved by 8.14 px. Checked all 361 illustrated choices at seven viewport and keyboard settings, 2,527 views. No height change or video request in this pass. Separate day, night and blocked video checks passed.
- Compared Dinh’s falling ash and the curl above the tray at full size. Slowed the smoke, broke up the rhythm and replaced only take three. Rechecked all 30 single-track VP9 exports, now 8,135,244 bytes and 3,241 frames. Refreshed the offline review file. Scoped lint, 39 focused tests and project typecheck passed after these changes.
- Publishing the capture tools, caption fix and final clip on draft [#596](https://github.com/LeviJohnsonNC/nightcitytales/pull/596). Fetched main at e1928373. Next verify the final playback and release checks, including the Broadcast walkthrough. No blocker.

## Implementation release checks · 28 Dec · 01:18 UTC

- Tested and pushed `f37b3e138b8fd1cfdee532c92a14380291935e5a`. Draft #596 was open and mergeable against e1928373, 60 paths matched the remote comparison and both GitHub jobs passed. Remaining edits are review materials in docs and the two short Life links in README and ROADMAP.
- Project typecheck, lint (zero errors, 17 warnings in other files), 8,515 tests in 567 files and build passed. All 30 new WebMs were byte-identical in production output. 46 Faces tests passed across desktop and emulated touch. The companion Broadcast tests are running next in the same invocation on 5814.
- Refreshed the film and fixer frames, tested the offline player again and watched the Gio to Yuri cut. Dinh’s revised third take finished with all 108 timestamps on each device. Substituting that result for its earlier run yields 8 / 3,241 desktop and 1 / 3,241 phone drops by Chromium’s playback counter.
- The [guide](README.md), [register](ASSETS.md), [measurements](PERFORMANCE.md) and frames are being assembled locally. Finish the combined walk, related regressions, timed daylight pairs and film review, then publish the evidence. No blocker. No hosted session or physical device.

## Release evidence and handoff · 28 Dec · 01:33 UTC

- The tested implementation on [#596](https://github.com/LeviJohnsonNC/nightcitytales/pull/596) is `f37b3e138b8fd1cfdee532c92a14380291935e5a`. Fetched main again at `e19283738b76d8bda2977c617af5a8a2a7801551`. No integration was required. The only changes in this final checkpoint are documentation, review frames and films. [Review the ten performances](README.md) and [the timing, reproduction steps and checks](PERFORMANCE.md). The [asset register](ASSETS.md) links every take to its painting.
- All 140 release browser checks passed with one worker and no retries. These include 46 Faces, 36 Broadcast, 54 related regressions and four combined walkthroughs. In the walkthroughs the trip home was the only campaign change after initialization. The cutting matched on TV and in the paper. Closing the map returned focus. The reply survived throughout.
- Inspected the 30 daytime and nighttime pairs on both layouts. Checked matching chapter cuts, alternate framing, hands, the original directory and model references, and the static ending. Confirmed the production output and validated the review links. The local review player and three-up comparison stay outside the game. The optional movie index plays in Chrome. A Chromium build without H.264 needs the separate WebM review copies.
- Publishing the review checkpoint to the same branch. Verify the final GitHub jobs, base and mergeability on the review head before marking ready. No implementation blocker. The PR records the final check status. Scripted local fixtures and touch emulation leave physical devices, signed-in play and listening for owner review. Leave the PR unmerged.
