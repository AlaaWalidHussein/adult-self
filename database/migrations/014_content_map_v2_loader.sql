-- 014_content_map_v2_loader
-- Content map v2 needs non-video references (Quran.com, Sunnah.com, course pages) and the
-- Forty Nawawi hadith texts. Adds a stable external_key on resources and islamic_evidence and
-- replaces public._load_content_map with a version that loads videos, links, hadith evidence
-- and lesson links. Hadith gradings come from Dorar (the named muhaddith's verdict); the plan
-- sets verification_status (the owner approved showing all 42 with disagreements explained).

begin;

alter table public.resources add column if not exists external_key text;
create unique index if not exists resources_external_key_key on public.resources(external_key);
update public.resources set external_key = 'yt:' || youtube_video_id
where youtube_video_id is not null and external_key is null;

alter table public.islamic_evidence add column if not exists external_key text;
create unique index if not exists islamic_evidence_external_key_key on public.islamic_evidence(external_key);

create or replace function public._load_content_map(p_plan jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_counts jsonb;
begin
  insert into public.pillars (code, slug, title, description, display_order, status)
  select x->>'code', x->>'slug', x->'title', '{}'::jsonb, (x->>'display_order')::int, 'draft'
  from jsonb_array_elements(coalesce(p_plan->'pillars', '[]')) x
  on conflict (code) do update set
    title = case when public.pillars.title ? 'en' then public.pillars.title else excluded.title end;

  insert into public.modules (pillar_id, code, slug, title, central_question, display_order, status,
                              importance, launch_phase, challenge_domain)
  select p.id, x->>'code', coalesce(x->>'slug', lower(x->>'code')), x->'title',
         coalesce(x->'central_question', '{}'::jsonb), (x->>'display_order')::int, 'draft',
         x->>'importance', (x->>'launch_phase')::smallint, x->>'challenge_domain'
  from jsonb_array_elements(coalesce(p_plan->'modules', '[]')) x
  join public.pillars p on p.code = x->>'pillar'
  where jsonb_typeof(x->'title') = 'object'
  on conflict (code) do nothing;

  update public.modules m set
    importance = x->>'importance',
    launch_phase = (x->>'launch_phase')::smallint,
    challenge_domain = x->>'challenge_domain'
  from jsonb_array_elements(coalesce(p_plan->'modules', '[]')) x
  where m.code = x->>'code';

  insert into public.lessons (module_id, code, slug, title, display_order, status,
                              suggested_week, estimated_effort_minutes)
  select m.id, x->>'code', x->>'slug', x->'title', (x->>'display_order')::int, 'draft',
         (x->>'suggested_week')::smallint, (x->>'estimated_effort_minutes')::int
  from jsonb_array_elements(coalesce(p_plan->'lessons', '[]')) x
  join public.modules m on m.code = x->>'module'
  on conflict (code) do update set
    suggested_week = excluded.suggested_week,
    estimated_effort_minutes = coalesce(public.lessons.estimated_effort_minutes, excluded.estimated_effort_minutes);

  -- Videos and links share one shape: key, url, title, channel, type, domain, language, minutes, format, registry_no.
  insert into public.resources (title, author, resource_type, domain, language, access_type, direct_url,
                                reliability_notes, verification_status, last_verified_at,
                                youtube_video_id, duration_minutes, content_format, source_registry_no, external_key)
  select jsonb_build_object('ar', x->>'title'), x->>'channel', coalesce(x->>'type', 'video')::public.resource_type,
         (x->>'domain')::public.content_domain, x->>'language', 'free', x->>'url',
         jsonb_build_object('ar', 'اعتمدتها صاحبة المنصة في خريطة المحتوى.',
                            'en', 'Approved by the platform owner in the content map.'),
         'verified', now(),
         x->>'video_id', (x->>'minutes')::int, jsonb_build_object('ar', x->>'format'), (x->>'registry_no')::int,
         x->>'key'
  from jsonb_array_elements(coalesce(p_plan->'videos', '[]') || coalesce(p_plan->'links', '[]')) x
  on conflict (external_key) do update set
    title = excluded.title,
    author = excluded.author,
    direct_url = excluded.direct_url,
    duration_minutes = excluded.duration_minutes,
    content_format = excluded.content_format,
    source_registry_no = excluded.source_registry_no;

  insert into public.lesson_resources (lesson_id, resource_id, resource_role, why_selected, lesson_notes,
                                       display_order, learning_role, importance, suggested_week, link_confidence)
  select l.id, r.id, (v->>'resource_role')::public.resource_role,
         jsonb_build_object('ar', v->>'why_selected'), jsonb_build_object('ar', v->>'summary'),
         (v->>'display_order')::int, v->>'learning_role', v->>'importance',
         (v->>'suggested_week')::smallint, v->>'link_confidence'
  from jsonb_array_elements(coalesce(p_plan->'lessons', '[]')) x
  cross join lateral jsonb_array_elements(coalesce(x->'videos', '[]')) v
  join public.lessons l on l.code = x->>'code'
  join public.resources r on r.external_key = v->>'key'
  on conflict (lesson_id, resource_id) do update set
    resource_role = excluded.resource_role,
    why_selected = excluded.why_selected,
    lesson_notes = excluded.lesson_notes,
    display_order = excluded.display_order,
    learning_role = excluded.learning_role,
    importance = excluded.importance,
    suggested_week = excluded.suggested_week,
    link_confidence = excluded.link_confidence;

  -- Hadith evidence: text and takhrij as given; grading as found on Dorar; status from the plan.
  insert into public.islamic_evidence (evidence_type, text_ar, hadith_collection, hadith_number, hadith_grading,
                                       source_title, source_url, context_notes, scholarly_disagreement,
                                       verification_status, external_key)
  select 'hadith', x->>'text_ar', x->>'collection', x->>'number', nullif(x->>'grading', ''),
         x->>'source_title', x->>'source_url', coalesce(x->'context_notes', '{}'::jsonb),
         coalesce(x->'scholarly_disagreement', '{}'::jsonb),
         coalesce(x->>'verification_status', 'needs_review')::public.evidence_verification, x->>'key'
  from jsonb_array_elements(coalesce(p_plan->'evidence', '[]')) x
  on conflict (external_key) do update set
    text_ar = excluded.text_ar,
    hadith_collection = excluded.hadith_collection,
    hadith_number = excluded.hadith_number,
    hadith_grading = excluded.hadith_grading,
    scholarly_disagreement = excluded.scholarly_disagreement,
    verification_status = excluded.verification_status,
    last_verified_at = case when excluded.verification_status = 'verified' then now() else null end,
    source_title = excluded.source_title,
    source_url = excluded.source_url,
    context_notes = excluded.context_notes;

  insert into public.lesson_evidence (lesson_id, evidence_id, section_key, display_order)
  select l.id, e.id, null, 1
  from jsonb_array_elements(coalesce(p_plan->'evidence', '[]')) x
  join public.lessons l on l.code = x->>'lesson'
  join public.islamic_evidence e on e.external_key = x->>'key'
  on conflict (lesson_id, evidence_id) do nothing;

  select jsonb_build_object(
    'pillars', (select count(*) from public.pillars),
    'modules', (select count(*) from public.modules),
    'lessons', (select count(*) from public.lessons),
    'resources', (select count(*) from public.resources where external_key is not null),
    'lesson_resources', (select count(*) from public.lesson_resources lr join public.resources r on r.id = lr.resource_id
                         where r.external_key is not null),
    'hadith_evidence', (select count(*) from public.islamic_evidence where external_key like 'nawawi40:%')
  ) into v_counts;
  return v_counts;
end;
$$;

revoke all on function public._load_content_map(jsonb) from public, anon, authenticated;

commit;
