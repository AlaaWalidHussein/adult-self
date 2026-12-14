-- 013_curriculum_content_map
-- Adds the fields the approved video content map needs (week, importance, learning role,
-- launch phase, video id, duration) and an internal loader used by 014_seed_content_map.
-- Nothing here publishes content: new pillars/modules/lessons are inserted as 'draft'.

begin;

-- Pillars/modules/lessons ---------------------------------------------------------------
alter table public.modules
  add column if not exists importance text check (importance in ('core','supplementary','enrichment')),
  add column if not exists launch_phase smallint check (launch_phase between 1 and 9),
  add column if not exists challenge_domain text;

alter table public.lessons
  add column if not exists suggested_week smallint check (suggested_week between 1 and 104);

comment on column public.modules.launch_phase is 'Release phase from the approved content map (1 = first launch).';
comment on column public.modules.challenge_domain is 'Daily challenge domain code linked to this module (SPR, QRN, ...).';
comment on column public.lessons.suggested_week is 'Suggested week inside the pillar path, from the approved content map.';

-- Resources (videos) --------------------------------------------------------------------
alter table public.resources
  add column if not exists youtube_video_id text,
  add column if not exists duration_minutes integer check (duration_minutes is null or duration_minutes >= 0),
  add column if not exists content_format jsonb not null default '{}'::jsonb,
  add column if not exists source_registry_no integer;

create unique index if not exists resources_youtube_video_id_key
  on public.resources(youtube_video_id) where youtube_video_id is not null;

comment on column public.resources.source_registry_no is 'Row number in the Sources Registry sheet.';

-- Lesson <-> resource -------------------------------------------------------------------
alter table public.lesson_resources
  add column if not exists learning_role text check (learning_role in ('foundation','understanding','application','reflection')),
  add column if not exists importance text check (importance in ('core','supplementary','enrichment')),
  add column if not exists suggested_week smallint check (suggested_week between 1 and 104),
  add column if not exists link_confidence text;

-- Loader --------------------------------------------------------------------------------
-- Upserts pillars, modules, lessons, video resources and lesson links from a plan JSON
-- (database/content/curriculum_plan.json). Existing P01 titles and every status are kept.
create or replace function public._load_content_map(p_plan jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_counts jsonb;
begin
  -- Pillars: insert new ones as draft; keep title/status of ones that exist.
  insert into public.pillars (code, slug, title, description, display_order, status)
  select x->>'code', x->>'slug', x->'title', '{}'::jsonb, (x->>'display_order')::int, 'draft'
  from jsonb_array_elements(p_plan->'pillars') x
  on conflict (code) do update set
    title = case when public.pillars.title ? 'en' then public.pillars.title else excluded.title end;

  -- Modules: new ones as draft; metadata (importance/phase/domain) always refreshed.
  insert into public.modules (pillar_id, code, slug, title, central_question, display_order, status,
                              importance, launch_phase, challenge_domain)
  select p.id, x->>'code', coalesce(x->>'slug', lower(x->>'code')), x->'title',
         coalesce(x->'central_question', '{}'::jsonb), (x->>'display_order')::int, 'draft',
         x->>'importance', (x->>'launch_phase')::smallint, x->>'challenge_domain'
  from jsonb_array_elements(p_plan->'modules') x
  join public.pillars p on p.code = x->>'pillar'
  where x->'title' is not null and jsonb_typeof(x->'title') = 'object'
  on conflict (code) do update set
    importance = excluded.importance,
    launch_phase = excluded.launch_phase,
    challenge_domain = excluded.challenge_domain;

  update public.modules m set
    importance = x->>'importance',
    launch_phase = (x->>'launch_phase')::smallint,
    challenge_domain = x->>'challenge_domain'
  from jsonb_array_elements(p_plan->'modules') x
  where m.code = x->>'code';

  -- Lessons: new ones as draft; existing ones keep title/status, get week + effort.
  insert into public.lessons (module_id, code, slug, title, display_order, status,
                              suggested_week, estimated_effort_minutes)
  select m.id, x->>'code', x->>'slug', x->'title', (x->>'display_order')::int, 'draft',
         (x->>'suggested_week')::smallint, (x->>'estimated_effort_minutes')::int
  from jsonb_array_elements(p_plan->'lessons') x
  join public.modules m on m.code = x->>'module'
  on conflict (code) do update set
    suggested_week = excluded.suggested_week,
    estimated_effort_minutes = coalesce(public.lessons.estimated_effort_minutes, excluded.estimated_effort_minutes);

  -- Video resources, keyed by YouTube id.
  insert into public.resources (title, author, resource_type, domain, language, access_type, direct_url,
                                reliability_notes, verification_status, last_verified_at,
                                youtube_video_id, duration_minutes, content_format, source_registry_no)
  select jsonb_build_object('ar', x->>'title'), x->>'channel', 'video', (x->>'domain')::public.content_domain,
         x->>'language', 'free', x->>'url',
         jsonb_build_object('ar', 'اعتمدتها صاحبة المنصة في خريطة المحتوى بتاريخ 2026-12-14.',
                            'en', 'Approved by the platform owner in the content map on 2026-12-14.'),
         'verified', '2026-12-14T00:00:00Z'::timestamptz,
         x->>'video_id', (x->>'minutes')::int, jsonb_build_object('ar', x->>'format'), (x->>'registry_no')::int
  from jsonb_array_elements(p_plan->'videos') x
  on conflict (youtube_video_id) where youtube_video_id is not null do update set
    title = excluded.title,
    author = excluded.author,
    direct_url = excluded.direct_url,
    duration_minutes = excluded.duration_minutes,
    content_format = excluded.content_format,
    source_registry_no = excluded.source_registry_no;

  -- Lesson links.
  insert into public.lesson_resources (lesson_id, resource_id, resource_role, why_selected, lesson_notes,
                                       display_order, learning_role, importance, suggested_week, link_confidence)
  select l.id, r.id, (v->>'resource_role')::public.resource_role,
         jsonb_build_object('ar', v->>'why_selected'), jsonb_build_object('ar', v->>'summary'),
         (v->>'display_order')::int, v->>'learning_role', v->>'importance',
         (v->>'suggested_week')::smallint, v->>'link_confidence'
  from jsonb_array_elements(p_plan->'lessons') x
  cross join lateral jsonb_array_elements(x->'videos') v
  join public.lessons l on l.code = x->>'code'
  join public.resources r on r.youtube_video_id = v->>'video_id'
  on conflict (lesson_id, resource_id) do update set
    resource_role = excluded.resource_role,
    why_selected = excluded.why_selected,
    lesson_notes = excluded.lesson_notes,
    display_order = excluded.display_order,
    learning_role = excluded.learning_role,
    importance = excluded.importance,
    suggested_week = excluded.suggested_week,
    link_confidence = excluded.link_confidence;

  select jsonb_build_object(
    'pillars', (select count(*) from public.pillars),
    'modules', (select count(*) from public.modules),
    'lessons', (select count(*) from public.lessons),
    'videos', (select count(*) from public.resources where youtube_video_id is not null),
    'lesson_videos', (select count(*) from public.lesson_resources lr join public.resources r on r.id = lr.resource_id
                      where r.youtube_video_id is not null)
  ) into v_counts;
  return v_counts;
end;
$$;

revoke all on function public._load_content_map(jsonb) from public, anon, authenticated;

commit;
