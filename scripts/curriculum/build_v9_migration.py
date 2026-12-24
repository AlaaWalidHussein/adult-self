"""Builds migration 047: batch 4 part 2, level changes on live links, and full titles for cut-off ones.
Usage: build_v9_migration.py <approved list json> <YouTube metadata json> <full titles json> <parts folder>
Rows file: see build_v8_migration.py. The level (core or supplementary) comes from the approved list."""
import json, sys
approved, meta, titles = (json.load(open(f)) for f in sys.argv[1:4])
out = sys.argv[4]
clean = lambda s: ' '.join(s.split())
# placeholder -> code, order in module, week
NEW = {'FAMILY-NEW': ('P05-M03-L06', 5, 10), 'CHANGE-NEW': ('P04-M03-L06', 4, 13), 'SOLITUDE-NEW': ('P03-M02-L11', 3, 5)}
# Lessons where the new videos do not simply go last: the whole order, first to last.
ORDER = {
    'P09-M03-L03': '0UHYPTc_MgI gNmpJRqnbtc wJEFqU-8sw0 5KdvSwr9I_M 1c6mO2bXujg L1wmA0ELkO4 Crrvw4T-wYY NcPu3upxAgk Qa52OXYsSbY pdi2RdGCfEg hfJ24oT38k4',
    'P06-M05-L06': 'TRnkCYV-LOY xj1RHgRc0cY yiFZfNbBQQM A0pEX3K-Uu4 7BENjYlQiU8',
    'P04-M05-L03': '1_5e2flND5g H4vGXVR3Rc4 ejPGEM3ZZsU cZT9dKrxPJM n1cktysJq9k wNwjd99-AV4',
    'P04-M03-L05': 'UiaPFZdvbZE lteQnUlr0wM qkLvIpr00NM e_kV0Sml21Q GYXS08B9oQs utE9GciEmXk'}
# Last order used in the other existing lessons.
LAST = {'P05-M03-L05': 4, 'P05-M02-L03': 20, 'P08-M01-L07': 2, 'P04-M03-L01': 15, 'P07-M01-L04': 12, 'P04-M01-L08': 6, 'P04-M06-L02': 5,
        'P05-M01-L03': 18, 'P05-M01-L04': 15, 'P03-M01-L02': 14, 'P03-M01-L01': 14, 'P06-M05-L05': 6}

rows = {}
for line in open('database/content/batch4_part2.txt').read().strip().split('\n'):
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
    data.append('¦'.join([vid, lesson, str(n), imp + rd + ('s' if 'السلاسل' in x['summary_source'] else '4'), str(meta[vid][0]), fmt,
                          clean(meta[vid][1]), clean(meta[vid][2]), summary, why]))
    if imp == 'c': core.add(lesson)
for x in sorted(items, key=lambda x: (x['lesson'], x['order_within_new_items'])):
    lesson = NEW[x['lesson']][0] if x['lesson'] in NEW else x['lesson']
    assert x['lesson'] in NEW or lesson in ORDER or lesson in LAST, lesson
    summary = rows[x['video_id']][2]
    assert summary.startswith(''.join(l + '~~' for l in x['lines'])) and summary.count('~~') == len(x['lines']), x['video_id']
    assert ('~M' in summary) == (x['level'] == 'core') and x['level'] in ('core', 'supplementary'), x['video_id']
    add(x, lesson, x['level'][0])
for x in items:
    if x.get('also_link_from_lesson'): add(x, x['also_link_from_lesson'], 's')

lessons = [dict(code=NEW[l['code']][0], module=NEW[l['code']][0][:7], display_order=NEW[l['code']][1], slug=NEW[l['code']][0].lower(),
                title=dict(ar=l['title_ar'], en=l['title_en']), suggested_week=NEW[l['code']][2]) for l in approved['new_lessons']]
levels = []
for c in approved['level_changes_to_live_links']:
    imp = 'core' if c['to'] == 'core' else 'enrichment' if 'advanced' in c['to'] else 'supplementary'
    top = ('مستوى متقدم.\n' if imp == 'enrichment' else '') + ''.join(l + '\n' for l in c['lines'])
    levels.append([c['lesson'], c['video_id'], imp, top])
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
q = lambda c: ','.join(f"'{x}'" for x in sorted(c))
sql = f"""do $$
begin
  if exists (select 1 from public.lessons where code = 'P05-M03-L06') then return; end if;
  -- Make room for the new lessons. Two steps because (module_id, display_order) is unique.
  update public.lessons l set display_order = l.display_order + 101 from public.modules m
  where m.id = l.module_id and ((m.code = 'P05-M03' and l.display_order > 4) or (m.code = 'P04-M03' and l.display_order > 3) or (m.code = 'P03-M02' and l.display_order > 2));
  update public.lessons set display_order = display_order - 100 where display_order > 100;
end $$;
select public._load_content_map($plan${J(dict(lessons=lessons))}$plan$::jsonb);
with t as (select string_to_array(x,'¦') a from regexp_split_to_table($d${chr(10).join(data)}$d$,'\\n') x),
r as (select a, case left(a[4],1) when 'c' then 'core' else 'supplementary' end imp,
 case substr(a[4],2,1) when 'f' then 'foundation' when 'u' then 'understanding' when 'a' then 'application' else 'reflection' end rol,
 case substr(a[4],3,1) when 'i' then 'islamic' when 'p' then 'psychological' when 's' then 'scientific' else 'general' end dom,
 case right(a[4],1) when 's' then 'مقبول: سلسلة' else 'مقبول: دفعة 4' end conf,
 replace(replace(a[9],'~M','المخرج:'),'~~',E'\\n') s from t)
select public._load_content_map(jsonb_build_object(
 'videos',(select jsonb_agg(v) from (select distinct on (a[1]) jsonb_build_object('key','yt:'||a[1],'type','video','video_id',a[1],'url','https://www.youtube.com/watch?v='||a[1],'title',a[8],'channel',a[7],'minutes',a[5]::int,'format',a[6],'language','ar','domain',dom) v from r) d),
 'lessons',(select jsonb_agg(j) from (select jsonb_build_object('code',l.code,'module',m.code,'display_order',l.display_order,'slug',l.slug,'title',l.title,'suggested_week',l.suggested_week,
   'videos',jsonb_agg(jsonb_build_object('key','yt:'||a[1],'display_order',a[3]::int,'learning_role',rol,'importance',imp,'resource_role',imp,'suggested_week',l.suggested_week,'summary',s,'why_selected',a[10],'link_confidence',conf))) j
   from r join public.lessons l on l.code=a[2] join public.modules m on m.id=l.module_id group by l.id,m.code) q)));
-- Order inside lessons where the new videos go in the middle.
update public.lesson_resources lr set display_order = o.n from (values {','.join(f"('{c}','{v}')" for c, v in ORDER.items())}) p(code, ids),
  lateral unnest(string_to_array(p.ids, ' ')) with ordinality o(vid, n), public.lessons l, public.resources r
where l.code = p.code and r.youtube_video_id = o.vid and lr.lesson_id = l.id and lr.resource_id = r.id;
-- Level changes on links that were already live.
update public.lesson_resources lr set importance = c.imp, resource_role = (case c.imp when 'core' then 'core' else 'supplementary' end)::public.resource_role,
  lesson_notes = case when starts_with(lr.lesson_notes->>'ar', c.top) then lr.lesson_notes else jsonb_set(lr.lesson_notes, '{{ar}}', to_jsonb(c.top || (lr.lesson_notes->>'ar'))) end
from (select x->>0 code, x->>1 vid, x->>2 imp, x->>3 top from jsonb_array_elements($j${J(levels)}$j$::jsonb) x) c, public.lessons l, public.resources r
where l.code = c.code and r.youtube_video_id = c.vid and lr.lesson_id = l.id and lr.resource_id = r.id;
-- Full YouTube titles for part 1 videos whose title was cut off.
update public.resources r set title = jsonb_set(r.title, '{{ar}}', t.value) from jsonb_each($j${J({k: clean(v) for k, v in titles.items()})}$j$::jsonb) t where r.youtube_video_id = t.key;
update public.lessons set status = 'published' where code in ({q(l['code'] for l in lessons)});
-- Suggested duration = the minutes of the core videos.
update public.lessons l set estimated_effort_minutes = s.mins
from (select lr.lesson_id, sum(r.duration_minutes) mins from public.lesson_resources lr
      join public.resources r on r.id = lr.resource_id where lr.importance = 'core' group by 1) s
where s.lesson_id = l.id and l.code in ({q(core | {c[0] for c in levels})});
"""
open('database/migrations/047_content_batch_4_part_2.sql', 'w').write(
    f"-- {len(items)} approved videos (batch 4, second group), {len(lessons)} new lessons, {len(levels)} level changes, {len(titles)} title fixes.\n"
    "-- Generated by scripts/curriculum/build_v9_migration.py. Existing lessons keep their code and id. Safe to run twice.\n" + sql)
print(len(items), 'videos', len(data), 'links', len(sql))
