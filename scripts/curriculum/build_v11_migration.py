"""Builds migration 056: batch 4 part 4 with four series, five new lessons and nine moved links.
Usage: build_v11_migration.py <approved list json> <YouTube metadata json>
Rows file: see build_v8_migration.py. The level (core, supplementary or enrichment) comes from the approved list."""
import json, sys
approved, meta = (json.load(open(f)) for f in sys.argv[1:3])
clean = lambda s: ' '.join(s.split())
# placeholder -> code, order in module, week, English title
NEW = {'NEGOTIATE-NEW': ('P05-M02-L06', 5, 6, 'Persuasion and Negotiation'), 'CRISES-NEW': ('P03-M02-L12', 12, 8, 'Dealing with Crises and Hardship'),
       'QURAN-RECITE-NEW': ('P03-M01-L06', 3, 2, 'Reciting and Savouring the Quran'),
       'HEART-NEW': ('P03-M02-L13', 4, 5, 'Diseases of the Heart: Showing Off and Envy'), 'UNI-NEW': ('P09-M03-L04', 3, 7, 'University Before Work')}
# New places of the existing lessons that make room for them.
SHIFT = {'P05-M02-L04': 6, 'P03-M02-L02': 5, 'P03-M02-L03': 6, 'P03-M02-L07': 7, 'P03-M02-L08': 8, 'P03-M02-L09': 9, 'P03-M02-L04': 10,
         'P03-M02-L05': 11, 'P03-M02-L06': 13, 'P03-M01-L03': 4, 'P03-M01-L04': 5, 'P03-M01-L05': 6, 'P09-M03-L03': 4}
# Whole order of the lessons that mix new and moved videos.
ORDER = {'NEGOTIATE-NEW': '8zEAHZMkPEc 5vGCOOVqmPA 2ranvhTl1RA', 'HEART-NEW': 'FBIPGYuLCjw HPDaFDdmR0Y rNO57Ru15A0',
         'UNI-NEW': 'NcPu3upxAgk Qa52OXYsSbY pdi2RdGCfEg hfJ24oT38k4', 'CRISES-NEW': '5PfawPANckc OLKs3n8ZsV0 7IqaHhdWKjI YmRqpRUSKPU'}
# Last order used in the other existing lessons (links to Sunnah.com sit at 90).
LAST = {'P02-M02-L07': 12, 'P06-M05-L08': 5, 'P09-M03-L02': 15, 'P09-M01-L04': 12, 'P04-M06-L01': 4, 'P02-M02-L38': 11, 'P06-M04-L03': 13,
        'P05-M03-L01': 15, 'P05-M03-L02': 17, 'P03-M01-L02': 23, 'P03-M01-L03': 27, 'P03-M01-L04': 24, 'P01-M02-L02': 13, 'P01-M04-L01': 13,
        'P01-M04-L05': 13, 'P09-M02-L02': 12, 'P09-M01-L05': 5, 'P03-M02-L01': 26, 'P03-M03-L04': 12, 'P03-M02-L10': 2, 'P02-M02-L20': 11,
        'P03-M02-L03': 15, 'P08-M02-L04': 12, 'P04-M03-L06': 3, 'P04-M01-L09': 6, 'P04-M01-L11': 1, 'P05-M01-L01': 13, 'P05-M01-L04': 16,
        'P07-M01-L03': 13, 'P04-M01-L10': 3, 'P01-M03-L05': 13, 'P07-M01-L01': 12, 'P01-M03-L02': 12, 'P09-M03-L03': 12, 'P07-M02-L02': 15}

rows = {}
for line in open('database/content/batch4_part4.txt').read().strip().split('\n'):
    vid, *rest = line.split('¦')
    assert len(rest) == 4 and vid not in rows, line
    rows[vid] = rest
items = approved['items']
assert set(rows) == {x['video_id'] for x in items}
data, core, count = [], set(), {}
def order(vid, key, lesson):
    if key in ORDER: return ORDER[key].split().index(vid) + 1
    count[lesson] = count.get(lesson, 0) + 1
    return LAST.get(lesson, 0) + count[lesson]
def add(x, lesson, imp):
    vid = x['video_id']; rd, fmt, summary, why = rows[vid]
    n = order(vid, x['lesson'], lesson)
    data.append('¦'.join([vid, lesson, str(n), imp + rd + ('s' if x.get('series') else '4'), str(meta[vid][0]), fmt,
                          clean(meta[vid][1]), clean(meta[vid][2]), summary, why]))
    if imp == 'c': core.add(lesson)
LEVEL = {'core': 'c', 'supplementary': 's', 'enrichment': 'e'}
# Core first inside a lesson; the series keep their own order.
for x in sorted(items, key=lambda x: (x['lesson'], x.get('order_in_series') or 0, x['level'] != 'core')):
    lesson = NEW[x['lesson']][0] if x['lesson'] in NEW else x['lesson']
    assert x['lesson'] in NEW or lesson in LAST, lesson
    assert ('~M' in rows[x['video_id']][2]) == (x['level'] == 'core'), x['video_id']
    assert [l.lstrip('⚠️ ').rstrip('.') for l in rows[x['video_id']][2].split('~~')[:-1]] == [l.rstrip('.') for l in x['lines']], x['video_id']
    add(x, lesson, LEVEL[x['level']])

lessons = [dict(code=NEW[l['key']][0], module=l['module'], display_order=NEW[l['key']][1], slug=NEW[l['key']][0].lower(),
                title=dict(ar=l['title_ar'], en=NEW[l['key']][3]), suggested_week=NEW[l['key']][2]) for l in approved['new_lessons']]
moves = [[m['video_id'], m['from_'], NEW[m['to']][0] if m['to'] in NEW else m['to'], None, m['level']] for m in approved['moves_of_live_links']['moves']]
for m, x in zip(moves, approved['moves_of_live_links']['moves']): m[3] = order(m[0], x['to'], m[2])
touched = core | {m[1] for m in moves if m[4] == 'core'}
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
q = lambda c: ','.join(f"'{x}'" for x in sorted(c))
sql = f"""do $$
begin
  if exists (select 1 from public.lessons where code = 'P05-M02-L06') then return; end if;
  -- Make room for the new lessons. Two steps because (module_id, display_order) is unique.
  update public.lessons set display_order = display_order + 100 where code in ({q(SHIFT)});
  update public.lessons l set display_order = n.o from (values {','.join(f"('{c}',{o})" for c, o in SHIFT.items())}) n(code, o) where l.code = n.code;
end $$;
select public._load_content_map($plan${J(dict(lessons=lessons))}$plan$::jsonb);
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
-- Links that move to another lesson, updated in place.
update public.lesson_resources lr set lesson_id = t.id, display_order = v.o, suggested_week = t.suggested_week, importance = v.imp,
  resource_role = (case v.imp when 'core' then 'core' else 'supplementary' end)::public.resource_role
from (values {','.join(f"('{a}','{b}','{c}',{d},'{e}')" for a, b, c, d, e in moves)}) v(vid, old, new, o, imp),
  public.lessons f, public.lessons t, public.resources r
where f.code = v.old and t.code = v.new and r.youtube_video_id = v.vid and lr.lesson_id = f.id and lr.resource_id = r.id;
update public.lessons set status = 'published' where code in ({q(l['code'] for l in lessons)});
-- Suggested duration = the minutes of the core videos.
update public.lessons l set estimated_effort_minutes = s.mins
from (select lr.lesson_id, sum(r.duration_minutes) mins from public.lesson_resources lr
      join public.resources r on r.id = lr.resource_id where lr.importance = 'core' group by 1) s
where s.lesson_id = l.id and l.code in ({q(touched)});
"""
open('database/migrations/056_content_batch_4_part_4.sql', 'w').write(
    f"-- {len(items)} approved videos (batch 4, last group, and four series), {len(lessons)} new lessons and {len(moves)} moved links.\n"
    "-- Generated by scripts/curriculum/build_v11_migration.py. Existing lessons keep their code and id. Safe to run twice.\n" + sql)
print(len(items), 'videos', len(data), 'links', len(sql))
