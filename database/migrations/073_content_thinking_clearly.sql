-- New lesson P04-M06-L06 at the end of the decisions module: the Art of Thinking Clearly series, 3 new videos and part 3 moved from P04-M06-L02.
-- Written by hand on the pattern of 070. Safe to run twice.
select public._load_content_map($plan${"lessons":[{"code":"P04-M06-L06","module":"P04-M06","display_order":6,"slug":"p04-m06-l06","title":{"ar":"فن التفكير بوضوح","en":"The Art of Thinking Clearly"},"suggested_week":21}]}$plan$::jsonb);
with t as (select string_to_array(x,'¦') a from regexp_split_to_table($d$DH3R1hE3PpE¦P04-M06-L06¦1¦cugs¦21¦فيديو¦دوباميكافين Dupamicaffeine¦الثقة ستنتهي بك ميتًا - كتاب فن التفكير بوضوح - الجزء الأول - دوباميكافين¦انحياز البقاء: بنشوف قصص الناجحين وننسى اللي ماكملوش، فبنبالغ في فرص النجاح. الجزء الأول من «فن التفكير بوضوح». ~M قبل خطوة كبيرة، يدوّر على تجربة ماكملتش ويكتب درس واحد منها.¦انحياز البقاء.
qbL3BT-TUOo¦P04-M06-L06¦2¦crgs¦17¦فيديو¦دوباميكافين Dupamicaffeine¦كيف تنظف عقلك من أخطاء التفكير وتنجح؟ - كتاب فن التفكير بوضوح - الجزء الثاني - دوباميكافين¦انحياز خدمة الذات: بننسب النجاح لنفسنا ونرمي الفشل على الظروف. المسؤولية هنا عن اللي في إيدينا، مش عن أذى حد لينا. الجزء التاني من «فن التفكير بوضوح». ~M يختار مشكلة واحدة، ويكتب حاجة كان ممكن يعملها بشكل أحسن.¦انحياز خدمة الذات.
CCGOdLIqma4¦P04-M06-L06¦4¦crgs¦23¦فيديو¦دوباميكافين Dupamicaffeine¦هل كل ما يجمع عليه الآخرون هو صحيح بالضرورة؟ - كتاب فن التفكير بوضوح - الجزء الرابع¦الإثبات المجتمعي: كترة الناس على حاجة مش دليل إنها صح، والمرجع هو الدين والأخلاق. الجزء الرابع من «فن التفكير بوضوح». ~M يراجع حاجة واحدة بيعملها عشان الناس بتعملها.¦الإثبات المجتمعي.$d$,'\n') x),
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
update public.lesson_resources lr set lesson_id = n.id, display_order = 3, suggested_week = n.suggested_week
from public.lessons o, public.lessons n, public.resources r
where o.code = 'P04-M06-L02' and n.code = 'P04-M06-L06' and r.youtube_video_id = '28xa-ikiZm4' and lr.lesson_id = o.id and lr.resource_id = r.id;
update public.lessons set status = 'published' where code = 'P04-M06-L06';
-- Suggested duration = the minutes of the core videos.
update public.lessons l set estimated_effort_minutes = s.mins
from (select lr.lesson_id, sum(r.duration_minutes) mins from public.lesson_resources lr
      join public.resources r on r.id = lr.resource_id where lr.importance = 'core' group by 1) s
where s.lesson_id = l.id and l.code in ('P04-M06-L02','P04-M06-L06');
