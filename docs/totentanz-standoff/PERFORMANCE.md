# Two Fingers of Chrome · Second performance

The owner's review of #605 called out the turn and walk in both departures and the distance between Ember and Krail and their portrait references. Stay at the Totentanz rail, on the real, unsaved game route. Preserve the three outcomes, fresh choices, skip, reduced motion, the fight handoff and the cast's identities.

## 29 December 2026

- 13:38 UTC. Verified merged #605 and the shared refit in #608. Started from 247f0092 using the isolated worktree. The original turn slides the left ankle at constant height for 54 cm on Krail and 60 cm on Pin in half a second. Confirmed with the actual skeleton at 240 samples per second. The earlier framing tests never checked planted feet.

- 13:55 UTC. Captured the baseline and authored two turns, planted strides, contact shadows, synchronized taps and phone framing locally. Early nine tests and typecheck passed. The expanded suite passes 15 of 17 cases. Ember’s hand travels too quickly mid-stride in two routes.

- 13:57 UTC. Verified both belt-to-hand transitions after correcting a 5–6 cm pop. Sampled floor contact, hand travel, hip acceleration and framing tests pass on both exits including the solo branch. All 19 scene tests, targeted ESLint and typecheck passed. Reviewed rendered samples on Metal. Motion is ready to checkpoint.

- 14:11 UTC. Pushed motion b717be9c and opened draft #612. Local close-up work includes isolated fitted head packs, portrait material, focus, camera and fitted optics. The scene loads two packs in place of six. Bake round-trip, 65 tests across scene + models, targeted lint and typecheck pass. Metal Chromium renders inspected. Initial full-scene MSAA trial improved strands but slowed the 1680 × 945 walk from 65 to 36 fps. Do not ship that version.

- 14:18 UTC. Close-up checkpoint. The isolated camera uses custom portrait and distance meshes for each lead. Only close shots use multisampling when both renderbuffer formats support it and the frame budget permits. Scoped model loader and bake extensions leave other scenes on their original assets. All 68 model and scene tests, targeted lint and typecheck passed. A paired local Metal sample of the walk on the new packs measured 79 vs 66 fps over 2.6 s. It is a lab sample, not a phone or production guarantee.

- 14:31 UTC. Added fitted braids with finer edges and trailing tips, individual brow and beard strands, temple wiring, a covered earpiece and depth-aware contact shading. Corrected a rim artifact. Reviewed actual Metal close-ups and the fixed-camera turn. All 68 targeted tests, targeted lint and typecheck passed. An early combined render against the parallel #611 (633b96c2) caught a renamed lighting input. Fixed and checked both shader variants locally.

## Next

Push this checkpoint. Recheck compatibility on the recorded tree, profile the final pass, exercise the route and failover, and prepare comparison reels and frames. Draft #612 is not ready for owner review yet.
