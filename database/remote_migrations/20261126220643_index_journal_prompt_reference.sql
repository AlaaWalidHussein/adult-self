-- Production migration 20261126220643 (index_journal_prompt_reference)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create index user_journal_entries_prompt_id_idx on public.user_journal_entries(prompt_id) where prompt_id is not null;
