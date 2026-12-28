# Night City character cast · milestone 6

Approved starting point [#601](https://github.com/LeviJohnsonNC/nightcitytales/pull/601) at `487d3933`. Use the [four-character review](../character-pilot/REVIEW.md) as the visual standard. Preserve the original Solo, the pilot looks, the game's identity and equipment choices and the behavior of existing campaigns. No portrait generation at runtime.

## Work log

- 2026-12-28 19:49 UTC. Started `codex/character-cast-fittings` in the isolated checkout. Fetched main is `5649f76c`. The owner approved the pilot. GitHub still reports the pilot open, so check the landing point again before publishing. Local evidence under `/private/tmp/nct-cast6-01a2af4d`.
- Traced the 44 source plates and 142 review entries. The player, combatants, opponents, visitors, and people outside the directory resolve appearances through the same design function. The pilot currently selects anatomy, pose, clothing and camera together. Extending that test alone would give people using the same source the same face and stance.

- 2026-12-28 20:04 UTC. Captured the 142 entries at 0°, 30° and 90° plus a neon full-body idle each. Baked 39 additional paired heads, carrying corneas, moving eyelids, facial hair, piercings and implants. The original Solo and four pilot shapes remain. The wearer now drives stance independently. Personal features alter the measured head and its normals. A first capture started before the last file was ready. The complete run exposed a grey crown, cheek ridge and short hair catching on a raised collar. Fixed them and inspected the affected cases. Typecheck, changed-file lint, 193 targeted tests (including all 43 pairs and every frame/age/face/eyes/nose/brow combination) and Chromium fallback and recovery passed. Full checks still to come.

- 2026-12-28 20:13 UTC. Draft [#603](https://github.com/LeviJohnsonNC/nightcitytales/pull/603) includes the pilot branch and `e9d446ba`. Saved the pilot production output for matched timings. Inspected 28 hair and hat combinations from three angles. Recut the long layers and the bob, changed the light response on pale locks, pulled the updos together from the nape, tapered the crop and fade and separated aligned braid hardware. Rechecked a fold in the bob. Split three shared hair downloads by style. Targeted lint and the 193 tests passed. Review cost in scenes next.

- 2026-12-28 20:16 UTC. Removed the shared head, piercing and whiskers that no longer mount. Common board is 1,503,232 bytes, below 1,504,416 at the approved starting point. This excludes individual fitted head files and is not a total scene cost. Corrected the test that still opened the retired model and check lid and lash travel for all 44 in both tiers. Typecheck, lint of touched files, 193 tests and recovery on Chromium/Metal passed. Capture `atRest0` is the current movement control.

- 2026-12-28 20:22 UTC. Adjusted the six remaining Role stances. The Tech hooks the apron, the Media holds her strap clear of the lens, and the Fixer holds her lapel. Added individual balance and armor clearance for visitors, patrol and heavy fighters, using their existing role and clock. Kept the Solo, the pilot and personal gestures. Inspected side views, wrists, and six moments each for a 16-person sample. All 259 focused tests passed including fixed feet, guard and injury separation and reduced motion. Typecheck and touched-file lint passed.

- 2026-12-28 20:33 UTC. Extended the cuts to their matching garments, keeping signature trim and armor gates. Fitted real clasps, vest edges, vented seals, visor reflections, seams and closures. Inspected front and rear on 50 outfits, 8 visor samples and 7 armored close-ups. Targeted lint, typecheck and 259 tests passed. Local controls in /private/tmp/nct-cast6-01a2af4d include `pilot-build`, `evidence/day0`, `body0`, `jackets0` and `jackets1`. Common board now 1,555,663 bytes. Through `ff0085a5` already pushed. This clothing pass is the next checkpoint.

## Remaining

- Compare cold assets, GPU uploads and frame timing to 487d3933. Check customization, equipment and the picker, repeat the final cast, home, visitor, combat and motion checks.
- Publish before/after evidence with verification and finalize #603. Local fixtures only. Owner merges.
