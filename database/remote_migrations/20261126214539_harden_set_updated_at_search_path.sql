-- Production migration 20261126214539 (harden_set_updated_at_search_path)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

ALTER FUNCTION public.set_updated_at() SET search_path = pg_catalog;
