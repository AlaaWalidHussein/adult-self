-- The last 5 approved videos, in existing lessons (2 core, 3 supplementary). Later items of two lessons move down one place.
-- Written by hand on the pattern of 071. Safe to run twice.
with t as (select string_to_array(x,'¦') a from regexp_split_to_table($d$bOr-QcW3VfQ¦P04-M02-L02¦16¦cup4¦108¦بودكاست¦مُنعم - Moneim¦عن الاكتئاب و التعافي و اصلاح العلاقة مع النفس | د.محمد ابراهيم | بودكاست عقلية ١¦⚠️ المحتوى ده للتزكية والدعم الإيماني، ومش بديل عن الطبيب أو العلاج النفسي. التعب النفسي مش دليل على ضعف الإيمان.~~طبيب نفسي بيشرح الفرق بين الحزن الطبيعي والاكتئاب، وإمتى نطلب مساعدة، وإن التعافي فيه طلوع ونزول. ~M علامة واحدة تخليك تطلب مساعدة مختص، ومين هتكلمه.¦الفرق بين الحزن والاكتئاب.
dyjNJ5qrF84¦P09-M01-L06¦1¦cugs¦36¦فيديو¦دوباميكافين Dupamicaffeine¦علم نفس المال - كتاب سايكولوجية المال - الجزء الأول - دوباميكافين¦مقدمة كتاب «سيكولوجية المال»: قراراتنا المالية بتتأثر بتجاربنا وسلوكنا، مش بالمعلومات بس. ~M تجربة قديمة لسه بتأثر على طريقة صرفك.¦بداية السلسلة.
CoAU8fq3vss¦P02-M05-L04¦2¦suis¦64¦محاضرة¦Alaa Hamed - علاء حامد¦011- كيف نصحح إيماننا بأسماء الله وصفاته_(شرح كتاب أصول الإيمان)¦قواعد الإيمان بأسماء الله وصفاته: نثبت ما ثبت في القرآن والسنة من غير تشبيه ولا تعطيل، ونسيب الكيفية لله. مناسب للي عنده أساس في الموضوع.¦قواعد الإيمان بالأسماء والصفات.
-xmNI_2gEuk¦P05-M03-L07¦4¦saps¦28¦فيديو¦دوباميكافين Dupamicaffeine¦التعامل الافضل مع الخلافات بين الذكر والانثى - كتاب ذكور من المريخ وإناث من الزهرة - دوباميكافين¦فروق عامة، مش قاعدة على كل راجل أو كل ست.~~من كتاب جون غراي: اختلاف طرق التعامل مع الضغط بين الصمت والفضفضة، وإزاي نسمع وندي مساحة. والقوامة هنا رعاية ودعم، مش سيطرة.¦الخلاف بين الزوجين.
vZZDe_BHt8g¦P09-M01-L03¦16¦sug4¦204¦بودكاست¦دروس أونلاين¦تجارة الدين مع أمير منير | بودكاست دروس¦حوار عن كسب المال لصاحب الرسالة، واستقلال رزقه عن دعوته، وإن النجاح المالي مش عكس الالتزام.¦المال وصاحب الرسالة.$d$,'\n') x),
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
update public.lesson_resources lr set display_order = v.n
from (values ('P09-M01-L06','yt:y75HEEClhTQ',2),('P09-M01-L06','yt:lrsHDjVu0tg',3),('P09-M01-L06','yt:BhzfAQZbKJU',4),('P09-M01-L06','yt:ow0hz2vkM-Q',5),('P09-M01-L06','yt:e7p1F9wnz1Y',6),('P09-M01-L06','book:51f2d23469',7),('P02-M05-L04','yt:lwKWWGk98PA',3)) v(code, key, n)
join public.resources r on r.external_key = v.key
join public.lessons l on l.code = v.code
where lr.lesson_id = l.id and lr.resource_id = r.id;
-- Suggested duration = the minutes of the core videos.
update public.lessons l set estimated_effort_minutes = s.mins
from (select lr.lesson_id, sum(r.duration_minutes) mins from public.lesson_resources lr
      join public.resources r on r.id = lr.resource_id where lr.importance = 'core' group by 1) s
where s.lesson_id = l.id and l.code in ('P04-M02-L02','P09-M01-L06');
