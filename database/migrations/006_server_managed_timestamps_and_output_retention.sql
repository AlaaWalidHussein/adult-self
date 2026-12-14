-- Adult Self Platform — server-managed timestamps and output retention
-- Migration: 006_server_managed_timestamps_and_output_retention
-- Apply after migrations 001–005.
--
-- Purpose:
--   * Prevent authenticated clients from forging submitted_at timestamps.
--   * Prevent authenticated clients from setting/changing task completed_at.
--   * Remove client DELETE access to user_outputs (including its RLS policy).
--
-- Trusted backend/service-role workflows may still set these fields.
-- This migration does not change RLS ownership predicates for SELECT/INSERT/UPDATE.

begin;

-- Assessment attempts: submitted_at is assigned by the trusted backend at
-- submission time, not supplied or edited by the client.
revoke insert (submitted_at)
on table public.user_assessment_attempts
from authenticated;

revoke update (submitted_at)
on table public.user_assessment_attempts
from authenticated;

-- Task instances: completion time is system-managed. The client may change
-- task status under the existing owner-scoped RLS policy; trusted backend
-- logic should set completed_at when a task is completed and clear it on reopen.
revoke insert (completed_at)
on table public.user_task_instances
from authenticated;

revoke update (completed_at)
on table public.user_task_instances
from authenticated;

-- Outputs: submitted_at is assigned by the trusted backend.
revoke insert (submitted_at)
on table public.user_outputs
from authenticated;

revoke update (submitted_at)
on table public.user_outputs
from authenticated;

-- Outputs are retained as a record. Remove both SQL privilege and matching
-- row-level DELETE policy so client deletion is not available.
revoke delete
on table public.user_outputs
from authenticated;

drop policy if exists "users delete own unreviewed outputs"
on public.user_outputs;

commit;
