-- Two approved videos (P06-M04-L02 core, P09-M02-L02 supplementary), and one level change in P01-M03-L04.
-- Written by hand on the pattern of 064. Safe to run twice.
with t as (select string_to_array(x,'¦') a from regexp_split_to_table($d$YFY9H5TxK0Y¦P06-M04-L02¦13¦cag4¦7¦فيديو¦علم مباشر¦احم نفسك - الأخبار الكاذبة | حلقة ١٤ الموسم ٢¦دليل عملي للتحقق قبل ما نصدّق أو ننشر: مصدر الخبر، ورابط الموقع ولغته، ومواقع تدقيق الأخبار، والبحث العكسي عن الصور والفيديوهات. ~M ياخد خبر واحد وصله، ويتأكد من مصدره وصورته قبل ما يشاركه.¦خطوات تحقق عملية قبل المشاركة.
-O6EDI22Uhk¦P09-M02-L02¦14¦sug4¦18¦فيديو¦شرح خالد - Shar7Khaled¦شرح علم التغذية كله في 18 دقيقة... بدون فلسفة ولا كلام فارغ¦معلومات عامة، مش بديل عن دكتور أو أخصائي تغذية.~~إزاي الجسم بيهضم الأكل ويستخدمه، ودور البروتين والدهون والكربوهيدرات والألياف، وأربع قواعد عملية: أكل أقرب للطبيعي، وبروتين كافي، وتوازن حسب النشاط، وتحاليل قبل المكملات.¦صورة عامة عن التغذية.$d$,'\n') x),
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
update public.lesson_resources lr set importance = 'supplementary', resource_role = 'supplementary'
from public.lessons l, public.resources r
where lr.lesson_id = l.id and lr.resource_id = r.id and l.code = 'P01-M03-L04' and r.youtube_video_id = 'Xb0sppOx1j0';
-- Suggested duration = the minutes of the core videos.
update public.lessons l set estimated_effort_minutes = s.mins
from (select lr.lesson_id, sum(r.duration_minutes) mins from public.lesson_resources lr
      join public.resources r on r.id = lr.resource_id where lr.importance = 'core' group by 1) s
where s.lesson_id = l.id and l.code in ('P01-M03-L04','P06-M04-L02');
