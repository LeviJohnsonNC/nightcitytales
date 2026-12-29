# Character model fit

Working from `25cefd80` on `codex/character-shoulder-neck-fit` in an isolated checkout. The owner supplied two screenshots and two art targets. Keep the turnable figure, appearance choices, gear and motion intact.

- 29 Dec 2026, 03:17 UTC. Located the Asia Pop vest, common arm and neck geometry, two mesh tiers and shared preview. Frozen install passed. No code changed yet.
- 03:30 UTC. Captured the two creator looks, six angles, two tighter views and eight frame/build variants at the base revision in local Chromium. First shoulder bake passed the packed mesh round trip. The top joins on both sides. Bent-arm compression and forearm texture stretching remain visible.
- 03:37 UTC. Six sleeveless cuts share a shaped armhole and rolled binding. Model both natural and cybernetic shoulders in a relaxed pose and weight them into the existing arm rig. Short sleeves hide the shoulder after a trial showed breakthrough. Upper arms now sample clean skin, with the original forearm and hand detail lower down. Common bake and round trip, typecheck, scoped lint and 49 model tests passed. Rendered 26 local Chromium views of this pass, including fists raised, short sleeves, a cyberarm and both references.
- Next Build the neck and collar, finish the Asia Pop vest and inspect the hair against both references. Full gates and cross-surface checks still pending. No blocker.
