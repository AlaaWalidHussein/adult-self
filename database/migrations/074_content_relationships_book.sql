-- One approved supplementary video, last in P05-M03-L07 (Men and Women relationships, part 1).
-- Written by hand on the pattern of 071. Safe to run twice.
with t as (select string_to_array(x,'¦') a from regexp_split_to_table($d$1nLtX2nOFG0¦P05-M03-L07¦3¦sups¦37¦فيديو¦دوباميكافين Dupamicaffeine¦شرح كتاب علاقات الرجال والنساء - الجزء الاول - دوباميكافين¦فروق عامة، مش قاعدة على كل راجل أو كل ست.~~من كتاب جون غراي: إزاي نسمع الطرف التاني قبل ما نقدّم حلول، ونفهم إن طرق التعبير عن الاهتمام بتختلف.¦الاستماع بين الزوجين.$d$,'\n') x),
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
