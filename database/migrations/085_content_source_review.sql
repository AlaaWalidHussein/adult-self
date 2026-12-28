-- 14 videos from the source review: new lesson P04-M02-L04 (3 videos) and 11 in existing lessons; 4 core, 10 supplementary.
-- Written by hand on the pattern of 068. Safe to run twice.
select public._load_content_map($plan${"lessons":[{"code":"P04-M02-L04","module":"P04-M02","display_order":4,"slug":"p04-m02-l04","title":{"ar":"أبي الذي أكره: التعافي من أثر التربية","en":"The Father I Hate: Healing from How We Were Raised"},"suggested_week":13}]}$plan$::jsonb);
with t as (select string_to_array(x,'¦') a from regexp_split_to_table($d$CQVjzg-2yIk¦P04-M02-L04¦1¦cup4¦89¦حوار¦عماد رشاد عثمان¦مناقشة كتاب أبي الذي أكره (1) مع الإعلامية مرام بدران¦المحتوى ده لفهم الأنماط والتعافي، مش لتشخيص الأهل أو الحكم عليهم. والحدود مش عكس البر.~~الفرق بين خطأ الأهل العابر والإساءة المتكررة، وأثر الحب المشروط، وإزاي نستوعب الغضب القديم. فيه أمثلة لعقاب بدني قاسي للأطفال. ~M يفرّق بين الغلطة العابرة والنمط المتكرر، ويسمّي شعور واحد لسه معاه.¦أثر التربية: خطأ عابر ولا نمط.
JkZ4jVc3Qo4¦P04-M02-L04¦2¦cup4¦107¦حوار¦عماد رشاد عثمان¦العلاقات والتعافي .. الجزء الثاني من مناقشة كتاب أبي الذي أكره¦المحتوى ده لفهم الأنماط والتعافي، مش لتشخيص الأهل أو الحكم عليهم. والحدود مش عكس البر.~~إزاي أثر النشأة بيظهر في علاقاتنا، والخوف من القرب، والتعافي من خلال علاقات آمنة. فيه كلام عن صورة الجسم. ~M يلاحظ موقف واحد بيبعد فيه خوفًا من القرب، ويحدد شخص آمن يكلمه.¦أثر النشأة في العلاقات.
Yzo0CcRHJEE¦P04-M02-L04¦3¦srp4¦115¦حوار¦عماد رشاد عثمان¦مناقشة كتاب أبي الذي أكره .. عن التعافي من تأثيرات النشأة¦المحتوى ده لفهم الأنماط والتعافي، مش لتشخيص الأهل أو الحكم عليهم. والحدود مش عكس البر.~~المشاعر المتناقضة تجاه الأهل، والصوت الناقد جوانا، والتعافي من غير ما نستنى اعتذار.¦التعافي من غير انتظار اعتذار.
zdHqUzsoT-g¦P01-M03-L03¦15¦sup4¦43¦فيديو¦H.T.T.U | Helmy tries to understand¦أزمة ربع العمر - quarter-life crisis¦الحيرة بعد التخرج بين 22 و28 سنة، وسؤال «أنا مين؟»، وإزاي تجرب وتتحرك رغم الخوف.¦الحيرة وسؤال الهوية في العشرينات.
zhnz8WzmhZY¦P04-M06-L02¦7¦cag4¦35¦فيديو¦H.T.T.U | Helmy tries to understand¦إزاي تحل مشكلة من جذورها، مش بس تسكّتها لفترة؟¦إزاي توصل لجذر المشكلة بنموذج جبل الجليد، وتسأل «وماذا بعد ذلك؟» قبل القرار. ~M يمسك مشكلة واحدة عنده، ويوصل لجذرها قبل ما يدوّر على حل.¦الوصول لجذر المشكلة قبل القرار.
JqNHY1YGy9w¦P06-M01-L04¦17¦cug4¦56¦فيديو¦H.T.T.U | Helmy tries to understand¦18 مغالطة منطقية بنقع فيها كل يوم من غير ما نحس¦18 مغالطة بنقابلها في النقاش والإعلام، وأربع أسئلة تفحص بيها أي رأي قبل ما تقتنع. ~M يطبّق الأسئلة الأربعة على رأي واحد قابله الأسبوع ده.¦المغالطات المنطقية في النقاش.
Vip0CnCXuns¦P09-M03-L02¦17¦sag4¦31¦فيديو¦Nour¦هي العيشة لوحدك صعبة؟ أنا عشت لوحدي في أمريكا ٧ سنين!! خليني احكيلك خلاصة التجربة (الجزء الأول)¦تجربة شخصية في الغربة: التخطيط المالي، واختيار السكن، والتعامل مع الوحدة.¦تجربة عملية في الغربة.
ZLT8L7aO1-s¦P01-M03-L06¦15¦sui4¦145¦بودكاست¦منارات - Manarat¦منارات بودكاست | هل أنا متدين ؟! | 01 د أحمد عبد المنعم مع م شريف علي¦الفرق بين الدين والتدين، وليه التدين رحلة بالتدريج مش كل حاجة مرة واحدة.¦التدين رحلة بالتدريج.
Gp6NWBmxrHg¦P03-M02-L13¦4¦sai4¦118¦بودكاست¦منارات - Manarat¦منارات بودكاست | كيف أصلح قلبي ؟! | 02 د أحمد جلال مع م شريف علي¦علامات مرض القلب وأسبابه، وخطوات إصلاحه بالدعاء والقرآن والعمل الصالح.¦خطوات إصلاح القلب.
zm3w2m2ylzs¦P03-M03-L04¦14¦sai4¦150¦بودكاست¦منارات - Manarat¦منارات بودكاست | كيف نثبت على طريق الله؟ ولماذا نسقط ؟! | 03 د أحمد سيف مع م شريف علي¦أسباب الثبات والفتور، وإزاي تبني ثوابت يومية قليلة ودايمة.¦الثبات بعد الفتور.
40k81W50J0U¦P03-M01-L06¦2¦sai4¦179¦بودكاست¦منارات - Manarat¦منارات بودكاست | المُشوِّق إلى القرآن | 04 الشيخ عمرو الشرقاوي مع م شريف علي¦إزاي تبني ورد قرآن ثابت بالتدريج، من غير استعجال للنتيجة.¦ورد قرآن ثابت.
FvGg5KFrT5U¦P02-M03-L01¦13¦sui4¦155¦بودكاست¦منارات - Manarat¦منارات بودكاست | 05 قواعد التعامل مع أسماء الله الحسنى | الشيخ عبد المنعم مطاوع مع م شريف علي¦قواعد فهم أسماء الله الحسنى، وإزاي ندعو ربنا ونعبده بيها.¦قواعد التعامل مع الأسماء الحسنى.
SQ_-uV3T1Eo¦P02-M02-L41¦20¦sui4¦168¦بودكاست¦منارات - Manarat¦منارات بودكاست | ما هي السُنة وما أثرها الإيماني والعملي؟ | 06 الشيخ عادل شوشة مع م شريف علي¦معنى السنة، ومحبة النبي ﷺ واتباعه، وأثر ده على القلب والأخلاق.¦اتباع السنة وأثره.
TEjneNEzMy4¦P08-M02-L02¦14¦sri4¦151¦بودكاست¦منارات - Manarat¦منارات بودكاست | علمتني الدعوة | 07 فضيلة الشيخ عبد المنعم مطاوع مع م شريف علي¦الإخلاص وتجديد النية، وآفات حب الشهرة عند اللي بيخدم دينه أو بيقود غيره.¦الإخلاص في القيادة.$d$,'\n') x),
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
update public.lessons set status = 'published' where code = 'P04-M02-L04';
-- Suggested duration = the minutes of the core videos.
update public.lessons l set estimated_effort_minutes = s.mins
from (select lr.lesson_id, sum(r.duration_minutes) mins from public.lesson_resources lr
      join public.resources r on r.id = lr.resource_id where lr.importance = 'core' group by 1) s
where s.lesson_id = l.id and l.code in ('P04-M02-L04','P04-M06-L02','P06-M01-L04');
