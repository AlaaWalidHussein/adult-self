"""Builds a compact load migration from a rows file (database/content/<name>.txt) and the owner-approved list.
Usage: build_v8_migration.py <approved list json> <YouTube metadata json> <last link orders json> <parts folder>
Rows: video id | role+domain letters | format | summary | why selected, split by '¦'.
In summaries ~N is the approved notice, ~M is 'المخرج:', ~~ is a new line."""
import json, os, sys
approved, meta, last = (json.load(open(f)) for f in sys.argv[1:4])
out = sys.argv[4]
NOTICE = "المحتوى ده للتزكية والدعم الإيماني، ومش بديل عن الطبيب أو العلاج النفسي. التعب النفسي مش دليل على ضعف الإيمان."
# placeholder -> code, order in module, week
NEW = {'ESTEEM-NEW': ('P04-M01-L10', 3, 1), 'ANGER-NEW': ('P04-M01-L11', 11, 6), 'FAIL-NEW': ('P04-M03-L05', 2, 12),
       'LOVE-NEW': ('P05-M01-L06', 3, 2), 'SIDQ-NEW': ('P03-M02-L10', 2, 5), 'SOCIAL-NEW': ('P08-M01-L07', 5, 3),
       'MONEY-NEW': ('P09-M01-L05', 3, 2), 'SLEEP-NEW': ('P09-M02-L05', 2, 4)}
NEW |= {f'KQ-L{i}': (f'P06-M05-L0{i}', i, 14 + i) for i in range(1, 9)}
MODULE = dict(code='P06-M05', pillar='P06', slug='best-generations', title=dict(ar='خير القرون', en='The Best Generations'),
              central_question=dict(ar='إزاي حمل الصحابة الدين بعد النبي ﷺ، وإيه اللي نتعلمه منهم؟',
                                    en='How did the Companions carry the religion after the Prophet ﷺ, and what do we learn from them?'),
              importance='enrichment', launch_phase=3, challenge_domain='LRN', display_order=5)

rows = {}
for line in open('database/content/batch4_part1.txt').read().strip().split('\n'):
    vid, *rest = line.split('¦')
    assert len(rest) == 4 and vid not in rows, line
    rows[vid] = rest
items = approved['items']
assert set(rows) == {x['video_id'] for x in items}
top = {l['code']: l['lesson_note_once_at_top'] for l in approved['new_lessons'] if 'lesson_note_once_at_top' in l}

data, core, count = [], set(), {}
def add(x, lesson, imp):
    vid = x['video_id']; rd, fmt, summary, why = rows[vid]
    count[lesson] = count.get(lesson, 0) + 1
    batch = 's' if 'السلاسل' in x['summary_source'] else '2' if 'دفعة 2' in x['summary_source'] else '4'
    data.append('¦'.join([vid, lesson, str(last.get(lesson, 0) + count[lesson]), imp + rd + batch, str(meta[vid][0]), fmt,
                          meta[vid][1], ' '.join(x['title'].split()), summary, why]))
    if imp == 'c': core.add(lesson)
for x in sorted(items, key=lambda x: (x['lesson'], x['order_within_new_items'])):
    lesson = NEW[x['lesson']][0] if x['lesson'] in NEW else x['lesson']
    assert x['lesson'] in NEW or lesson in last, lesson
    summary = rows[x['video_id']][2]
    # Every approved line is there, and nothing else is flagged as a notice.
    for l in x['lines']: assert ('~N' if l == NOTICE else l) in summary, x['video_id']
    assert ('~N' in summary) == (NOTICE in x['lines']) and '⚠️' not in summary, x['video_id']
    if x['lesson'] in top and x['order_within_new_items'] == 1: assert summary.startswith(top[x['lesson']])
    if 'advanced' in x['level']: rows[x['video_id']][2] = 'مستوى متقدم.~~' + summary
    add(x, lesson, 'c' if x['level'] == 'core' else 's' if x['level'] == 'supplementary' else 'e')
for x in items:
    if x.get('also_link_from_lesson'): add(x, x['also_link_from_lesson'], 's')

lessons = [dict(code=NEW[l['code']][0], module=NEW[l['code']][0][:7], display_order=NEW[l['code']][1], slug=NEW[l['code']][0].lower(),
                title=dict(ar=l['title_ar'], en=l['title_en']), suggested_week=NEW[l['code']][2]) for l in approved['new_lessons']]
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
q = lambda c: ','.join(f"'{x}'" for x in sorted(c))
before = f"""do $$
begin
  if exists (select 1 from public.lessons where code = 'P04-M01-L10') then return; end if;
  -- Make room for the new lessons. Two steps because (module_id, display_order) is unique.
  update public.lessons l set display_order = l.display_order + 101 from public.modules m
  where m.id = l.module_id and ((m.code = 'P04-M01' and l.display_order > 2) or (m.code in ('P03-M02','P04-M03','P09-M02') and l.display_order > 1)
    or (m.code in ('P05-M01','P09-M01') and l.display_order > 2) or (m.code = 'P08-M01' and l.display_order > 4));
  update public.lessons set display_order = display_order - 100 where display_order > 100;
end $$;
select public._load_content_map($plan${J(dict(modules=[MODULE], lessons=lessons))}$plan$::jsonb);
"""
def load(part): return "with t as (select string_to_array(x,'¦') a from regexp_split_to_table($d$" + '\n'.join(part) + """$d$,'\\n') x),
r as (select a, case left(a[4],1) when 'c' then 'core' when 's' then 'supplementary' else 'enrichment' end imp,
 case substr(a[4],2,1) when 'f' then 'foundation' when 'u' then 'understanding' when 'a' then 'application' else 'reflection' end rol,
 case substr(a[4],3,1) when 'i' then 'islamic' when 'p' then 'psychological' when 's' then 'scientific' else 'general' end dom,
 case right(a[4],1) when 's' then 'مقبول: سلسلة' else 'مقبول: دفعة '||right(a[4],1) end conf,
 replace(replace(replace(a[9],'~N',E'⚠️ """ + NOTICE + """\\n'),'~M','المخرج:'),'~~',E'\\n') s from t)
select public._load_content_map(jsonb_build_object(
 'videos',(select jsonb_agg(v) from (select distinct on (a[1]) jsonb_build_object('key','yt:'||a[1],'type','video','video_id',a[1],'url','https://www.youtube.com/watch?v='||a[1],'title',a[8],'channel',a[7],'minutes',a[5]::int,'format',a[6],'language','ar','domain',dom) v from r) d),
 'lessons',(select jsonb_agg(j) from (select jsonb_build_object('code',l.code,'module',m.code,'display_order',l.display_order,'slug',l.slug,'title',l.title,'suggested_week',l.suggested_week,
   'videos',jsonb_agg(jsonb_build_object('key','yt:'||a[1],'display_order',a[3]::int,'learning_role',rol,'importance',imp,'resource_role',case imp when 'core' then 'core' else 'supplementary' end,'suggested_week',l.suggested_week,'summary',s,'why_selected',a[10],'link_confidence',conf))) j
   from r join public.lessons l on l.code=a[2] join public.modules m on m.id=l.module_id group by l.id,m.code) q)));
"""
after = f"""update public.modules set status = 'published' where code = '{MODULE['code']}';
update public.lessons set status = 'published' where code in ({q(l['code'] for l in lessons)});
-- Suggested duration = the minutes of the core videos. P06-M05-L06 has none, so it takes its supplementary ones.
update public.lessons l set estimated_effort_minutes = s.mins
from (select lr.lesson_id, sum(r.duration_minutes) mins from public.lesson_resources lr
      join public.resources r on r.id = lr.resource_id where lr.importance = 'core' group by 1) s
where s.lesson_id = l.id and l.code in ({q(core)});
update public.lessons set estimated_effort_minutes = 90 where code = 'P06-M05-L06';
"""
size = -(-len(data) // 4)
parts = [load(data[i:i + size]) for i in range(0, len(data), size)]
open('database/migrations/046_content_batch_4_part_1.sql', 'w').write(
    f"-- {len(items)} approved videos: batch 4 (first group), «لماذا ننام» and «خير القرون». A new module and {len(lessons)} new lessons.\n"
    "-- Generated by scripts/curriculum/build_v8_migration.py. Existing lessons keep their code and id. Safe to run twice.\n"
    + '\n'.join([before] + parts + [after]))
for n, s in [('before', before), ('after', after)] + [(f'p{i+1}', p) for i, p in enumerate(parts)]: open(f'{out}/v8_{n}.sql', 'w').write(s)
print(len(items), 'videos', len(data), 'links', len(lessons), 'new lessons', len(core), 'refreshed', [len(p) for p in parts])
