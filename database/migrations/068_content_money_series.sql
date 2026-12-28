-- New lesson P09-M01-L06 at the end of the money module: parts 2 to 6 of the Psychology of Money series, all approved as core.
-- Written by hand on the pattern of 066. Safe to run twice.
select public._load_content_map($plan${"lessons":[{"code":"P09-M01-L06","module":"P09-M01","display_order":6,"slug":"p09-m01-l06","title":{"ar":"سيكولوجية المال","en":"The Psychology of Money"},"suggested_week":4}]}$plan$::jsonb);
with t as (select string_to_array(x,'¦') a from regexp_split_to_table($d$y75HEEClhTQ¦P09-M01-L06¦1¦cugs¦29¦ملخص كتاب¦دوباميكافين Dupamicaffeine¦هل الحظ هو سبب الثراء؟ - كتاب سايكولوجية المال - الجزء الثاني - دوباميكافين¦الحظ والمخاطرة ماشيين مع بعض جنب الجهد، والقرار المدروس ممكن يخسر من غير ما يكون غلط. ~M يراجع قرار مالي واحد خده، ويفصل بين جودة القرار ونتيجته.¦الحظ والمخاطرة في القرار المالي.
lrsHDjVu0tg¦P09-M01-L06¦2¦cags¦35¦ملخص كتاب¦دوباميكافين Dupamicaffeine¦توقف عن إنفاق أموالك بسرعة - كتاب سيكولوجية المال - الجزء الثالث - دوباميكافين¦المحافظة على المال غير الحصول عليه: ضبط المصاريف قبل زيادة الدخل، والبعد عن التقسيط للمظاهر، ومهارة الاكتفاء. ~M يحدد مصروف واحد بيتسرب من غير فايدة، ويوقفه أسبوع.¦المحافظة على المال مهارة.
BhzfAQZbKJU¦P09-M01-L06¦3¦cugs¦27¦ملخص كتاب¦دوباميكافين Dupamicaffeine¦عنوان الطريق: اخرس وانتظر - كتاب سيكولوجية المال - الجزء الرابع - دوباميكافين¦معلومة اقتصادية، مش فتوى ولا نصيحة استثمار.~~دور الوقت والصبر في نمو المال، وليه اللي بيتبقى من الدخل أهم من حجم الدخل نفسه. ~M يحسب اللي بيتبقى من دخله في الشهر، حتى لو قليل.¦الوقت والصبر في المال.
ow0hz2vkM-Q¦P09-M01-L06¦4¦crgs¦42¦ملخص كتاب¦دوباميكافين Dupamicaffeine¦الخسارة ليست فشل بل نمو - سيكولوجية المال - الجزء الخامس - دوباميكافين¦الخسارة تعثر طبيعي، وبتبقى نمو لو اتعلمنا منها، وقرارات قليلة صح ممكن تعمل معظم الفرق. ~M يكتب خسارة واحدة عدّت عليه، والدرس اللي طلع بيه منها.¦التعلم من الخسارة.
e7p1F9wnz1Y¦P09-M01-L06¦5¦crgs¦36¦ملخص كتاب¦دوباميكافين Dupamicaffeine¦لا تنفق أموالك لتريهم أن لديك أموال - سيكولوجية المال - الجزء السادس والأخير - دوباميكافين¦معلومة اقتصادية، مش فتوى ولا نصيحة استثمار.~~الفرق بين مظاهر الغنى والثراء الحقيقي: المال بيدّي خيارات وأمان وتحكم في الوقت، مش إعجاب الناس. ~M يراجع حاجة واحدة ناوي يشتريها، ويسأل نفسه: محتاجها ولا عشان الناس؟¦المال أمان مش مظاهر.$d$,'\n') x),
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
update public.lessons set status = 'published' where code = 'P09-M01-L06';
-- Suggested duration = the minutes of the core videos.
update public.lessons l set estimated_effort_minutes = s.mins
from (select lr.lesson_id, sum(r.duration_minutes) mins from public.lesson_resources lr
      join public.resources r on r.id = lr.resource_id where lr.importance = 'core' group by 1) s
where s.lesson_id = l.id and l.code = 'P09-M01-L06';
