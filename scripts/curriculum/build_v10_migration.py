"""Builds migration 054: batch 4 part 3 and two series (Fiqh of human society, The Strong Personality).
Usage: build_v10_migration.py <approved list json> <YouTube metadata json>
Rows file: see build_v8_migration.py. The level (core, supplementary or enrichment) comes from the approved list."""
import json, sys
approved, meta = (json.load(open(f)) for f in sys.argv[1:3])
clean = lambda s: ' '.join(s.split())
# placeholder -> code, order in module, week, English title
NEW = {'FORGIVE-NEW': ('P05-M02-L05', 3, 5, 'Pardon and Forgiveness'), 'SHURA-NEW': ('P02-M01-L15', 12, 11, 'Surah Ash-Shura: Its Aims'),
       'PERSONALITY-NEW': ('P04-M01-L12', 4, 1, 'The Strong Personality Course')}
# Lessons where the new videos do not simply go last: the whole order, first to last.
ORDER = {'P03-M02-L02': 'uG3Yl7PEJdo D-Vnwjk7EII CtSMIASbQk4 vwxxBfmNnNQ zLBzMkCoCKU M0PYqCCfqLE kcNFU49KVGY t8jYkGhtPkQ'}
# Last order used in the other existing lessons (P02-M02-L07 has its Sunnah.com link at 90).
LAST = {'P01-M03-L04': 11, 'P01-M04-L02': 12, 'P01-M04-L04': 12, 'P02-M02-L07': 11, 'P03-M02-L08': 28, 'P04-M06-L03': 1,
        'P06-M01-L02': 11, 'P07-M01-L02': 14, 'P08-M01-L01': 11, 'P09-M03-L03': 11}

rows = {}
for line in open('database/content/batch4_part3.txt').read().strip().split('\n'):
    vid, *rest = line.split('¦')
    assert len(rest) == 4 and vid not in rows, line
    rows[vid] = rest
items = approved['items']
assert set(rows) == {x['video_id'] for x in items}
data, core, count = [], set(), {}
def add(x, lesson, imp):
    vid = x['video_id']; rd, fmt, summary, why = rows[vid]
    if lesson in ORDER: n = ORDER[lesson].split().index(vid) + 1
    else: count[lesson] = count.get(lesson, 0) + 1; n = LAST.get(lesson, 0) + count[lesson]
    data.append('¦'.join([vid, lesson, str(n), imp + rd + ('s' if x.get('series') else '4'), str(meta[vid][0]), fmt,
                          clean(meta[vid][1]), clean(meta[vid][2]), summary, why]))
    if imp == 'c': core.add(lesson)
LEVEL = {'core': 'c', 'supplementary': 's', 'enrichment': 'e'}
# Core first inside a lesson; the series keep their own order.
for x in sorted(items, key=lambda x: (x['lesson'], x.get('order_in_series') or 0, x['level'] != 'core')):
    lesson = NEW[x['lesson']][0] if x['lesson'] in NEW else x['lesson']
    assert x['lesson'] in NEW or lesson in ORDER or lesson in LAST, lesson
    assert ('~M' in rows[x['video_id']][2]) == (x['level'] == 'core') and not x['notice'], x['video_id']
    add(x, lesson, LEVEL[x['level']])

lessons = [dict(code=NEW[l['key']][0], module=l['module'], display_order=NEW[l['key']][1], slug=NEW[l['key']][0].lower(),
                title=dict(ar=l['title_ar'], en=NEW[l['key']][3]), suggested_week=NEW[l['key']][2]) for l in approved['new_lessons']]
# The surah text link, as in the other surah lessons.
link = dict(key='url:https://quran.com/42', type='website', url='https://quran.com/42', title='سورة الشورى على Quran.com', channel='Quran.com',
            domain='islamic', language='ar', format='نص وتلاوة وتفسير', registry_no=58)
next(l for l in lessons if l['code'] == 'P02-M01-L15')['videos'] = [dict(
    key=link['key'], display_order=90, learning_role='foundation', importance='supplementary', resource_role='reference', suggested_week=11,
    summary='نص سورة الشورى وتلاواتها وتفاسيرها على Quran.com. المخرج: يقرأ السورة كاملة مع التفسير الميسر.',
    why_selected='مصدر نص القرآن المعتمد في السجل (58).', link_confidence='مقبول: دفعة 4')]
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
q = lambda c: ','.join(f"'{x}'" for x in sorted(c))
sql = f"""do $$
begin
  if exists (select 1 from public.lessons where code = 'P05-M02-L05') then return; end if;
  -- Make room for the new lessons. Two steps because (module_id, display_order) is unique.
  update public.lessons l set display_order = l.display_order + 101 from public.modules m
  where m.id = l.module_id and ((m.code = 'P05-M02' and l.display_order > 2) or (m.code = 'P02-M01' and l.display_order > 11) or (m.code = 'P04-M01' and l.display_order > 3));
  update public.lessons set display_order = display_order - 100 where display_order > 100;
end $$;
select public._load_content_map($plan${J(dict(links=[link], lessons=lessons))}$plan$::jsonb);
with t as (select string_to_array(x,'¦') a from regexp_split_to_table($d${chr(10).join(data)}$d$,'\\n') x),
r as (select a, case left(a[4],1) when 'c' then 'core' when 'e' then 'enrichment' else 'supplementary' end imp,
 case substr(a[4],2,1) when 'f' then 'foundation' when 'u' then 'understanding' when 'a' then 'application' else 'reflection' end rol,
 case substr(a[4],3,1) when 'i' then 'islamic' when 'p' then 'psychological' when 's' then 'scientific' else 'general' end dom,
 case right(a[4],1) when 's' then 'مقبول: سلسلة' else 'مقبول: دفعة 4' end conf,
 replace(replace(a[9],'~M','المخرج:'),'~~',E'\\n') s from t)
select public._load_content_map(jsonb_build_object(
 'videos',(select jsonb_agg(v) from (select distinct on (a[1]) jsonb_build_object('key','yt:'||a[1],'type','video','video_id',a[1],'url','https://www.youtube.com/watch?v='||a[1],'title',a[8],'channel',a[7],'minutes',a[5]::int,'format',a[6],'language','ar','domain',dom) v from r) d),
 'lessons',(select jsonb_agg(j) from (select jsonb_build_object('code',l.code,'module',m.code,'display_order',l.display_order,'slug',l.slug,'title',l.title,'suggested_week',l.suggested_week,
   'videos',jsonb_agg(jsonb_build_object('key','yt:'||a[1],'display_order',a[3]::int,'learning_role',rol,'importance',imp,'resource_role',case imp when 'core' then 'core' else 'supplementary' end,'suggested_week',l.suggested_week,'summary',s,'why_selected',a[10],'link_confidence',conf))) j
   from r join public.lessons l on l.code=a[2] join public.modules m on m.id=l.module_id group by l.id,m.code) q)));
-- Order inside lessons where the new videos go in the middle.
update public.lesson_resources lr set display_order = o.n from (values {','.join(f"('{c}','{v}')" for c, v in ORDER.items())}) p(code, ids),
  lateral unnest(string_to_array(p.ids, ' ')) with ordinality o(vid, n), public.lessons l, public.resources r
where l.code = p.code and r.youtube_video_id = o.vid and lr.lesson_id = l.id and lr.resource_id = r.id;
update public.lessons set status = 'published' where code in ({q(l['code'] for l in lessons)});
-- Suggested duration = the minutes of the core videos.
update public.lessons l set estimated_effort_minutes = s.mins
from (select lr.lesson_id, sum(r.duration_minutes) mins from public.lesson_resources lr
      join public.resources r on r.id = lr.resource_id where lr.importance = 'core' group by 1) s
where s.lesson_id = l.id and l.code in ({q(core)});
"""
open('database/migrations/054_content_batch_4_part_3.sql', 'w').write(
    f"-- {len(items)} approved videos (batch 4, third group, and two series) and {len(lessons)} new lessons.\n"
    "-- Generated by scripts/curriculum/build_v10_migration.py. Existing lessons keep their code and id. Safe to run twice.\n" + sql)
print(len(items), 'videos', len(data), 'links', len(sql))
