-- Splits three crowded lessons (owner's approval, 2026-12-24). Existing lessons keep their code and id,
-- so users' progress is kept. Runs once: does nothing if the new lessons already exist.
do $$
begin
  if exists (select 1 from public.lessons where code = 'P02-M04-L15') then return; end if;

  -- Make room. Two steps because (module_id, display_order) is unique.
  update public.lessons set display_order = display_order + 100
  where code in ('P04-M01-L03','P04-M01-L04','P04-M01-L05','P04-M01-L06','P04-M02-L02',
                 'P02-M04-L09','P02-M04-L10','P02-M04-L11','P02-M04-L12','P02-M04-L13','P02-M04-L14');
  update public.lessons set display_order = display_order - case when code like 'P02-M04-%' then 98 else 99 end
  where display_order > 100;

  -- The seerah module has one lesson a week, so the prophets' lessons move two weeks on.
  update public.lessons set suggested_week = suggested_week + 2
  where code between 'P02-M04-L09' and 'P02-M04-L14';
  update public.lesson_resources lr set suggested_week = lr.suggested_week + 2
  from public.lessons l
  where l.id = lr.lesson_id and l.code between 'P02-M04-L09' and 'P02-M04-L14';

  insert into public.lessons (module_id, code, slug, title, display_order, status, suggested_week, estimated_effort_minutes)
  select m.id, n.code, lower(n.code), jsonb_build_object('ar', n.ar, 'en', n.en), n.ord, 'published', n.week, n.mins
  from (values
    ('P04-M01', 'P04-M01-L07', 3, 2, 31, 'شدة المشاعر وتخفيفها', 'The Intensity of Emotions and Easing It'),
    ('P02-M04', 'P02-M04-L15', 9, 9, 33, 'السيرة متسلسلة (8): غزوة خيبر', 'Seerah in Sequence (8): The Battle of Khaybar'),
    ('P02-M04', 'P02-M04-L16', 10, 10, 44, 'السيرة متسلسلة (9): من فتح مكة إلى الوفاة', 'Seerah in Sequence (9): From the Conquest of Makkah to His Passing'),
    ('P04-M02', 'P04-M02-L03', 2, 9, 146, 'التحرر من الماضي (2): الخزي وتكرار الجراح', 'Freeing Yourself from the Past (2): Shame and Repeated Wounds')
  ) n(module, code, ord, week, mins, ar, en)
  join public.modules m on m.code = n.module;

  update public.lessons set estimated_effort_minutes = 107,
    title = jsonb_build_object('ar', 'فهم المشاعر وأسماؤها', 'en', 'Understanding and Naming Emotions')
  where code = 'P04-M01-L02';
  update public.lessons set
    title = jsonb_build_object('ar', 'التحرر من الماضي (1): الألم القديم', 'en', 'Freeing Yourself from the Past (1): Old Pain')
  where code = 'P04-M02-L01';
  -- Khaybar (7 AH) sits between Hudaybiyyah (6 AH) and the conquest of Makkah (8 AH).
  -- L08 and L16 have no core video, so their duration is that of the main series' episodes.
  update public.lessons set estimated_effort_minutes = 37,
    title = jsonb_build_object('ar', 'السيرة متسلسلة (7): من حادثة الإفك إلى صلح الحديبية',
                               'en', 'Seerah in Sequence (7): From the Slander Incident to the Treaty of Hudaybiyyah')
  where code = 'P02-M04-L08';

  update public.lesson_resources lr
  set lesson_id = d.id, suggested_week = d.suggested_week
  from (values
    ('HSQGNQbEScI', 'P04-M01-L02', 'P04-M01-L07'),
    ('zKKRJWN46Dw', 'P04-M01-L02', 'P04-M01-L07'),
    ('gg1Xl8RTrP8', 'P04-M01-L02', 'P04-M01-L07'),
    ('xYvg6Kj6Jzw', 'P02-M04-L08', 'P02-M04-L15'),
    ('LGi89bSvMhA', 'P02-M04-L08', 'P02-M04-L15'),
    ('VLHxTpmDvvk', 'P02-M04-L08', 'P02-M04-L15'),
    ('3MF0xKJ2DWo', 'P02-M04-L08', 'P02-M04-L15'),
    ('5ryMz1imPXU', 'P02-M04-L08', 'P02-M04-L16'),
    ('ozan0S7FjgQ', 'P02-M04-L08', 'P02-M04-L16'),
    ('0gNbbcota-4', 'P02-M04-L08', 'P02-M04-L16'),
    ('5uzK4DpUOZU', 'P04-M02-L01', 'P04-M02-L03'),
    ('0BcsLkEoQKc', 'P04-M02-L01', 'P04-M02-L03'),
    ('EF0BJArQCVE', 'P04-M02-L01', 'P04-M02-L03'),
    ('iXxEQdTIGI0', 'P04-M02-L01', 'P04-M02-L03')
  ) mv(vid, src, dst)
  join public.lessons s on s.code = mv.src
  join public.lessons d on d.code = mv.dst
  join public.resources r on r.external_key = 'yt:' || mv.vid
  where lr.lesson_id = s.id and lr.resource_id = r.id;

  -- Order of events inside the two seerah lessons.
  update public.lesson_resources lr set display_order = o.ord
  from (values ('MJew12Jeuec', 'P02-M04-L08', 11), ('2XJ1102-9rg', 'P02-M04-L08', 12), ('-Jjy9WNvk4I', 'P02-M04-L08', 13),
               ('5ryMz1imPXU', 'P02-M04-L16', 11), ('ozan0S7FjgQ', 'P02-M04-L16', 12), ('0gNbbcota-4', 'P02-M04-L16', 13)
  ) o(vid, code, ord)
  join public.lessons l on l.code = o.code
  join public.resources r on r.external_key = 'yt:' || o.vid
  where lr.lesson_id = l.id and lr.resource_id = r.id;
end $$;
