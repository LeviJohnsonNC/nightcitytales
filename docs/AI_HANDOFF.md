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
