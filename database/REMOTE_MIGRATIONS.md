# Remote Supabase migration ledger

The following migrations were confirmed in the live Supabase project `bjaktmqlfbfksrqtleoi` on 2026-11-27. The SQL files in `database/migrations/` are the original bootstrap set; this ledger records later live migrations whose exact SQL is stored in the remote Supabase migration history.

**Update 2026-12-14:** the exact SQL of every live migration below is now mirrored in [`remote_migrations/`](remote_migrations/), exported read-only from `supabase_migrations.schema_migrations`. These files are documentation of what is already applied: never re-run them on production. `20261214005305 profile_account_reschedule_008` is the same SQL as `migrations/008_profile_account_reschedule.sql`.

## How to apply new changes safely
1. Write the new migration under `migrations/` with the next number.
2. Apply it to the dev project `adult-self-dev` first and test with two users (own data works, other user's data is blocked).
3. Apply to production only after the owner approves.

- 20261126211432 — `012_lesson_completion_system`
- 20261126214525 — `revoke_public_execute_rls_event_trigger`
- 20261126214539 — `harden_set_updated_at_search_path`
- 20261126214551 — `optimize_user_rls_auth_uid_evaluation`
- 20261126215103 — `invalidate_stale_lesson_reviews_on_content_version`
- 20261126215126 — `grant_user_task_and_output_mutations_under_rls`
- 20261126215352 — `add_missing_foreign_key_indexes`
- 20261126215412 — `validate_assessment_answer_payloads`
- 20261126215521 — `harden_task_lifecycle_events`
- 20261126215533 — `allow_completion_date_adjustment_events`
- 20261126215545 — `record_task_reopen_events`
- 20261126215645 — `log_task_metadata_edits`
- 20261126220008 — `add_focus_sessions_and_lifecycle_rpcs`
- 20261126220015 — `prevent_parallel_active_focus_timers`
- 20261126220031 — `index_focus_session_event_user_history`
- 20261126220441 — `add_habits_and_flexible_reminders`
- 20261126220447 — `add_habit_reminder_updated_at_and_smoke_test`
- 20261126220626 — `add_private_journal_and_reflection_system`
- 20261126220634 — `seed_bilingual_journal_prompts_and_smoke_test`
- 20261126220643 — `index_journal_prompt_reference`
- 20261126220800 — `add_personal_growth_analytics`
- 20261126220809 — `fix_growth_mood_distribution_aggregation`
- 20261126221002 — `add_personal_dashboard_snapshot`
- 20261126221022 — `preserve_task_original_date_and_refine_dashboard`

Do not reapply these migrations manually. Use Supabase's migration history as the source of truth for the live database. A future Git-based workflow should first reconcile and export the complete remote migration SQL before enabling automated deploys.
- 20261214005305 — `profile_account_reschedule_008` (same as `migrations/008_profile_account_reschedule.sql`)
- `011_daily_challenges.sql` and `012_seed_daily_challenges.sql`: applied to DEV (2026-12-14; dev holds a 48-row published subset of 012) and to PRODUCTION on 2026-12-14 with the owner's approval. On production the ledger shows `011_daily_challenges`, `012_seed_daily_challenges` (domains only; the 300 rows were loaded in 10 batches of the same generated SQL and verified by an md5 over all rows against this file) and `012b_publish_daily_challenges` (owner approved all 300 challenges, so all are published).
