# Think Like a Game Master II · 2026-12-14 · in progress

LeviJohnsonNC/nightcitytales · /workspace/nightcitytales
codex/think-like-a-gm-ii from verified origin/main c422eddb (#488 merged).
#488 hosted playtest finished 8 Jobs, 12 workers safe. No lost saves, but
three original ideas got no useful reply. All 10 opposed attempts used a
base of five and lost. No balance change planned.

Implementation · Dispatch engine, office UI and NPC response, 20261214020000
scene interaction migration and dispatch-switch SQL regression. Working on
a staged call, reverse transfer and a service door chime. No hosted writes.

Checkpoint 15:31 UTC · Preparing branch checkpoint for parser, role presets,
receipt, NPC response, adaptive lookout and landscape changes. The three ideas
now have previews or a question. Only the mapped Staff chime is supported,
not arbitrary physics. Hold time capped, one new sighting can redirect.
PostgreSQL 16 disposable verify489 replay passed incl. deployment checks,
25 SQL regressions, both generated interior runs. Publish requires applying
supabase/migrations/20261214020000_gm_office_plays.sql first. No hosted
changes. Remaining local work includes intent regression deck, real control
checks with disposable PostgREST, typecheck, lint, build, suite, PR and docs.

15:41 UTC · 0351a777 pushed to origin/codex/think-like-a-gm-ii.
Further intent, guard movement and preview work local. The reroute test
now separates a crew still in sight in the market from an abandoned post.
12 opposition cases and 99 intent cases passed. On disposable PostgREST
and Chromium a Fixer reached the desk in two Moves. Original input B won
20 vs 13. A won 21 vs 13 and Ganger 2 responded. Chair → chime by reply.
Moved the test fixture to the controls, failed the chime 8 vs 9. Injected
503 after the first 200 on both call and chime. Identical retry body each,
one receipt each through refresh. Emulated 844×390 watch tap geometry passed.
Local JWT shim cannot call hosted GM functions, so staged the office at
climax. Music asset absent locally. No live model or hosted result claimed.
Next add successful chime and Last Call proof, retest after edits, typecheck
and full validation. Earlier typecheck flagged optional sighting, now fixed.

15:52 UTC · Final code checkpoint. Added UI and parser regressions, a live
eval deck extension, named replies, better route forecasts and a shorter
approach. Tested the chime at the threshold in the engine and a resisted
roll in the browser. Last Call Fixer lost one draw, released a staged
interception with another. In a fresh encounter stepped to (3,5), drew the
enforcer 20 vs 15, moved back to (3,3), saved one answer at (3,5). Local
typecheck, 164 targeted tests, lint (10 existing warnings) and replay passed.
135 intent tests passed after refining door replies. Provider evaluation
needs OPENAI_API_KEY, unavailable here. Full tests running alongside
Chromium, one unrelated warehouse case exceeded five seconds. Repeat the
full suite isolated. Finish browser checks, build, documentation and PR.
