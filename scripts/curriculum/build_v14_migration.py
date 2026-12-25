"""Builds migration 059: videos for thin lessons, the "Finding My Role" series and two new lessons.
Usage: build_v14_migration.py <approved list json> <YouTube metadata json>
Rows file: see build_v8_migration.py. The level (core, supplementary or enrichment) comes from the approved list."""
import json, sys
approved, meta = (json.load(open(f)) for f in sys.argv[1:3])
clean = lambda s: ' '.join(s.replace('ي\u0654', 'ئ').split())  # one title has a split hamza
# Last order used in each lesson.
LAST = {'MAWADDA-NEW': 0, 'ROLE-NEW': 0, 'P04-M04-L03': 13, 'P07-M02-L02': 17, 'P05-M02-L04': 11, 'P05-M03-L04': 20, 'P08-M01-L05': 14, 'P08-M01-L06': 11,
        'P08-M01-L02': 18, 'P08-M02-L03': 22, 'P08-M02-L02': 11, 'P06-M01-L06': 12, 'P06-M04-L03': 15, 'P06-M01-L05': 12, 'P06-M02-L03': 22, 'P06-M03-L02': 30,
        'P06-M02-L02': 14, 'P03-M02-L09': 28, 'P03-M02-L08': 29, 'P04-M02-L03': 20, 'P04-M01-L07': 19, 'P07-M01-L05': 11, 'P07-M01-L01': 13, 'P07-M03-L03': 11,
        'P09-M02-L04': 13, 'P09-M01-L01': 12}
# placeholder -> code, order in module, week, English title; SHIFT makes room for the first one.
NEW = {'MAWADDA-NEW': ('P05-M03-L07', 4, 9, 'Affection Between Spouses'), 'ROLE-NEW': ('P08-M01-L08', 8, 5, 'Finding My Role in Life')}
SHIFT = {'P05-M03-L03': 5, 'P05-M03-L06': 6, 'P05-M03-L04': 7}

rows = {}
for line in open('database/content/batch4_part7.txt').read().strip().split('\n'):
    vid, *rest = line.split('¦')
    assert len(rest) == 4 and vid not in rows, line
    rows[vid] = rest
items = approved['items']
assert set(rows) == {x['video_id'] for x in items}
data, core, count = [], set(), {}
def add(x, lesson, imp):
    vid = x['video_id']; rd, fmt, summary, why = rows[vid]
    count[lesson] = count.get(lesson, 0) + 1; n = LAST[lesson] + count[lesson]
    if lesson in NEW: lesson = NEW[lesson][0]
    data.append('¦'.join([vid, lesson, str(n), imp + rd + ('s' if x.get('series') else '4'), str(meta[vid][0]), fmt,
                          clean(meta[vid][1]), clean(meta[vid][2]), summary, why]))
    if imp == 'c': core.add(lesson)
LEVEL = {'core': 'c', 'supplementary': 's', 'enrichment': 'e'}
# Series order, then core first inside a lesson.
for x in sorted(items, key=lambda x: (x['lesson'], x.get('order_in_series') or 0, x['level'] != 'core')):
    assert ('~M' in rows[x['video_id']][2]) == (x['level'] == 'core'), x['video_id']
    assert [l.lstrip('⚠️ ').rstrip('.') for l in rows[x['video_id']][2].split('~~')[:-1]] == [l.rstrip('.') for l in x['lines']], x['video_id']
    add(x, x['lesson'], LEVEL[x['level']])

lessons = [dict(code=NEW[l['key']][0], module=l['module'], display_order=NEW[l['key']][1], slug=NEW[l['key']][0].lower(),
                title=dict(ar=l['title_ar'], en=NEW[l['key']][3]), suggested_week=NEW[l['key']][2]) for l in approved['new_lessons']]
q = lambda c: ','.join(f"'{x}'" for x in sorted(c))
sql = f"""do $$
begin
  if exists (select 1 from public.lessons where code = 'P05-M03-L07') then return; end if;
  -- Make room for the new lessons. Two steps because (module_id, display_order) is unique.
  update public.lessons set display_order = display_order + 100 where code in ({q(SHIFT)});
  update public.lessons l set display_order = n.o from (values {','.join(f"('{c}',{o})" for c, o in SHIFT.items())}) n(code, o) where l.code = n.code;
end $$;
select public._load_content_map($plan${json.dumps(dict(lessons=lessons), ensure_ascii=False, separators=(',', ':'))}$plan$::jsonb);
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
update public.lessons set status = 'published' where code in ({q(l['code'] for l in lessons)});
-- Suggested duration = the minutes of the core videos.
update public.lessons l set estimated_effort_minutes = s.mins
from (select lr.lesson_id, sum(r.duration_minutes) mins from public.lesson_resources lr
      join public.resources r on r.id = lr.resource_id where lr.importance = 'core' group by 1) s
where s.lesson_id = l.id and l.code in ({q(core)});
"""
open('database/migrations/059_content_thin_lessons.sql', 'w').write(
    f"-- {len(items)} approved videos (for thin lessons, and one series) and two new lessons, P05-M03-L07 and P08-M01-L08.\n"
    "-- Generated by scripts/curriculum/build_v14_migration.py. Existing lessons keep their code and id. Safe to run twice.\n" + sql)
print(len(items), 'videos', len(data), 'links', len(sql))
