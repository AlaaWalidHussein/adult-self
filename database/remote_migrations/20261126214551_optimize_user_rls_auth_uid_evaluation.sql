-- Production migration 20261126214551 (optimize_user_rls_auth_uid_evaluation)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

ALTER POLICY "users read own task events" ON public.user_task_events
  USING (user_id = (select auth.uid()));

ALTER POLICY "users read own lesson progress" ON public.user_lesson_progress
  USING (user_id = (select auth.uid()));

ALTER POLICY "users read own assessment attempts" ON public.user_assessment_attempts
  USING (user_id = (select auth.uid()));

ALTER POLICY "users create own ungraded assessment attempts" ON public.user_assessment_attempts
  WITH CHECK (
    user_id = (select auth.uid())
    AND score IS NULL AND max_score IS NULL AND passed IS NULL AND graded_at IS NULL
  );

ALTER POLICY "users update own ungraded assessment attempts" ON public.user_assessment_attempts
  USING (user_id = (select auth.uid()) AND graded_at IS NULL)
  WITH CHECK (
    user_id = (select auth.uid())
    AND score IS NULL AND max_score IS NULL AND passed IS NULL AND graded_at IS NULL
  );

ALTER POLICY "users read own task instances" ON public.user_task_instances
  USING (user_id = (select auth.uid()));

ALTER POLICY "users create own personal tasks" ON public.user_task_instances
  WITH CHECK (
    user_id = (select auth.uid())
    AND is_personal_task = true
    AND task_template_id IS NULL AND lesson_id IS NULL AND module_id IS NULL
  );

ALTER POLICY "users update own personal tasks" ON public.user_task_instances
  USING (
    user_id = (select auth.uid())
    AND is_personal_task = true
    AND task_template_id IS NULL AND lesson_id IS NULL AND module_id IS NULL
  )
  WITH CHECK (
    user_id = (select auth.uid())
    AND is_personal_task = true
    AND task_template_id IS NULL AND lesson_id IS NULL AND module_id IS NULL
  );

ALTER POLICY "users read own outputs" ON public.user_outputs
  USING (user_id = (select auth.uid()));

ALTER POLICY "users create own unreviewed outputs" ON public.user_outputs
  WITH CHECK (
    user_id = (select auth.uid())
    AND status <> 'reviewed'::public.output_status
    AND reviewed_at IS NULL
  );

ALTER POLICY "users update own unreviewed outputs" ON public.user_outputs
  USING (
    user_id = (select auth.uid())
    AND status <> 'reviewed'::public.output_status
    AND reviewed_at IS NULL
  )
  WITH CHECK (
    user_id = (select auth.uid())
    AND status <> 'reviewed'::public.output_status
    AND reviewed_at IS NULL
  );

ALTER POLICY "users read own section reviews" ON public.user_section_reviews
  USING (user_id = (select auth.uid()));
