-- Two importance changes after the lesson splits (042).
update public.lesson_resources lr set importance = v.imp, resource_role = v.imp::public.resource_role
from (values
  ('ozan0S7FjgQ', 'P02-M04-L16', 'supplementary'), -- shows before the Prophet's passing
  ('5uzK4DpUOZU', 'P04-M02-L03', 'core')
) v(vid, code, imp)
join public.lessons l on l.code = v.code
join public.resources r on r.external_key = 'yt:' || v.vid
where lr.lesson_id = l.id and lr.resource_id = r.id;
update public.lessons set estimated_effort_minutes = 48 where code = 'P04-M02-L03';
