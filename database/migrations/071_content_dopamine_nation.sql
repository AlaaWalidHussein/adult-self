-- Two approved supplementary videos in P04-M05-L03 (Dopamine Nation, part 2 and the last part), and the four parts first in series order.
-- Written by hand on the pattern of 068. Safe to run twice.
with t as (select string_to_array(x,'¦') a from regexp_split_to_table($d$XG9Bg5nZXaE¦P04-M05-L03¦2¦sups¦32¦فيديو¦دوباميكافين Dupamicaffeine¦لن تهزم الألم إن هربت من مواجهته - كتاب أمة الدوبامين - الجزء الثاني - دوباميكافين¦محتوى توعوي، مش بديل عن الدكتور. لو بتاخد دوا نفسي، ماتوقفهوش غير مع دكتورك.~~الهروب الدايم من المواقف الصعبة بيكبّر الخوف، والمواجهة بالتدريج بتقوّينا. الجزء التاني من «أمة الدوبامين».¦مواجهة الألم بالتدريج.
QOb-l7kh8Ug¦P04-M05-L03¦4¦saps¦30¦فيديو¦دوباميكافين Dupamicaffeine¦أغرب طرق علاج الإدمان - أمة الدوبامين - الجزء الأخير - دوباميكافين¦محتوى توعوي. ماتضغطش على جسمك وانت مصاب، وماتحرمش نفسك من الأكل.~~الحركة والتعلم والمجهود المناسب بيدّوا رضا أطول من الشاشات والمتعة السريعة. الجزء الأخير من «أمة الدوبامين».¦بدائل أطول أثرًا.$d$,'\n') x),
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
from (values ('H4vGXVR3Rc4',3),('ejPGEM3ZZsU',5),('cZT9dKrxPJM',6),('n1cktysJq9k',7),('wNwjd99-AV4',8)) v(vid, n)
join public.resources r on r.youtube_video_id = v.vid
join public.lessons l on l.code = 'P04-M05-L03'
where lr.lesson_id = l.id and lr.resource_id = r.id;
