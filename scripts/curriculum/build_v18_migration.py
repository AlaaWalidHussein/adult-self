"""Builds a new module from one approved series, one video per lesson: 067 (P06-M06) and 069 (P03-M05).
Usage: build_v18_migration.py <approved module json> <YouTube metadata json>
Summaries, levels and lesson titles come from the approved list; minutes and (unless TITLES says otherwise) titles from YouTube."""
import json, sys
approved, meta = (json.load(open(f)) for f in sys.argv[1:3])
clean = lambda s: ' '.join(s.replace('ي\u0654', 'ئ').split())
new, items = approved['new_module'], approved['items']
C = new['code']
# module fields, first week (the weeks go on after the module before it), migration file, and for each video
# its learning role (f, u, a, r: see the SQL) and why it was selected
MODULES = {
    'P06-M06': (dict(slug='women-in-islam', display_order=6, importance='supplementary', launch_phase=3, challenge_domain='LRN',
                     central_question=dict(ar='إزاي نفهم مكانة المرأة ودورها من نصوص الوحي؟', en='How do the texts of revelation shape our understanding of women and their role?')),
                23, '067_content_women_module', [
        ('f', 'مدخل السلسلة وقواعدها.'), ('u', 'البداية من تكريم الإسلام.'), ('u', 'نماذج من العهد النبوي.'),
        ('u', 'نماذج في العلم والتعليم.'), ('a', 'رؤية متوازنة للمسؤوليات.'), ('a', 'تحديات وتوصيات عملية.'),
        ('a', 'خطوات لدور نافع النهارده.'), ('u', 'توسّع في مصادر الشبهات.'), ('r', 'ملحق السلسلة.')]),
    'P03-M05': (dict(slug='map-of-purification', display_order=5, importance='core', launch_phase=2, challenge_domain='SPR',
                     central_question=dict(ar='إيه مصادر تزكية النفس، وإزاي أمشي فيها خطوة خطوة؟', en='What purifies the soul, and how do I take it step by step?')),
                20, '069_content_tazkiyah_module', [
        ('f', 'بداية الدورة ومعنى التزكية.'), ('a', 'المداومة على القليل.'), ('a', 'السنة في تفاصيل اليوم.'),
        ('u', 'معرفة الله بأسمائه.'), ('u', 'أعمال القلوب هي الأصل.'), ('r', 'تذكّر الآخرة بتوازن.'),
        ('a', 'ذكر ودعاء بحضور قلب.'), ('r', 'ختام الدورة بنماذج عملية.')])}
# The YouTube titles of this course carry promotion and emojis, so the site shows topic, series and part.
TITLES = {'P03-M05': lambda x: f"{x['title']} | خريطة التزكية ({x['episode']}) | سوبر مسلم | علاء حامد"}
fields, FIRST_WEEK, FILE, ROWS = MODULES[C]
MODULE = dict(code=C, pillar=C[:3], title=new['title'], **fields)
NOTICE = 'المحتوى ده للتزكية'  # the approved mental-health notice gets a warning sign
data, core, lessons = [], [], []
for n, x in enumerate(items, 1):
    vid, code = x['video_id'], x['lesson']
    assert code == f'{C}-L{n:02}' and ('المخرج:' in x['summary_ar']) == (x['level'] == 'core')
    lines = [('⚠️ ' if l.startswith(NOTICE) else '') + l for l in x['lines']]
    if n == 1 and new.get('note_ar'): lines.insert(0, new['note_ar'])  # shown once: the site does not show module descriptions
    role, why = ROWS[n - 1]
    title = TITLES[C](x) if C in TITLES else clean(meta[vid][2])
    data.append('¦'.join([vid, code, '1', x['level'][0] + role + 'is', str(meta[vid][0]), 'محاضرة', clean(meta[vid][1]), title,
                          '~~'.join(lines + [x['summary_ar'].replace('المخرج:', '~M')]), why]))
    if x['level'] == 'core': core.append(code)
    lessons.append(dict(code=code, module=C, display_order=n, slug=code.lower(), title=x['new_lesson_title'], suggested_week=FIRST_WEEK + n - 1))
q = lambda c: ','.join(f"'{x}'" for x in c)
sql = f"""select public._load_content_map($plan${json.dumps(dict(modules=[MODULE], lessons=lessons), ensure_ascii=False, separators=(',', ':'))}$plan$::jsonb);
with t as (select string_to_array(x,'¦') a from regexp_split_to_table($d${chr(10).join(data)}$d$,'\\n') x),
r as (select a, case left(a[4],1) when 'c' then 'core' when 'e' then 'enrichment' else 'supplementary' end imp,
 case substr(a[4],2,1) when 'f' then 'foundation' when 'u' then 'understanding' when 'a' then 'application' else 'reflection' end rol,
 replace(replace(a[9],'~M','المخرج:'),'~~',E'\\n') s from t)
select public._load_content_map(jsonb_build_object(
 'videos',(select jsonb_agg(jsonb_build_object('key','yt:'||a[1],'type','video','video_id',a[1],'url','https://www.youtube.com/watch?v='||a[1],'title',a[8],'channel',a[7],'minutes',a[5]::int,'format',a[6],'language','ar','domain','islamic')) from r),
 'lessons',(select jsonb_agg(j) from (select jsonb_build_object('code',l.code,'module',m.code,'display_order',l.display_order,'slug',l.slug,'title',l.title,'suggested_week',l.suggested_week,
   'videos',jsonb_agg(jsonb_build_object('key','yt:'||a[1],'display_order',a[3]::int,'learning_role',rol,'importance',imp,'resource_role',case imp when 'core' then 'core' else 'supplementary' end,'suggested_week',l.suggested_week,'summary',s,'why_selected',a[10],'link_confidence','مقبول: سلسلة'))) j
   from r join public.lessons l on l.code=a[2] join public.modules m on m.id=l.module_id group by l.id,m.code) q)));
update public.modules set status = 'published' where code = '{C}';
update public.lessons set status = 'published' where code like '{C}-L%';
-- Suggested duration = the minutes of the core videos.
update public.lessons l set estimated_effort_minutes = s.mins
from (select lr.lesson_id, sum(r.duration_minutes) mins from public.lesson_resources lr
      join public.resources r on r.id = lr.resource_id where lr.importance = 'core' group by 1) s
where s.lesson_id = l.id and l.code like '{C}-L%';
"""
open(f'database/migrations/{FILE}.sql', 'w').write(
    f"-- New module {C}: {len(items)} approved videos in {len(lessons)} lessons.\n"
    "-- Generated by scripts/curriculum/build_v18_migration.py. Safe to run twice.\n" + sql)
print(len(items), 'videos', len(core), 'core')
