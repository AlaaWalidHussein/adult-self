-- Content map v5 (2026-12-24): moves approved by the owner after the second review of the 67 videos.
-- Adds 5 lessons and moves 16 links to them or to the end of the seerah. Nothing is deleted and no
-- existing lesson changes id, so users' progress is kept. Safe to run again (moves become no-ops).
with n(module, code, ord, week, ar, en) as (values
  ('P02-M01', 'P02-M01-L12', 12, 12, 'سورة النبأ والبعث', 'Surah An-Naba and the Resurrection'),
  ('P02-M01', 'P02-M01-L13', 13, 13, 'قصة آدم في سورة طه', 'The Story of Adam in Surah Ta-Ha'),
  ('P02-M01', 'P02-M01-L14', 14, 14, 'سور مدنية: مستوى متقدم (التوبة والنور)', 'Madinan Surahs: Advanced (At-Tawbah and An-Nur)'),
  ('P03-M01', 'P03-M01-L05', 5, 4, 'رمضان وليلة القدر', 'Ramadan and Laylat al-Qadr'),
  ('P06-M02', 'P06-M02-L05', 5, 7, 'القرآن: نقله والشبهات حوله', 'The Qur''an: Its Transmission and Answering Doubts')
)
insert into public.lessons (module_id, code, slug, title, display_order, status, suggested_week)
select m.id, n.code, lower(n.code), jsonb_build_object('ar', n.ar, 'en', n.en), n.ord, 'published', n.week
from n join public.modules m on m.code = n.module
on conflict (code) do nothing;

with mv(vid, src, dst, ord) as (values
  ('5ylsZmGHtSU', 'P02-M01-L01', 'P02-M01-L12', 1),
  ('lVHEQIMJi1U', 'P02-M01-L01', 'P02-M01-L12', 2),
  ('l1Z4YGfOKdA', 'P02-M01-L01', 'P02-M01-L13', 1),
  ('0BdXpeTyJT8', 'P02-M01-L01', 'P02-M01-L14', 1),
  ('qe4QqpJgF_U', 'P02-M01-L01', 'P02-M01-L14', 2),
  ('XfcCEEUaOxs', 'P02-M01-L01', 'P02-M01-L14', 3),
  ('iTXhqCP2-f0', 'P02-M01-L01', 'P02-M01-L14', 4),
  ('qQTNbtM-tuU', 'P02-M01-L01', 'P02-M01-L14', 5),
  ('GZjxJxIpl1c', 'P02-M01-L01', 'P02-M01-L14', 6),
  ('7jTBtrcGcJ0', 'P03-M01-L04', 'P03-M01-L05', 1),
  ('VdOjrO26uok', 'P03-M01-L04', 'P03-M01-L05', 2),
  ('IFAlngPvd6o', 'P03-M01-L04', 'P03-M01-L05', 3),
  ('bpC3fFwx_iM', 'P06-M02-L03', 'P06-M02-L05', 1),
  ('A-hvYrUjMmk', 'P06-M02-L03', 'P06-M02-L05', 2),
  ('xa_4brCzCiU', 'P06-M02-L03', 'P06-M02-L05', 3),
  ('ozan0S7FjgQ', 'P06-M03-L02', 'P02-M04-L08', 29)
)
update public.lesson_resources lr
set lesson_id = d.id, display_order = mv.ord, suggested_week = d.suggested_week
from mv
join public.lessons s on s.code = mv.src
join public.lessons d on d.code = mv.dst
join public.resources r on r.external_key = 'yt:' || mv.vid
where lr.lesson_id = s.id and lr.resource_id = r.id;

-- Suggested duration = total minutes of the core videos (same rule as build_content_map.py).
-- 040 added core videos without refreshing it, so refresh every lesson 040 or this file touched.
update public.lessons l
set estimated_effort_minutes = q.core
from (
  select lr.lesson_id, sum(r.duration_minutes)::int as core
  from public.lesson_resources lr
  join public.resources r on r.id = lr.resource_id
  where lr.importance = 'core'
  group by lr.lesson_id
  having sum(r.duration_minutes) > 0
) q
where q.lesson_id = l.id
  and l.estimated_effort_minutes is distinct from q.core
  and exists (select 1 from public.lesson_resources x
              where x.lesson_id = l.id and x.link_confidence like '%مراجعة 24 ديسمبر 2026%');
