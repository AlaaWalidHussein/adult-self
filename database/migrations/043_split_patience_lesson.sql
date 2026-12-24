-- Splits «الصبر والرضا» (P03-M02-L03) into four lessons (owner's request, 2026-12-24). The lesson keeps its
-- code and id. Runs once: does nothing if the new lessons already exist.
do $$
begin
  if exists (select 1 from public.lessons where code = 'P03-M02-L07') then return; end if;

  -- Make room. Two steps because (module_id, display_order) is unique.
  update public.lessons set display_order = display_order + 100 where code in ('P03-M02-L04', 'P03-M02-L05', 'P03-M02-L06');
  update public.lessons set display_order = display_order - 97 where code in ('P03-M02-L04', 'P03-M02-L05', 'P03-M02-L06');

  -- Patience now takes two weeks, so the rest of the pillar moves one week on.
  update public.lesson_resources lr set suggested_week = lr.suggested_week + 1
  from public.lessons l
  where l.id = lr.lesson_id and (l.code in ('P03-M02-L04', 'P03-M02-L05', 'P03-M02-L06') or l.code like 'P03-M03-%');
  update public.lessons set suggested_week = suggested_week + 1
  where code in ('P03-M02-L04', 'P03-M02-L05', 'P03-M02-L06') or code like 'P03-M03-%';

  insert into public.lessons (module_id, code, slug, title, display_order, status, suggested_week, estimated_effort_minutes)
  select m.id, n.code, lower(n.code), jsonb_build_object('ar', n.ar, 'en', n.en), n.ord, 'published', n.week, n.mins
  from (values
    ('P03-M02-L07', 4, 6, 75, 'الصبر في القرآن', 'Patience in the Qur''an'),
    ('P03-M02-L08', 5, 7, 28, 'الصبر عند المصيبة والأذى', 'Patience in Calamity and Harm'),
    ('P03-M02-L09', 6, 7, 98, 'الرضا والسكينة وقت البلاء', 'Contentment and Serenity in Hardship')
  ) n(code, ord, week, mins, ar, en)
  join public.modules m on m.code = 'P03-M02';

  update public.lessons set estimated_effort_minutes = 52,
    title = jsonb_build_object('ar', 'الصبر: معناه وأنواعه', 'en', 'Patience: Its Meaning and Types')
  where code = 'P03-M02-L03';

  update public.lesson_resources lr
  set lesson_id = d.id, suggested_week = d.suggested_week
  from (values
    ('yt:V5mT1o5Rj5E', 'P03-M02-L07'),
    ('yt:wSZ8FOWTfhs', 'P03-M02-L07'),
    ('yt:A9f1fjkRkdA', 'P03-M02-L08'),
    ('yt:LBvdi43kRQU', 'P03-M02-L08'),
    ('yt:vkcmpQoaHM0', 'P03-M02-L09'),
    ('url:https://www.youtube.com/watch?v=jLUjdpHcssY&t=1500s', 'P03-M02-L09'),
    ('url:https://www.youtube.com/watch?v=Sl9ANJxMSoA&t=780s', 'P03-M02-L09')
  ) mv(key, dst)
  join public.lessons s on s.code = 'P03-M02-L03'
  join public.lessons d on d.code = mv.dst
  join public.resources r on r.external_key = mv.key
  where lr.lesson_id = s.id and lr.resource_id = r.id;
end $$;
