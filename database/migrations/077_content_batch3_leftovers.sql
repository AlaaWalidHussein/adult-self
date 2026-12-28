-- The last 7 approved videos of review batch 3, at the end of existing lessons (4 core, 3 supplementary).
-- Written by hand on the pattern of 071. Safe to run twice.
with t as (select string_to_array(x,'¦') a from regexp_split_to_table($d$BfzuyCzXbt4¦P04-M06-L03¦5¦cai3¦16¦فيديو¦شريف علي¦٣٠- الاستخارة | قريب مجيب | رمضان ١٤٤٣ هـ¦معاني دعاء الاستخارة، وثمرتها رضا وسكينة حتى لو النتيجة جت غير اللي اتمنيته. ~M قرار قدامك تستخير فيه وتاخد بأسبابه.¦الاستخارة مع الأخذ بالأسباب.
X8Fen9xM9NM¦P04-M01-L11¦3¦cai3¦19¦فيديو¦شريف علي¦٦- الغضب - مكارم - الحلقة السادسة - شريف علي¦آثار الغضب وعلاجه بخطوات عملية زي الاستعاذة والوضوء وتغيير الوضع، ومن غير قرارات وقت الغضب. ~M خطوة واحدة تعملها أول ما تحس بالغضب.¦خطوات عملية وقت الغضب.
sN9c0a0QWZY¦P04-M01-L11¦4¦cai3¦16¦فيديو¦شريف علي¦٥- الحلم - مكارم - الحلقة الخامسة - شريف علي¦الحلم من هدي النبي ﷺ، وإزاي يُكتسب بالتدرج ومجاهدة النفس. ~M موقف متكرر بيستفزك، ورد أهدى تتدرب عليه.¦الحلم بالتدرج.
o0ujS7-pQNs¦P05-M03-L01¦17¦cai3¦20¦فيديو¦شريف علي¦١١- البر - مكارم - الحلقة الحادية عشرة - شريف علي¦منزلة بر الوالدين، ونصايح عملية لصحبتهم في الكبر وبعد الوفاة. ~M فعل بر واحد تعمله الأسبوع ده.¦نصايح عملية للبر.
vSeFFx5EfmI¦P04-M01-L08¦8¦srp3¦16¦فيديو¦أخضر¦هل تعرف نفسك؟ 🤔 خطوات اكتشاف الذات مع عبد الله العلاوي - البوصلة #أخضر¦خطوات لاكتشاف الذات: تأمل وتدوين وسؤال الناس. اختبارات الشخصية هنا أداة للتأمل، مش مقياس معتمد.¦خطوات لاكتشاف الذات.
fnPRsh_UWfw¦P09-M03-L03¦14¦sag3¦15¦فيديو¦عبدالله العلاوي¦كيف تسوي أقوى سيرة ذاتية؟¦سيرة ذاتية مخصصة لكل جهة، وحضور رقمي مرتب، وأخطاء شائعة تتجنبها.¦سيرة ذاتية أقوى.
36fQTDEj-Rg¦P04-M06-L02¦6¦sug3¦13¦فيديو¦أخضر¦علم اتخاذ القرارات - كتاب: لا تثق بحدسك #أخضر¦دي إحصائيات عن اللي بيحصل، مش معيار لاختيار شريك الحياة.~~من كتاب «لا تثق بحدسك»: إزاي البيانات بتساعدنا في القرارات بدل الاعتماد على الحدس لوحده.¦البيانات في القرار.$d$,'\n') x),
r as (select a, case left(a[4],1) when 'c' then 'core' when 'e' then 'enrichment' else 'supplementary' end imp,
 case substr(a[4],2,1) when 'f' then 'foundation' when 'u' then 'understanding' when 'a' then 'application' else 'reflection' end rol,
 case substr(a[4],3,1) when 'i' then 'islamic' when 'p' then 'psychological' when 's' then 'scientific' else 'general' end dom,
 case right(a[4],1) when 's' then 'مقبول: سلسلة' when '3' then 'مقبول: دفعة 3' else 'مقبول: دفعة 4' end conf,
 replace(replace(a[9],'~M','المخرج:'),'~~',E'\n') s from t)
select public._load_content_map(jsonb_build_object(
 'videos',(select jsonb_agg(v) from (select distinct on (a[1]) jsonb_build_object('key','yt:'||a[1],'type','video','video_id',a[1],'url','https://www.youtube.com/watch?v='||a[1],'title',a[8],'channel',a[7],'minutes',a[5]::int,'format',a[6],'language','ar','domain',dom) v from r) d),
 'lessons',(select jsonb_agg(j) from (select jsonb_build_object('code',l.code,'module',m.code,'display_order',l.display_order,'slug',l.slug,'title',l.title,'suggested_week',l.suggested_week,
   'videos',jsonb_agg(jsonb_build_object('key','yt:'||a[1],'display_order',a[3]::int,'learning_role',rol,'importance',imp,'resource_role',case imp when 'core' then 'core' else 'supplementary' end,'suggested_week',l.suggested_week,'summary',s,'why_selected',a[10],'link_confidence',conf))) j
   from r join public.lessons l on l.code=a[2] join public.modules m on m.id=l.module_id group by l.id,m.code) q)));
-- Suggested duration = the minutes of the core videos.
update public.lessons l set estimated_effort_minutes = s.mins
from (select lr.lesson_id, sum(r.duration_minutes) mins from public.lesson_resources lr
      join public.resources r on r.id = lr.resource_id where lr.importance = 'core' group by 1) s
where s.lesson_id = l.id and l.code in ('P04-M01-L11','P04-M06-L03','P05-M03-L01');
