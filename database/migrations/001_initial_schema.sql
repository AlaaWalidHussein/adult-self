-- Adult Self Platform — Initial PostgreSQL/Supabase schema
-- Migration: 001_initial_schema
-- Notes:
-- 1) Run in a Supabase project with auth enabled.
-- 2) Curriculum writes are intentionally reserved for trusted admin/service-role workflows.
-- 3) Assessment answer keys are stored separately and have no client-facing SELECT policy.

begin;

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- ENUMS
-- -----------------------------------------------------------------------------
create type public.publication_status as enum ('draft', 'published', 'archived');
create type public.resource_type as enum ('book', 'article', 'video', 'audio', 'lecture', 'course', 'website', 'other');
create type public.content_domain as enum ('islamic', 'psychological', 'scientific', 'general');
create type public.resource_access as enum ('free', 'partially_free', 'paid', 'unknown');
create type public.resource_verification as enum ('unverified', 'verified', 'needs_review', 'unavailable');
create type public.resource_role as enum ('core', 'supplementary', 'reference');
create type public.lesson_section_key as enum ('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H');
create type public.skill_level as enum ('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create');
create type public.task_type as enum ('reading', 'watching', 'listening', 'reflection', 'practice', 'discussion', 'assessment', 'review', 'other');
create type public.task_status as enum ('not_started', 'in_progress', 'completed', 'rescheduled', 'unscheduled', 'skipped');
create type public.task_priority as enum ('low', 'normal', 'high');
create type public.assessment_type as enum ('quiz', 'short_answer', 'case_analysis', 'reflection', 'mixed');
create type public.assessment_item_type as enum ('single_choice', 'multiple_choice', 'true_false', 'short_text', 'scenario');
create type public.progress_status as enum ('locked', 'available', 'in_progress', 'requirements_met', 'completed');
create type public.evidence_type as enum ('quran', 'hadith', 'tafsir', 'fiqh_ruling', 'scholarly_interpretation', 'scholarly_opinion', 'personal_commentary');
create type public.evidence_verification as enum ('unverified', 'verified', 'needs_review');
create type public.output_status as enum ('not_started', 'in_progress', 'submitted', 'reviewed');

-- -----------------------------------------------------------------------------
-- CURRICULUM: PILLARS → MODULES → LESSONS
-- -----------------------------------------------------------------------------
create table public.pillars (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  slug text not null unique,
  title jsonb not null,
  description jsonb not null default '{}'::jsonb,
  display_order integer not null check (display_order > 0),
  status public.publication_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(title) = 'object'),
  check (jsonb_typeof(description) = 'object')
);

create table public.modules (
  id uuid primary key default gen_random_uuid(),
  pillar_id uuid not null references public.pillars(id) on delete restrict,
  code text not null unique,
  slug text not null unique,
  title jsonb not null,
  description jsonb not null default '{}'::jsonb,
  central_question jsonb not null default '{}'::jsonb,
  estimated_effort_minutes integer check (estimated_effort_minutes is null or estimated_effort_minutes >= 0),
  display_order integer not null check (display_order > 0),
  status public.publication_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pillar_id, display_order),
  check (jsonb_typeof(title) = 'object'),
  check (jsonb_typeof(description) = 'object'),
  check (jsonb_typeof(central_question) = 'object')
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules(id) on delete restrict,
  code text not null unique,
  slug text not null unique,
  title jsonb not null,
  introduction jsonb not null default '{}'::jsonb,
  estimated_effort_minutes integer check (estimated_effort_minutes is null or estimated_effort_minutes >= 0),
  display_order integer not null check (display_order > 0),
  completion_rule jsonb not null default '{"requirements":[]}'::jsonb,
  content_version integer not null default 1 check (content_version > 0),
  status public.publication_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (module_id, display_order),
  check (jsonb_typeof(title) = 'object'),
  check (jsonb_typeof(introduction) = 'object'),
  check (jsonb_typeof(completion_rule) = 'object')
);

create table public.lesson_sections (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  section_key public.lesson_section_key not null,
  title jsonb not null default '{}'::jsonb,
  content jsonb not null default '{}'::jsonb,
  display_order integer not null check (display_order > 0),
  is_required boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lesson_id, section_key),
  unique (lesson_id, display_order),
  check (jsonb_typeof(title) = 'object'),
  check (jsonb_typeof(content) = 'object')
);

create table public.learning_objectives (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  code text not null unique,
  description jsonb not null,
  skill_level public.skill_level not null default 'understand',
  assessment_required boolean not null default false,
  display_order integer not null check (display_order > 0),
  created_at timestamptz not null default now(),
  unique (lesson_id, display_order),
  check (jsonb_typeof(description) = 'object')
);

-- -----------------------------------------------------------------------------
-- EVIDENCE AND RESOURCES
-- -----------------------------------------------------------------------------
create table public.islamic_evidence (
  id uuid primary key default gen_random_uuid(),
  evidence_type public.evidence_type not null,
  text_ar text,
  surah_name text,
  ayah_start integer check (ayah_start is null or ayah_start > 0),
  ayah_end integer check (ayah_end is null or ayah_end >= ayah_start),
  hadith_collection text,
  hadith_number text,
  hadith_grading text,
  source_title text,
  source_url text,
  context_notes jsonb not null default '{}'::jsonb,
  scholarly_disagreement jsonb not null default '{}'::jsonb,
  verification_status public.evidence_verification not null default 'unverified',
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  check (jsonb_typeof(context_notes) = 'object'),
  check (jsonb_typeof(scholarly_disagreement) = 'object')
);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  title jsonb not null,
  author text,
  resource_type public.resource_type not null,
  domain public.content_domain not null,
  language text not null default 'en',
  access_type public.resource_access not null default 'unknown',
  direct_url text,
  reliability_notes jsonb not null default '{}'::jsonb,
  verification_status public.resource_verification not null default 'unverified',
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(title) = 'object'),
  check (jsonb_typeof(reliability_notes) = 'object'),
  check (direct_url is null or direct_url ~* '^https?://')
);

create table public.lesson_resources (
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete restrict,
  resource_role public.resource_role not null default 'supplementary',
  required_portion jsonb not null default '{}'::jsonb,
  why_selected jsonb not null default '{}'::jsonb,
  lesson_notes jsonb not null default '{}'::jsonb,
  display_order integer not null default 1 check (display_order > 0),
  primary key (lesson_id, resource_id),
  check (jsonb_typeof(required_portion) = 'object'),
  check (jsonb_typeof(why_selected) = 'object'),
  check (jsonb_typeof(lesson_notes) = 'object')
);

create table public.lesson_evidence (
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  evidence_id uuid not null references public.islamic_evidence(id) on delete restrict,
  section_key public.lesson_section_key,
  display_order integer not null default 1 check (display_order > 0),
  primary key (lesson_id, evidence_id)
);

-- -----------------------------------------------------------------------------
-- TASK TEMPLATES
-- -----------------------------------------------------------------------------
create table public.task_templates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  lesson_id uuid references public.lessons(id) on delete cascade,
  module_id uuid references public.modules(id) on delete cascade,
  title jsonb not null,
  description jsonb not null default '{}'::jsonb,
  task_type public.task_type not null default 'other',
  estimated_minutes integer check (estimated_minutes is null or estimated_minutes >= 0),
  is_required boolean not null default false,
  task_group text not null default 'core_activities',
  display_order integer not null default 1 check (display_order > 0),
  status public.publication_status not null default 'draft',
  created_at timestamptz not null default now(),
  check ((lesson_id is null) <> (module_id is null)),
  check (jsonb_typeof(title) = 'object'),
  check (jsonb_typeof(description) = 'object')
);

-- -----------------------------------------------------------------------------
-- ASSESSMENTS: ANSWER KEYS ARE SEPARATED FROM USER-READABLE ITEMS
-- -----------------------------------------------------------------------------
create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  lesson_id uuid references public.lessons(id) on delete cascade,
  module_id uuid references public.modules(id) on delete cascade,
  title jsonb not null,
  instructions jsonb not null default '{}'::jsonb,
  assessment_type public.assessment_type not null default 'quiz',
  passing_score numeric(5,2) check (passing_score is null or (passing_score >= 0 and passing_score <= 100)),
  attempts_allowed integer check (attempts_allowed is null or attempts_allowed > 0),
  is_required boolean not null default false,
  status public.publication_status not null default 'draft',
  created_at timestamptz not null default now(),
  check ((lesson_id is null) <> (module_id is null)),
  check (jsonb_typeof(title) = 'object'),
  check (jsonb_typeof(instructions) = 'object')
);

create table public.assessment_items (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  item_type public.assessment_item_type not null,
  prompt jsonb not null,
  options jsonb not null default '[]'::jsonb,
  points numeric(7,2) not null default 1 check (points >= 0),
  explanation jsonb not null default '{}'::jsonb,
  display_order integer not null check (display_order > 0),
  created_at timestamptz not null default now(),
  unique (assessment_id, display_order),
  check (jsonb_typeof(prompt) = 'object'),
  check (jsonb_typeof(options) = 'array'),
  check (jsonb_typeof(explanation) = 'object')
);

-- No authenticated-user SELECT policy is created for this table.
-- Grade answers server-side using a trusted service role / protected function.
create table public.assessment_item_keys (
  assessment_item_id uuid primary key references public.assessment_items(id) on delete cascade,
  answer_key jsonb not null,
  grading_rubric jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  check (jsonb_typeof(answer_key) in ('object', 'array', 'string', 'number', 'boolean')),
  check (jsonb_typeof(grading_rubric) = 'object')
);

-- -----------------------------------------------------------------------------
-- MODULE OUTPUTS
-- -----------------------------------------------------------------------------
create table public.module_outputs (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules(id) on delete cascade,
  code text not null unique,
  title jsonb not null,
  description jsonb not null default '{}'::jsonb,
  output_schema jsonb not null default '{}'::jsonb,
  is_required boolean not null default true,
  display_order integer not null default 1 check (display_order > 0),
  created_at timestamptz not null default now(),
  check (jsonb_typeof(title) = 'object'),
  check (jsonb_typeof(description) = 'object'),
  check (jsonb_typeof(output_schema) = 'object')
);

-- -----------------------------------------------------------------------------
-- USER DATA: PROGRESS, TASK INSTANCES, HISTORY, ASSESSMENTS, OUTPUTS
-- -----------------------------------------------------------------------------
create table public.user_lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete restrict,
  content_version_seen integer not null default 1 check (content_version_seen > 0),
  status public.progress_status not null default 'available',
  content_reviewed_at timestamptz,
  requirements_met_at timestamptz,
  completed_at timestamptz,
  last_accessed_at timestamptz,
  progress_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, lesson_id),
  check (jsonb_typeof(progress_data) = 'object'),
  check (completed_at is null or status = 'completed')
);

create table public.user_task_instances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_template_id uuid references public.task_templates(id) on delete set null,
  lesson_id uuid references public.lessons(id) on delete set null,
  module_id uuid references public.modules(id) on delete set null,
  parent_task_id uuid references public.user_task_instances(id) on delete cascade,
  title_override jsonb,
  description_override jsonb,
  scheduled_date date,
  original_scheduled_date date,
  completed_at timestamptz,
  status public.task_status not null default 'not_started',
  priority public.task_priority not null default 'normal',
  estimated_minutes integer check (estimated_minutes is null or estimated_minutes >= 0),
  notes text,
  is_personal_task boolean not null default false,
  recurrence_rule jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not (is_personal_task and task_template_id is not null)),
  check (completed_at is null or status = 'completed'),
  check (recurrence_rule is null or jsonb_typeof(recurrence_rule) = 'object'),
  check (title_override is null or jsonb_typeof(title_override) = 'object'),
  check (description_override is null or jsonb_typeof(description_override) = 'object')
);

create table public.user_task_events (
  id uuid primary key default gen_random_uuid(),
  task_instance_id uuid not null references public.user_task_instances(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('created', 'started', 'completed', 'rescheduled', 'unscheduled', 'skipped', 'reopened', 'edited')),
  previous_scheduled_date date,
  new_scheduled_date date,
  previous_status public.task_status,
  new_status public.task_status,
  event_notes text,
  occurred_at timestamptz not null default now()
);

create table public.user_assessment_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  assessment_id uuid not null references public.assessments(id) on delete restrict,
  answers jsonb not null default '{}'::jsonb,
  score numeric(7,2) check (score is null or score >= 0),
  max_score numeric(7,2) check (max_score is null or max_score >= 0),
  passed boolean,
  feedback jsonb not null default '{}'::jsonb,
  submitted_at timestamptz,
  graded_at timestamptz,
  created_at timestamptz not null default now(),
  check (jsonb_typeof(answers) = 'object'),
  check (jsonb_typeof(feedback) = 'object'),
  check (score is null or max_score is null or score <= max_score)
);

create table public.user_outputs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  module_output_id uuid not null references public.module_outputs(id) on delete restrict,
  status public.output_status not null default 'not_started',
  content jsonb not null default '{}'::jsonb,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, module_output_id),
  check (jsonb_typeof(content) = 'object')
);

-- -----------------------------------------------------------------------------
-- INDEXES
-- -----------------------------------------------------------------------------
create index idx_modules_pillar_order on public.modules(pillar_id, display_order);
create index idx_lessons_module_order on public.lessons(module_id, display_order);
create index idx_sections_lesson_order on public.lesson_sections(lesson_id, display_order);
create index idx_objectives_lesson_order on public.learning_objectives(lesson_id, display_order);
create index idx_resources_domain_type on public.resources(domain, resource_type);
create index idx_task_templates_lesson on public.task_templates(lesson_id) where lesson_id is not null;
create index idx_task_templates_module on public.task_templates(module_id) where module_id is not null;
create index idx_user_progress_user_status on public.user_lesson_progress(user_id, status);
create index idx_user_tasks_user_date on public.user_task_instances(user_id, scheduled_date);
create index idx_user_tasks_user_status on public.user_task_instances(user_id, status);
create index idx_user_task_events_task_time on public.user_task_events(task_instance_id, occurred_at desc);
create index idx_assessment_attempts_user_assessment on public.user_assessment_attempts(user_id, assessment_id, created_at desc);
create index idx_user_outputs_user on public.user_outputs(user_id);

-- -----------------------------------------------------------------------------
-- UPDATED_AT TRIGGER
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger pillars_set_updated_at before update on public.pillars
for each row execute function public.set_updated_at();
create trigger modules_set_updated_at before update on public.modules
for each row execute function public.set_updated_at();
create trigger lessons_set_updated_at before update on public.lessons
for each row execute function public.set_updated_at();
create trigger lesson_sections_set_updated_at before update on public.lesson_sections
for each row execute function public.set_updated_at();
create trigger resources_set_updated_at before update on public.resources
for each row execute function public.set_updated_at();
create trigger user_lesson_progress_set_updated_at before update on public.user_lesson_progress
for each row execute function public.set_updated_at();
create trigger user_task_instances_set_updated_at before update on public.user_task_instances
for each row execute function public.set_updated_at();
create trigger user_outputs_set_updated_at before update on public.user_outputs
for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- -----------------------------------------------------------------------------
alter table public.pillars enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_sections enable row level security;
alter table public.learning_objectives enable row level security;
alter table public.islamic_evidence enable row level security;
alter table public.resources enable row level security;
alter table public.lesson_resources enable row level security;
alter table public.lesson_evidence enable row level security;
alter table public.task_templates enable row level security;
alter table public.assessments enable row level security;
alter table public.assessment_items enable row level security;
alter table public.assessment_item_keys enable row level security;
alter table public.module_outputs enable row level security;
alter table public.user_lesson_progress enable row level security;
alter table public.user_task_instances enable row level security;
alter table public.user_task_events enable row level security;
alter table public.user_assessment_attempts enable row level security;
alter table public.user_outputs enable row level security;

-- Published curriculum is readable to authenticated users. Anonymous access is not enabled here.
create policy "authenticated users read published pillars"
on public.pillars for select to authenticated
using (status = 'published');

create policy "authenticated users read published modules"
on public.modules for select to authenticated
using (status = 'published' and exists (
  select 1 from public.pillars p where p.id = pillar_id and p.status = 'published'
));

create policy "authenticated users read published lessons"
on public.lessons for select to authenticated
using (status = 'published' and exists (
  select 1 from public.modules m join public.pillars p on p.id = m.pillar_id
  where m.id = module_id and m.status = 'published' and p.status = 'published'
));

create policy "authenticated users read sections of published lessons"
on public.lesson_sections for select to authenticated
using (exists (select 1 from public.lessons l where l.id = lesson_id and l.status = 'published'));

create policy "authenticated users read objectives of published lessons"
on public.learning_objectives for select to authenticated
using (exists (select 1 from public.lessons l where l.id = lesson_id and l.status = 'published'));

create policy "authenticated users read verified evidence"
on public.islamic_evidence for select to authenticated
using (verification_status = 'verified');

create policy "authenticated users read verified resources"
on public.resources for select to authenticated
using (verification_status = 'verified');

create policy "authenticated users read published lesson resources"
on public.lesson_resources for select to authenticated
using (exists (
  select 1 from public.lessons l join public.resources r on r.id = resource_id
  where l.id = lesson_id and l.status = 'published' and r.verification_status = 'verified'
));

create policy "authenticated users read published lesson evidence"
on public.lesson_evidence for select to authenticated
using (exists (
  select 1 from public.lessons l join public.islamic_evidence e on e.id = evidence_id
  where l.id = lesson_id and l.status = 'published' and e.verification_status = 'verified'
));

create policy "authenticated users read published task templates"
on public.task_templates for select to authenticated
using (status = 'published' and (
  (lesson_id is not null and exists (select 1 from public.lessons l where l.id = lesson_id and l.status = 'published'))
  or
  (module_id is not null and exists (select 1 from public.modules m where m.id = module_id and m.status = 'published'))
));

create policy "authenticated users read published assessments"
on public.assessments for select to authenticated
using (status = 'published' and (
  (lesson_id is not null and exists (select 1 from public.lessons l where l.id = lesson_id and l.status = 'published'))
  or
  (module_id is not null and exists (select 1 from public.modules m where m.id = module_id and m.status = 'published'))
));

create policy "authenticated users read items of published assessments"
on public.assessment_items for select to authenticated
using (exists (select 1 from public.assessments a where a.id = assessment_id and a.status = 'published'));

-- assessment_item_keys intentionally has no client-facing policies.

create policy "authenticated users read outputs of published modules"
on public.module_outputs for select to authenticated
using (exists (select 1 from public.modules m where m.id = module_id and m.status = 'published'));

-- Each user's private records are isolated by auth.uid().
create policy "users read own lesson progress"
on public.user_lesson_progress for select to authenticated
using (user_id = auth.uid());

-- Progress mutations are performed by trusted server-side logic so a client
-- cannot mark a lesson complete without satisfying its completion rule.

create policy "users manage own task instances"
on public.user_task_instances for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "users read own task events"
on public.user_task_events for select to authenticated
using (user_id = auth.uid());

create policy "users insert own task events"
on public.user_task_events for insert to authenticated
with check (user_id = auth.uid() and exists (
  select 1 from public.user_task_instances t
  where t.id = task_instance_id and t.user_id = auth.uid()
));

create policy "users read own assessment attempts"
on public.user_assessment_attempts for select to authenticated
using (user_id = auth.uid());

create policy "users create own ungraded assessment attempts"
on public.user_assessment_attempts for insert to authenticated
with check (
  user_id = auth.uid()
  and score is null
  and max_score is null
  and passed is null
  and graded_at is null
);

create policy "users update own ungraded assessment attempts"
on public.user_assessment_attempts for update to authenticated
using (user_id = auth.uid() and graded_at is null)
with check (
  user_id = auth.uid()
  and score is null
  and max_score is null
  and passed is null
  and graded_at is null
);

create policy "users manage own outputs"
on public.user_outputs for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

-- No client write policies are provided for curriculum tables. Trusted server-side
-- admin operations should use a service-role key kept exclusively on the server.

commit;
