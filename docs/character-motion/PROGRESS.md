# Portrait motion

Branch `codex/character-motion-continuity` from `247f0092` after #608. This review covers the animated 2D portraits.

- 12:52 UTC. Inspected the creator’s six fixer performances in both crops and traced the Life player. The creator blends two different poses for 0.85 seconds. The double exposure is visible on the eyes, jaw and hair. Life uses separate one-shot performances. Next measure neck motion, replace the dissolve with motion rendered from the original paintings, then check the results in both layouts.

- 13:03 UTC. User confirmed the 2D portraits and the current close-up when selecting a fixer. Moved the head pivot behind the ears, attached it to the shoulders and let the two sides of the neck follow the head above a stable collar. Sampled three vertical strips between jaw and collar at 24 fps across 60 takes. Worst local length change fell from 51.6% to 10.6% on the painted mesh. Strict offline TypeScript passed. Re-rendering Life and developing the cyclic creator performances. Playback, final checks and PR pending.

- 13:15 UTC. All 60 revised Life WebMs passed a full decode of 6,407 frames. Their dimensions, timing and silent VP9 format match the originals. Inspected paired frames across the cast and updated the two export registers. All 112 focused tests passed, including the eight new motion checks. Strict offline TypeScript, scoped lint and formatting passed. The six fixer cycles run for 7.25 to 9.5 seconds. An encoder trial on Yuri showed that small movements survived better in the 176px crop with the realtime VP9 setting. Final creator exports, browser playback and app checks remain.
