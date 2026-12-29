# Character detail and movement

One reviewable change in five passes, based on the merged #608 models. Judge the same people under the same light and camera before and after. Keep all improvements on the shared, moving 3D characters. Preserve appearance choices, gear, combat, saved games and reduced motion.

1. Hands, wrists and forearms. Compare the Tech's hand at the belt and relaxed hand against reference four, plus grips, gloves and alloy hands.
2. Skin and faces. Compare the two supplied looks, varied complexions, light across a turn and close-up gameplay.
3. Hair. Check silhouettes, roots, tips, motion and headwear across styles.
4. Clothes. Check seams, folds, weight and surface response across the wardrobe and armor.
5. Acting. Check the eyes, expression, posture, gestures and quiet poses in motion. Compare against parallel work on neck movement and continuity if available.

## Record

- 2026-12-29 12:51 UTC. Verified #608 merged on main. Clean isolated checkout and frozen install passed. Keeping the owner's working files and separate character-motion-continuity branch untouched. No hosted saves or paid calls.
- 2026-12-29 13:03 UTC. Saved merged controls for the two Tech looks, hands, 16 held types, 14 hair choices, 10 outfits, cast and attitudes. Matched captures in `nct-model-craft-lab-01a2bfcb` under the system temporary folder. Moved the hand builder to `tools/art/models/fingers.ts`, added curved phalanges, articulated tips, rolling wrists, individual resting fingers and new forearm forms. Two common bakes and 17 Metal views each passed. Visual inspection shows stronger joints, but contact and hand surface need more work. No commit yet.
- 2026-12-29 13:17 UTC. Pass 1 on this branch. Three continuously bending joints per finger, matching knuckles, tapered pads, nails, thumb and wrist movement, vein and crease relief, alternate glove and alloy parts. Fitted grips follow actual prop sizes, reach and release without moving the weapon or shoulder. Rebuilt both shared meshes, adding 33,248 compressed bytes. Versioned those two URLs for the new digit values. Lint and types passed. 131 focused tests passed across six files after fixing the new pose check to follow the wrist through breathing. Compared 96 prop views and 29 final cases in each of Metal detail, Metal board and WebKit detail. No WebGL errors. Room, gameplay, all-code and CI gates remain.
- Next Open the draft after push. Review face and skin in all four lights. Keep the same reference pair and gear for later passes. No active blocker.
