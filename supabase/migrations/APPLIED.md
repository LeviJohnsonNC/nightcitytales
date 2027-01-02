# Applied migrations

Which migrations have actually been run against the database.

## Why this file exists

A migration in `supabase/migrations/` is a file somebody wrote. It is not a
change to the database until somebody applies it, and nothing in the repository
recorded the difference — the convention was a commit message ("Applied
campaign_places SQL") that no test could read.

That gap shipped a real bug. `20260906090000_character_home_place.sql` was
committed and never applied, so `character_finance` had no `home_place_key`
column. Saving a character silently dropped their address, reading it back
failed, the failure was swallowed, and every new character woke up at the atlas
default no matter which district they chose. Every test passed the whole time,
because every test ran against code rather than against the database.

`schema.test.ts` now holds this list against the directory. A migration added
without a line here fails the suite, which turns "somebody has to remember" into
"somebody has to decide".

## How to use it

1. Apply the migration to the database.
2. Add its filename below, in the same order the directory sorts.
3. Commit both together.

If a migration is deliberately NOT applied — superseded, abandoned — say so on
its line rather than deleting it. A migration nobody can account for is the
thing this file exists to prevent.

When code lands before somebody can reach the database — the migration is
written, the feature is merged, and applying it is a separate person's next
job — the file goes under **Pending** instead, with a line saying so. The test
counts a line anywhere in this file, so Pending keeps the suite honest without
letting an unapplied migration sit in a list headed "Applied". Move the line up
once it has actually been run.

## Applied

- `20260809190156_5da5d1e4-a37d-48b9-8f17-4621971a5334.sql`
- `20260809190217_9a45b199-9115-4f47-bdb0-b37cd581d273.sql`
- `20260810032700_73337e12-e95e-4945-bef4-0451fcd8a137.sql`
- `20260822203710_b57c9ec3-3373-4b40-928f-6c0ac550b53e.sql`
- `20260822220909_9709911d-acc6-4b64-a1b7-054514da13ef.sql`
- `20260822220945_ed861b17-db13-47a2-bed6-8b46aa3cbdb2.sql`
- `20260823002741_bffe1689-f643-42e1-a688-950563db811f.sql`
- `20260823024230_66c90de6-2d7d-41ad-81be-f378b00ec9ad.sql`
- `20260823033846_e9916cc6-8353-4cf9-b1ee-b6729b8b21d4.sql`
- `20260823033905_8d4e33ec-4252-42ec-abda-1ee8ef2dd49d.sql`
- `20260823033944_f575d4ed-3a63-4ad4-aba9-9505c61750f0.sql`
- `20260823171910_cd5c973f-0761-44f6-95ff-eed9a5e4750b.sql`
- `20260823235600_spend_ip_on_skill.sql`
- `20260824193000_luck_pool.sql`
- `20260824202631_4d8136a5-60ef-4fdf-87dd-e24e66c1fb11.sql`
- `20260824204500_downtime_bills.sql`
- `20260824204758_2c19bfe7-c840-481e-b5ab-ee9697091d8b.sql`
- `20260824231500_role_state.sql`
- `20260824233053_0927a097-1761-4456-ac27-05b347eb68b1.sql`
- `20260825012526_dc4e6e63-57c4-4b67-beae-598acdf6084e.sql`
- `20260825024021_9283b40d-a2c9-4db5-9562-97f69348184b.sql`
- `20260825044532_600d2822-4e53-4f36-8843-2e8f0fa020b4.sql`
- `20260825233000_faction_standing_unique.sql`
- `20260826010427_40ec1a29-5ac0-402d-9756-b16e475911ab.sql`
- `20260826190000_inventory_kinds_and_slots.sql`
- `20260826193435_03a6349b-9c8f-42ab-b7ba-603cf18d5b66.sql`
- `20260827040000_encounter_arena.sql`
- `20260827132532_684596f1-03dd-4dde-9e50-3cfb127e2939.sql`
- `20260830020000_atomic_combat_and_closeout.sql`
- `20260830160000_ripperdoc_installation.sql`
- `20260830211754_f9c7fa06-d9eb-4dd9-9ae0-2872d85d7fc5.sql`
- `20260831020000_cover_state.sql`
- `20260831023602_7e006fbc-1bcf-49fb-9054-14dfc0ab0ec6.sql`
- `20260831055629_18dfd940-d86f-4635-86c6-daff69942bf4.sql`
- `20260831075212_b117837c-7ccd-47c7-bfcf-4a9e1b6ac9fb.sql`
- `20260831171708_69a39a30-ff97-4df7-84bb-0da185e15d27.sql`
- `20260901000000_encounter_version.sql`
- `20260901030700_87f6caeb-5252-482d-ab26-57847e61ced4.sql`
- `20260901120000_encounter_combatant_scope.sql`
- `20260904030000_campaign_places.sql`
- `20260904132122_67120570-47f1-40e1-a1a3-d9abd3f9f644.sql`
- `20260905140000_encounter_status_constraint.sql`
- `20260906090000_character_home_place.sql` — never run directly. Its DDL was
  applied by the duplicate below, written when the column was added through the
  Lovable console. Both are `ADD COLUMN IF NOT EXISTS`, so running this one now
  is a no-op; it is kept because it is the file the code comments point at.
- `20260906193715_1f0962dd-5121-4e11-9d65-49386fc69e0f.sql` — the copy that was
  actually applied. Identical DDL to the entry above.
- `20260912140000_campaign_truths.sql`
- `20260912141314_b9ce2474-7053-4d7e-be92-8e6af113fa0d.sql` — the copy that was
  actually applied. Identical DDL to the entry above.
- `20261002010000_skill_raise_leaves_a_trace.sql`
- `20261002020000_award_improvement_points.sql`
- `20261002030000_spend_ip_on_role_rank.sql`
- `20261002040000_moving_house.sql`

- `20261002050000_save_mortally_wounded_combatants.sql` — applied October 2, 2026,
  confirmed by Levi; deployed via Drizzle migration 0002.
- `20261002060000_encounter_layout_snapshot.sql` — applied October 2, 2026,
  confirmed by Levi; deployed via Drizzle migration 0003.

- `20261002070000_scene_combat_receipts.sql` — applied October 2, 2026,
  confirmed by Levi; deployed via Drizzle migration 0004.

- `20261002080000_persistent_combat_scenes.sql` — applied October 2, 2026,
  confirmed by Levi; deployed via Drizzle migration 0005.

- `20261002090000_scene_attack_intent.sql` — applied October 2, 2026,
  confirmed by Levi; deployed via Drizzle migration 0006.

- `20261002100000_repair_encounter_status_constraint.sql` — applied October 2, 2026,
  confirmed by Levi; deployed via Drizzle migration 0007.

- `20261003010000_composed_battlefield_snapshots.sql` — applied October 3, 2026,
  confirmed by Levi. Equivalent composed-snapshot DDL is recorded in Drizzle 0008/0009.
  No additional migration is needed for recipe v2 or the review page.

- `20261003160000_adventure_scene_context.sql` — production copy is
  `drizzle/migrations/0010_adventure_scene_context.sql` (`6d4ab0fd`). The
  published ordinary Warehouse Manifest Job returned HTTP 200 from both
  guarded staging and entry RPCs.

- `20261205010000_warehouse_manifest_pickup.sql` — applied to production on
  December 11 as `drizzle/migrations/0026_warehouse_manifest_pickup.sql`
  (`49382d73`). The hosted retest preserved the pickup, spent Action and exactly
  one Journal receipt and `manifest_taken` row after refresh.

- `20261211030000_combat_resolution.sql` — applied to production on December 11
  as `drizzle/migrations/0022_combat_resolution.sql` (`0c562360`). Published
  survival, fatal Job closure and morale withdrawal all persisted after refresh.

- `20261211040000_backup_arrival.sql` — applied to production on December 11
  as `drizzle/migrations/0023_backup_arrival.sql` (`16412b23`). The published
  check kept Backup pending after refresh and saved the due arrival once.

- `20261211050000_backup_call.sql` — applied to production on December 11
  as `drizzle/migrations/0024_backup_call.sql` (`f1f0d0d1`). The published
  answered and unanswered calls kept their original dice and one receipt after
  refresh.

- `20261211060000_combat_move.sql` — applied to production on December 11
  as `drizzle/migrations/0025_combat_move.sql` (`400f9aec`). Published board and
  typed Moves preserved the destination, spent Move and one receipt after
  refresh. With the Action spent, a board Move handed over once.

- `20261211070000_scene_interaction.sql` — applied to production on December 11
  at 20:48 CST as `drizzle/migrations/0027_scene_interaction.sql` (`5c15fb12`).
  The published office saved one receipt per file pickup or door operation.
  The file and door state persisted after refresh.

- `20261212010000_crew_signals.sql` — applied to production on December 12 at
  05:22 UTC as `drizzle/migrations/0028_crew_signals.sql` (`eef43584`). The
  [published Last Call checks](../../docs/last-call.md#published-results)
  verified crew directions and redirection after refresh.

- `20261212020000_evacuation_decoy.sql` — deployed December 12 at 19:42 UTC as
  `drizzle/migrations/0029_evacuation_decoy.sql`. See `ab1f8b5d` for the live
  function verification. [Hosted Last Call](../../docs/last-call-opposition.md#published-results)
  passed the successful and failed diversions and their refresh checks.

- `20261212030000_dispatch_switch.sql` — applied to production on December 12 at
  21:45 UTC as Drizzle 0030. See `6ecac13d` for the function verification and
  [the published Dispatch results](../../docs/dispatch-switch.md#published-results).

- `20261213010000_split_movement.sql` — applied December 13 as Drizzle 0032
  (`1431d667`). Published split movement and stale-tab rejection passed.

- `20261213020000_held_actions.sql` — applied December 13 as Drizzle 0033
  (`7713453e`). The published retest saved five reservations, three reactions
  and two expiries. See [the results](../../docs/enemy-is-watching.md#published-results).

- `20261214020000_gm_office_plays.sql` — applied December 14 as Drizzle 0035
  (d8006e4f). The hosted retest saved all three office tactics and recovered
  both previous checkpoints. See [the results](../../docs/think-like-a-gm-ii.md#published-results).

- `20261231010000_net_action.sql` — applied as [Drizzle 0042](../../drizzle/migrations/0042_net_action.sql)
  in `b8fdbc1b`. Verified the hosted `save_net_action(jsonb)` body against this
  migration and confirmed authenticated execution and anonymous denial on 2027-01-01.

- `20270101030000_life_net_action.sql` — applied through Lovable on 2027-01-01
  as [Drizzle 0045](../../drizzle/migrations/0045_life_net_action.sql) in `525fefa1`.
  Verified identical SQL and live function body. Authenticated players can
  execute as invoker. Anonymous and PUBLIC execute are revoked. Anonymous REST
  returned 401. [Signed-in checks](../../docs/netrun.md#release-and-verification).

## Pending

- `20261220010000_evening_recovery.sql` — pending. Apply after Life
  evenings and before the matching server and client. Serializes interrupted
  saves and retries under the campaign owner lock. No longer called: see below.

Written and merged, but NOT yet run against the database. The code that reads
these tables must tolerate their absence until the line moves up to Applied.

- `20261219010000_life_evenings.sql` — pending. Adds private Life evening
  state and service-only atomic turn receipts. Apply and verify before
  building with `VITE_LIFE_EVENINGS=1`. Local replay only. The evening mode has
  since been deleted, so nothing calls this, `20261220010000` or `20261221010000`.
  Whether or not they were applied, no published build needs them (ROADMAP debt 29).

- `20261214030000_living_game_master.sql` — pending after Drizzle 0035.
  Apply before publishing. Verify the function body with the
  [deployment check](../replay/verify-combat-deployment.sql).

- `20261214010000_close_contact.sql` — apply after Drizzle 0033 and before
  publishing Close Contact. Adds `record_combat_contact`. Run the
  [deployment check](../replay/verify-combat-deployment.sql) before the
  [combined hosted test](../../docs/close-contact.md#combined-hosted-playtest).

- `20261212040000_creative_openings.sql` — apply after Dispatch 0030 and before
  publishing Make Your Own Opening. Extends `record_scene_interaction` in place.

- `20260919050000_opening_premise_not_a_commitment.sql` — data only. Clears
  `due_day` on the opening's `opening_just_living` situation and marks it
  `data.premise`, so campaigns started before the fix stop being told one thing
  is due today on a night when nothing is. New campaigns are written correctly
  by `seedJustLiving` without it; until this runs, an existing campaign that
  took that door keeps showing the old count.
- `20260913040000_drop_won_campaign_status.sql` — narrows the
  `campaigns_status_check` vocabulary to `active | lost | abandoned`. Nothing in
  the application has ever written `won`, so until this runs the only difference
  is that the database would still accept a value the app cannot produce. No
  code depends on it having run.

- `20261011120000_portraits_bucket.sql` — pending. Creates the private
  `portraits` bucket the 20260822203710 policies are written against. The
  deployed project already has it (made by hand), so applying it there changes
  nothing; a fresh database needs it before a portrait can be saved.

- `20261117010000_settle_investigation.sql` — pending. Apply before releasing
  investigation endings. Commits the final beat and its existing job settlement
  together. An older server leaves the evidence decision available to retry.

- `20261118010000_neighborhood_actions.sql` — pending. Apply before releasing
  the Old Japantown scenes and Stackside Clinic. The RPC commits a choice,
  its time and payment, the campaign flag and its ledger receipt together.

- `20261118020000_life_check_record.sql` — pending deployment. Apply before
  serving the Life roll redesign. Records the roll and its Luck spend in one
  transaction and rejects duplicate settlement for the same prompt.

- `20261118030000_chat_inventory.sql` — pending deployment. Apply before
  releasing typed pickups and removals. Scene items are scoped to the campaign
  and location. A transfer commits the kit change and its receipt together.

- `20261119010000_opera_action.sql` — pending deployment. Apply before the Opera
  opening pilot is released. Commits the authored move, elapsed time, and
  history together, and recognizes a retry of a committed move.

- `20261130010000_roster_activity_and_restart.sql` — pending deployment. Apply
  to enable recent roster activity, past adventures, and atomic first-night
  restarts. The roster uses a basic read until the database exposes the RPC.

- `20261207010000_combat_skill_check_receipt.sql` — pending deployment. Apply
  before publishing the warehouse shutter. Allows the versioned fight save to
  commit the skill check receipt with the Action and shutter state.

- `20261209010000_office_rendezvous.sql` — pending deployment. Apply before
  publishing Office extraction legwork. It commits the casing roll, Luck and
  elapsed time together and freezes the chosen meeting in the adventure scene.

- `20261209120000_combat_check_record.sql` — pending deployment. Apply before
  publishing the combat Skill Check update. It commits the roll, Action and
  Luck together and keeps one narration receipt per check.

- `20261210010000_timed_hook.sql` — applied to the live project on December 11
  as `drizzle/migrations/0019_timed_hook.sql` (`c1eaf81`). It resolves responses
  and expiry against the saved campaign day and commits the phase, offer
  status, and receipt together. Published expiry and acceptance checks passed.

- `20261211010000_combat_reload.sql` — applied to production on December 11
  as `drizzle/migrations/0020_combat_reload.sql` (`78d156da`). The published
  Reload control saved the magazine, reserve ammunition, Action and one Journal
  receipt together. All four persisted after refresh.

- `20261211020000_combat_attack.sql` — applied to production on December 11
  as `drizzle/migrations/0021_combat_attack.sql` (`cc3f7149`). The published
  pistol and Brawling checks passed and persisted after refresh.

- `20261221010000_evening_fight.sql` — pending deployment. Apply once, after
  `20261220010000_evening_recovery.sql` and before publishing either half of
  campaign milestone 1. Adds `commit_evening_fight`, which commits an evening
  turn, its scene and initiative together. Nothing existing is altered.

- `20261229010000_life_income.sql` — pending deployment. Apply after
  `20261118020000_life_check_record.sql`. Verify both RPCs before enabling paid
  Life work. This reads the existing ledger and adds no table.

- `20261230010000_shop_deal.sql` — pending deployment. Apply before releasing
  the shopping pilot. Verify authenticated access to `apply_shop_deal(payload)`
  and denial for anonymous callers. The fresh local replay and CI use
  `supabase/replay/shop-deal.test.sql` on disposable data only.

- `20261231020000_job_action.sql` — pending deployment. Apply before releasing
  the Jobs changes. The function includes trips, combat returns and paid standoffs.
  Verify authenticated access to `save_job_action(payload)`
  and anonymous denial. Use `supabase/replay/job-action.test.sql` only on a
  disposable database.

- `20261231030000_job_offer.sql` — pending deployment. Apply after
  `20261231020000_job_action.sql` and before publishing Jobs. Verify
  authenticated access to `save_job_offer(payload)` and anonymous denial.
  Run `supabase/replay/job-offer.test.sql` on a disposable database only.

- `20270102010000_campaign_feedback.sql` — pending deployment. Apply before
  publishing Journal Feedback. Use `supabase/replay/campaign-feedback.test.sql`
  to verify access and data handling on a disposable database.

- `20270103010000_shop_sale.sql` — pending deployment. Apply before publishing
  the sale counter. Verify ownership, receipt retries, and rollback with
  `supabase/replay/shop-sale.test.sql` on a disposable database.
