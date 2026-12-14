-- Adult Self Platform — hardening + content version history
-- Migration: 003_hardening_and_versioning
-- Apply after 001_initial_schema.sql and 002_seed_p01_curriculum.sql.

begin;

-- -----------------------------------------------------------------------------
-- Publication chain: child content is visible only when the full parent chain
-- (pillar -> module -> lesson) is published.
-- -----------------------------------------------------------------------------

drop policy if exists "authenticated users read sections of published lessons" on public.lesson_sections;
create policy "authenticated users read sections of published lessons"
on public.lesson_sections for select to authenticated
using (exists (
  select 1
  from public.lessons l
  join public.modules m on m.id = l.module_id
  join public.pillars p on p.id = m.pillar_id
  where l.id = lesson_id
    and l.status = 'published'
    and m.status = 'published'
    and p.status = 'published'
));

drop policy if exists "authenticated users read objectives of published lessons" on public.learning_objectives;
create policy "authenticated users read objectives of published lessons"
on public.learning_objectives for select to authenticated
using (exists (
  select 1
  from public.lessons l
  join public.modules m on m.id = l.module_id
  join public.pillars p on p.id = m.pillar_id
  where l.id = lesson_id
    and l.status = 'published'
    and m.status = 'published'
    and p.status = 'published'
));

drop policy if exists "authenticated users read published lesson resources" on public.lesson_resources;
create policy "authenticated users read published lesson resources"
on public.lesson_resources for select to authenticated
using (exists (
  select 1
  from public.lessons l
  join public.modules m on m.id = l.module_id
  join public.pillars p on p.id = m.pillar_id
  join public.resources r on r.id = resource_id
  where l.id = lesson_id
    and l.status = 'published'
    and m.status = 'published'
    and p.status = 'published'
    and r.verification_status = 'verified'
));

drop policy if exists "authenticated users read published lesson evidence" on public.lesson_evidence;
create policy "authenticated users read published lesson evidence"
on public.lesson_evidence for select to authenticated
using (exists (
  select 1
  from public.lessons l
  join public.modules m on m.id = l.module_id
  join public.pillars p on p.id = m.pillar_id
  join public.islamic_evidence e on e.id = evidence_id
  where l.id = lesson_id
    and l.status = 'published'
    and m.status = 'published'
    and p.status = 'published'
    and e.verification_status = 'verified'
));

drop policy if exists "authenticated users read published task templates" on public.task_templates;
create policy "authenticated users read published task templates"
on public.task_templates for select to authenticated
using (
  status = 'published'
  and (
    (lesson_id is not null and exists (
      select 1
      from public.lessons l
      join public.modules m on m.id = l.module_id
      join public.pillars p on p.id = m.pillar_id
      where l.id = lesson_id and l.status = 'published' and m.status = 'published' and p.status = 'published'
    ))
    or
    (module_id is not null and exists (
      select 1 from public.modules m join public.pillars p on p.id = m.pillar_id
      where m.id = module_id and m.status = 'published' and p.status = 'published'
    ))
  )
);

drop policy if exists "authenticated users read published assessments" on public.assessments;
create policy "authenticated users read published assessments"
on public.assessments for select to authenticated
using (
  status = 'published'
  and (
    (lesson_id is not null and exists (
      select 1
      from public.lessons l
      join public.modules m on m.id = l.module_id
      join public.pillars p on p.id = m.pillar_id
      where l.id = lesson_id and l.status = 'published' and m.status = 'published' and p.status = 'published'
    ))
    or
    (module_id is not null and exists (
      select 1 from public.modules m join public.pillars p on p.id = m.pillar_id
      where m.id = module_id and m.status = 'published' and p.status = 'published'
    ))
  )
);

drop policy if exists "authenticated users read items of published assessments" on public.assessment_items;
create policy "authenticated users read items of published assessments"
on public.assessment_items for select to authenticated
using (exists (
  select 1
  from public.assessments a
  left join public.lessons l on l.id = a.lesson_id
  left join public.modules lm on lm.id = l.module_id
  left join public.pillars lp on lp.id = lm.pillar_id
  left join public.modules mm on mm.id = a.module_id
  left join public.pillars mp on mp.id = mm.pillar_id
  where a.id = assessment_id
    and a.status = 'published'
    and (
      (a.lesson_id is not null and l.status = 'published' and lm.status = 'published' and lp.status = 'published')
      or
      (a.module_id is not null and mm.status = 'published' and mp.status = 'published')
    )
));

drop policy if exists "authenticated users read outputs of published modules" on public.module_outputs;
create policy "authenticated users read outputs of published modules"
on public.module_outputs for select to authenticated
using (exists (
  select 1 from public.modules m join public.pillars p on p.id = m.pillar_id
  where m.id = module_id and m.status = 'published' and p.status = 'published'
));

-- -----------------------------------------------------------------------------
-- Task history is append-only from the client perspective. Users may create,
-- read and update their own tasks, but cannot delete them and erase history.
-- Task event rows are written by a trigger, not by the client.
-- -----------------------------------------------------------------------------
drop policy if exists "users manage own task instances" on public.user_task_instances;
create policy "users read own task instances"
on public.user_task_instances for select to authenticated
using (user_id = auth.uid());
create policy "users create own task instances"
on public.user_task_instances for insert to authenticated
with check (user_id = auth.uid());
create policy "users update own task instances"
on public.user_task_instances for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "users insert own task events" on public.user_task_events;

create or replace function public.log_user_task_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.user_task_events (
      task_instance_id, user_id, event_type,
      new_scheduled_date, new_status, occurred_at
    ) values (
      new.id, new.user_id, 'created',
      new.scheduled_date, new.status, now()
    );
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.scheduled_date is distinct from new.scheduled_date then
      insert into public.user_task_events (
        task_instance_id, user_id, event_type,
        previous_scheduled_date, new_scheduled_date,
        previous_status, new_status, occurred_at
      ) values (
        new.id, new.user_id,
        case when new.scheduled_date is null then 'unscheduled' else 'rescheduled' end,
        old.scheduled_date, new.scheduled_date,
        old.status, new.status, now()
      );
    elsif old.status is distinct from new.status then
      insert into public.user_task_events (
        task_instance_id, user_id, event_type,
        previous_scheduled_date, new_scheduled_date,
        previous_status, new_status, occurred_at
      ) values (
        new.id, new.user_id,
        case new.status
          when 'completed' then 'completed'
          when 'in_progress' then 'started'
          when 'skipped' then 'skipped'
          else 'edited'
        end,
        old.scheduled_date, new.scheduled_date,
        old.status, new.status, now()
      );
    end if;
    return new;
  end if;

  return null;
end;
$$;

revoke all on function public.log_user_task_event() from public;
create trigger user_task_event_logger
 after insert or update of scheduled_date, status
 on public.user_task_instances
 for each row execute function public.log_user_task_event();

-- -----------------------------------------------------------------------------
-- Content version history. Snapshot rows are managed by trusted server/admin
-- workflows only; no authenticated client policies are created.
-- -----------------------------------------------------------------------------
create table public.lesson_content_versions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete restrict,
  version_number integer not null check (version_number > 0),
  title_snapshot jsonb not null,
  introduction_snapshot jsonb not null default '{}'::jsonb,
  sections_snapshot jsonb not null default '[]'::jsonb,
  objectives_snapshot jsonb not null default '[]'::jsonb,
  change_summary jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (lesson_id, version_number),
  check (jsonb_typeof(title_snapshot) = 'object'),
  check (jsonb_typeof(introduction_snapshot) = 'object'),
  check (jsonb_typeof(sections_snapshot) = 'array'),
  check (jsonb_typeof(objectives_snapshot) = 'array'),
  check (jsonb_typeof(change_summary) = 'object')
);

create table public.content_change_logs (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete restrict,
  from_version integer,
  to_version integer not null check (to_version > 0),
  change_type text not null check (change_type in ('created', 'edited', 'source_update', 'correction', 'restructured', 'published', 'archived')),
  change_summary jsonb not null default '{}'::jsonb,
  changed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (from_version is null or from_version > 0),
  check (jsonb_typeof(change_summary) = 'object')
);

create index idx_lesson_versions_lesson_version
  on public.lesson_content_versions(lesson_id, version_number desc);
create index idx_content_change_logs_lesson_time
  on public.content_change_logs(lesson_id, created_at desc);

alter table public.lesson_content_versions enable row level security;
alter table public.content_change_logs enable row level security;
-- No client-facing policies: use trusted server/admin operations.

commit;
