-- New lesson P04-M03-L07 at the end of the habits module: the Atomic Habits series, 4 new videos and part 2 moved from P04-M03-L06.
-- Written by hand on the pattern of 068. Safe to run twice.
select public._load_content_map($plan${"lessons":[{"code":"P04-M03-L07","module":"P04-M03","display_order":7,"slug":"p04-m03-l07","title":{"ar":"العادات الذرية","en":"Atomic Habits"},"suggested_week":14}]}$plan$::jsonb);
with t as (select string_to_array(x,'¦') a from regexp_split_to_table($d$ULZ5RypImrQ¦P04-M03-L07¦1¦sfgs¦17¦فيديو¦دوباميكافين Dupamicaffeine¦علاقة عاداتك وقوة عقلك الباطن - كتاب العادات الذرية - الجزء الاول - دوباميكافين¦مدخل للسلسلة: العادة إشارة وسلوك ومكافأة، وكتير من تصرفاتنا بتحصل تلقائي من غير ما ننتبه.¦مدخل السلسلة.
Q4vgvfiUZ2s¦P04-M03-L07¦3¦cags¦29¦فيديو¦دوباميكافين Dupamicaffeine¦ما لا تراه اعيننا وتبصره عقولنا - العادات الذرية - الجزء الثالث - دوباميكافين¦التحسينات الصغيرة بتتراكم، والعادة بتبدأ بإشارة: نوضّح إشارة العادة الكويسة ونخفي إشارة السيئة. ~M يقفل إشعارات تطبيق واحد بيشتته، ويقارن وقت استخدامه بعد أسبوع.¦إشارات العادة.
KRHsybuspog¦P04-M03-L07¦4¦cags¦26¦فيديو¦دوباميكافين Dupamicaffeine¦الحياة المريحة ليست جميلة كما تظن - العادات الذرية - الجزء الرابع - دوباميكافين¦محتوى توعوي، مش بديل عن الدكتور.~~العقل بيميل للأسهل، فنسهّل العادة الكويسة ونصعّب اللي عايزين نسيبها. ~M يخلي عادة كويسة أسهل بخطوة واحدة، وعادة مزعجة أصعب بخطوة واحدة.¦تسهيل العادة أو تصعيبها.
ihyF1ywtntU¦P04-M03-L07¦5¦cugs¦43¦فيديو¦دوباميكافين Dupamicaffeine¦انت ضحية تجربة تعديل السلوك الانساني - العادات الذرية - الجزء الاخير - دوباميكافين¦المكافأة بتثبّت العادة، والمنصات بتستخدم المكافأة العشوائية عشان نفضل نتصفح، والعادات الكويسة عائدها بيتأخر. ~M يربط عادة عائدها متأخر بمكافأة صغيرة فورية بعدها.¦دور المكافأة في العادة.$d$,'\n') x),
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
update public.lesson_resources lr set lesson_id = n.id, display_order = 2, suggested_week = n.suggested_week
from public.lessons o, public.lessons n, public.resources r
where o.code = 'P04-M03-L06' and n.code = 'P04-M03-L07' and r.youtube_video_id = '36f5K7Bx7HE' and lr.lesson_id = o.id and lr.resource_id = r.id;
update public.lessons set status = 'published' where code = 'P04-M03-L07';
-- Suggested duration = the minutes of the core videos.
update public.lessons l set estimated_effort_minutes = s.mins
from (select lr.lesson_id, sum(r.duration_minutes) mins from public.lesson_resources lr
      join public.resources r on r.id = lr.resource_id where lr.importance = 'core' group by 1) s
where s.lesson_id = l.id and l.code in ('P04-M03-L06','P04-M03-L07');
