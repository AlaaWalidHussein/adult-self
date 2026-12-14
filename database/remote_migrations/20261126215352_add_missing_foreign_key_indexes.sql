-- Production migration 20261126215352 (add_missing_foreign_key_indexes)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create index if not exists idx_assessments_lesson_id on public.assessments (lesson_id);
create index if not exists idx_assessments_module_id on public.assessments (module_id);
create index if not exists idx_content_change_logs_changed_by on public.content_change_logs (changed_by);
create index if not exists idx_lesson_content_versions_created_by on public.lesson_content_versions (created_by);
create index if not exists idx_lesson_evidence_evidence_id on public.lesson_evidence (evidence_id);
create index if not exists idx_lesson_resources_resource_id on public.lesson_resources (resource_id);
create index if not exists idx_module_outputs_module_id on public.module_outputs (module_id);
create index if not exists idx_user_assessment_attempts_assessment_id on public.user_assessment_attempts (assessment_id);
create index if not exists idx_user_lesson_progress_lesson_id on public.user_lesson_progress (lesson_id);
create index if not exists idx_user_outputs_module_output_id on public.user_outputs (module_output_id);
create index if not exists idx_user_section_reviews_lesson_id on public.user_section_reviews (lesson_id);
create index if not exists idx_user_section_reviews_section_id on public.user_section_reviews (section_id);
create index if not exists idx_user_task_events_user_id on public.user_task_events (user_id);
create index if not exists idx_user_task_instances_lesson_id on public.user_task_instances (lesson_id);
create index if not exists idx_user_task_instances_module_id on public.user_task_instances (module_id);
create index if not exists idx_user_task_instances_parent_task_id on public.user_task_instances (parent_task_id);
create index if not exists idx_user_task_instances_task_template_id on public.user_task_instances (task_template_id);
