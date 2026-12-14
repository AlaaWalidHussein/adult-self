-- Adult Self Platform — least-privilege client grants
-- Migration: 005_client_privileges
-- Apply after migrations 001–004.
--
-- Design:
--   * assessment_item_keys: no client privileges; trusted server only.
--   * user_assessment_attempts: authenticated users can read their own
--     attempts, submit answers, and edit answers only while ungraded.
--     Grading fields and feedback remain server-managed.
--   * user_lesson_progress: client read-only; trusted backend writes progress.
--   * user_task_instances: client can read/create/update own tasks. The
--     original_scheduled_date and ownership/identity/audit columns are not
--     client-updatable. No client DELETE.
--   * user_task_events: client read-only; trigger writes the audit history.
--   * user_outputs: client can manage own unreviewed outputs. Review metadata
--     and reviewed status are server-managed. No client can forge a review.
--
-- RLS policies remain the row-level boundary. These GRANTs only provide the
-- minimum SQL privileges needed for the permitted operations.

begin;

-- Start from a known least-privilege baseline for these six tables.
revoke all privileges on table
  public.assessment_item_keys,
  public.user_assessment_attempts,
  public.user_lesson_progress,
  public.user_task_instances,
  public.user_task_events,
  public.user_outputs
from anon, authenticated, public;

-- Also remove any legacy column-level REFERENCES grants on the answer-key
-- table, if they remain from an earlier grant configuration.
revoke references (assessment_item_id, answer_key, grading_rubric, created_at)
on table public.assessment_item_keys
from anon, authenticated, public;

-- 1) Assessment answer keys: no anon/authenticated access of any kind.
-- No GRANT is intentionally issued for this table.

-- 2) Assessment attempts.
-- Reading is still restricted to the caller's own rows by RLS.
grant select on table public.user_assessment_attempts to authenticated;

-- The caller may create an attempt, but cannot supply grading results,
-- feedback, primary key, or server timestamps.
grant insert (user_id, assessment_id, answers, submitted_at)
on table public.user_assessment_attempts to authenticated;

-- Only answers/submission timestamp may be changed, and the existing RLS
-- policy additionally requires the attempt to remain ungraded and owned by
-- auth.uid(). user_id and assessment_id are immutable after insertion.
grant update (answers, submitted_at)
on table public.user_assessment_attempts to authenticated;

-- 3) Lesson progress: read own rows only. Trusted backend writes progress.
grant select on table public.user_lesson_progress to authenticated;

-- 4) Task instances.
-- RLS limits reads to rows owned by auth.uid().
grant select on table public.user_task_instances to authenticated;

-- user_id is accepted only on INSERT and checked by the INSERT RLS policy.
-- original_scheduled_date is set at creation and intentionally immutable.
-- id/created_at/updated_at are generated/maintained by the database.
grant insert (
  user_id,
  task_template_id,
  lesson_id,
  module_id,
  parent_task_id,
  title_override,
  description_override,
  scheduled_date,
  original_scheduled_date,
  completed_at,
  status,
  priority,
  estimated_minutes,
  notes,
  is_personal_task,
  recurrence_rule
)
on table public.user_task_instances to authenticated;

grant update (
  task_template_id,
  lesson_id,
  module_id,
  parent_task_id,
  title_override,
  description_override,
  scheduled_date,
  completed_at,
  status,
  priority,
  estimated_minutes,
  notes,
  is_personal_task,
  recurrence_rule
)
on table public.user_task_instances to authenticated;

-- 5) Task event history: client read-only. The SECURITY DEFINER trigger
-- function records events when a task is created or its date/status changes.
grant select on table public.user_task_events to authenticated;

-- 6) Module outputs.
-- Replace the broad ALL policy with explicit policies. Users may manage only
-- their own outputs, and cannot mark an output reviewed or set review metadata.
drop policy if exists "users manage own outputs" on public.user_outputs;
drop policy if exists "users read own outputs" on public.user_outputs;
drop policy if exists "users create own unreviewed outputs" on public.user_outputs;
drop policy if exists "users update own unreviewed outputs" on public.user_outputs;
drop policy if exists "users delete own unreviewed outputs" on public.user_outputs;

create policy "users read own outputs"
on public.user_outputs for select to authenticated
using (user_id = auth.uid());

create policy "users create own unreviewed outputs"
on public.user_outputs for insert to authenticated
with check (
  user_id = auth.uid()
  and status <> 'reviewed'::public.output_status
  and reviewed_at is null
);

create policy "users update own unreviewed outputs"
on public.user_outputs for update to authenticated
using (
  user_id = auth.uid()
  and status <> 'reviewed'::public.output_status
  and reviewed_at is null
)
with check (
  user_id = auth.uid()
  and status <> 'reviewed'::public.output_status
  and reviewed_at is null
);

create policy "users delete own unreviewed outputs"
on public.user_outputs for delete to authenticated
using (
  user_id = auth.uid()
  and status <> 'reviewed'::public.output_status
  and reviewed_at is null
);

-- INSERT: user_id must match auth.uid() under RLS. IDs and timestamps use
-- database defaults/triggers. reviewed_at is never client-writable.
grant select on table public.user_outputs to authenticated;
grant insert (user_id, module_output_id, status, content, submitted_at)
on table public.user_outputs to authenticated;

-- UPDATE excludes user_id, module_output_id, reviewed_at, id, created_at,
-- and updated_at. RLS prevents a user from changing another user's row and
-- prevents changing an output into the reviewed state.
grant update (status, content, submitted_at)
on table public.user_outputs to authenticated;

-- The explicit DELETE policy is limited to the user's own unreviewed outputs.
grant delete on table public.user_outputs to authenticated;

commit;
