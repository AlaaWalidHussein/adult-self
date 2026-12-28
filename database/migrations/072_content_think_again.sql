-- New lesson P04-M06-L05 at the end of the decisions module: the Think Again series, 2 new videos and part 1 moved from P04-M06-L02 as core.
-- Written by hand on the pattern of 070. Safe to run twice.
select public._load_content_map($plan${"lessons":[{"code":"P04-M06-L05","module":"P04-M06","display_order":5,"slug":"p04-m06-l05","title":{"ar":"أعد التفكير","en":"Think Again"},"suggested_week":20}]}$plan$::jsonb);
with t as (select string_to_array(x,'¦') a from regexp_split_to_table($d$RXD_eqHuzY8¦P04-M06-L05¦2¦cugs¦38¦فيديو¦دوباميكافين Dupamicaffeine¦لا تقع في فخ الثقة - أعد التفكير - الجزء الثاني - دوباميكافين¦إزاي نراجع آراءنا الشخصية بعقلية اللي بيدوّر على الدليل، مش اللي بيهاجم أو بيدافع أو بيدوّر على مؤيدين. الكلام عن الآراء، مش عن العقيدة. ~M يختار رأي واحد متمسك بيه، ويكتب إيه الدليل اللي ممكن يغيّره.¦مراجعة الرأي بالدليل.
imQ4JrOUsyE¦P04-M06-L05¦3¦crgs¦29¦فيديو¦دوباميكافين Dupamicaffeine¦العلم البسيط خطر للغاية - أعد التفكير - الجزء الاخير - دوباميكافين¦المعرفة القليلة ممكن تدي ثقة زايدة، والتعلم الحقيقي بيزوّد التواضع، ورأينا مش هو هويتنا. الكلام عن الآراء، مش عن العقيدة. ~M يراجع مصدر معلومة واحدة قبل ما يشاركها.¦التواضع مع العلم.$d$,'\n') x),
r as (select a, case left(a[4],1) when 'c' then 'core' when 'e' then 'enrichment' else 'supplementary' end imp,
 case substr(a[4],2,1) when 'f' then 'foundation' when 'u' then 'understanding' when 'a' then 'application' else 'reflection' end rol,
 case substr(a[4],3,1) when 'i' then 'islamic' when 'p' then 'psychological' when 's' then 'scientific' else 'general' end dom,
 case right(a[4],1) when 's' then 'مقبول: سلسلة' else 'مقبول: دفعة 4' end conf,
 replace(replace(a[9],'~M','المخرج:'),'~~',E'\n') s from t)
select public._load_content_map(jsonb_build_object(
 'videos',(select jsonb_agg(v) from (select distinct on (a[1]) jsonb_build_object('key','yt:'||a[1],'type','video','video_id',a[1],'url','https://www.youtube.com/watch?v='||a[1],'title',a[8],'channel',a[7],'minutes',a[5]::int,'format',a[6],'language','ar','domain',dom) v from r) d),
 'lessons',(select jsonb_agg(j) from (select jsonb_build_object('code',l.code,'module',m.code,'display_order',l.display_order,'slug',l.slug,'title',l.title,'suggested_week',l.suggested_week,
   'videos',jsonb_agg(jsonb_build_object('key','yt:'||a[1],'display_order',a[3]::int,'learning_role',rol,'importance',imp,'resource_role',case imp when 'core' then 'core' else 'supplementary' end,'suggested_week',l.suggested_week,'summary',s,'why_selected',a[10],'link_confidence',conf))) j
   from r join public.lessons l on l.code=a[2] join public.modules m on m.id=l.module_id group by l.id,m.code) q)));
update public.lesson_resources lr set lesson_id = n.id, display_order = 1, suggested_week = n.suggested_week, importance = 'core', resource_role = 'core',
  lesson_notes = jsonb_set(lr.lesson_notes, '{ar}', to_jsonb((lr.lesson_notes->>'ar') || ' المخرج: يكتب عادة أو فكرة قديمة لسه ماشي عليها، ويسأل: لسه نافعة؟'))
from public.lessons o, public.lessons n, public.resources r
where o.code = 'P04-M06-L02' and n.code = 'P04-M06-L05' and r.youtube_video_id = 'v_q_RRLfMVQ' and lr.lesson_id = o.id and lr.resource_id = r.id;
update public.lessons set status = 'published' where code = 'P04-M06-L05';
-- Suggested duration = the minutes of the core videos.
update public.lessons l set estimated_effort_minutes = s.mins
from (select lr.lesson_id, sum(r.duration_minutes) mins from public.lesson_resources lr
      join public.resources r on r.id = lr.resource_id where lr.importance = 'core' group by 1) s
where s.lesson_id = l.id and l.code in ('P04-M06-L02','P04-M06-L05');
