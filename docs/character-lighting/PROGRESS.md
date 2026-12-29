# Character lighting

Base `1ff038cc` on `codex/character-lighting`. Keep the player’s choices, skeletons, animations, cover rules and camera framing intact. A prior lighting study tried three people in the creator, apartment and club. Its temporary rendering code is outside the game.

## Work log

- 2026-12-29 19:43 UTC. Confirmed #611 merged, the new main baseline and the 44 registered portrait sources. Reviewed the model tiers, apartment guests, moving lights, dedicated Totentanz direction and color clipping in the courtyard. The unmodified blue club scene sampled white at both head and foot in the study.
- Next, record baseline frames and timings. Implement skin, hair, wardrobe and metal responses alongside contact shading in the shared renderer. Check the cast at close and play distances, motion, daylight and neon, equipment, fallbacks and renderer cost. Refresh dependent previews and run the normal project and browser checks. No blockers so far.
- 19:57 UTC. Saved 816 baseline renders for 38 roster entries, 91 residents and seven opponents across six views. The first checkpoint preserves fixture hue and the head to foot gradient under bright spots. Typecheck, scoped lint and 13 lighting tests passed. The local material prototype still needs the contact pass, cost tuning and final comparison. No campaign writes.
- 20:07 UTC. Draft #619 contains `0fb1662f`. The next checkpoint uses the walking rig’s heel and ball for one moving shadow per boot, including perspective on the combat board. The apartment retains independent pet shadows. Local typecheck, scoped lint and 37 focused tests passed. Checked the room and club with Koa and isolated the room shadow by toggling just that draw. Widened the soft edge and moved the center slightly forward. The material experiments are still local. Plain portraits run faster than baseline in the rotation check. The mixed program still costs more, with substantial timing variation under load.
