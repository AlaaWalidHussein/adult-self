"""Build the curriculum seed from the approved video content map.

Inputs  : database/content/content_map.json   (rows of the approved sheet "خريطة المواد", 352 videos)
          scripts/curriculum/structure.py      (pillars/modules from sheet "الهيكل المقترح" + English titles)
Outputs : database/content/curriculum_plan.json (pillars, modules, lessons, lesson videos; what gets loaded)
          database/migrations/014_seed_content_map.sql (calls public._load_content_map(plan))

Run: python3 -I scripts/curriculum/build_content_map.py  (from the repo root)
"""
import json, re, sys, os
from collections import OrderedDict
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'scripts', 'curriculum'))
import structure as S

rows = json.load(open(os.path.join(ROOT, 'database/content/content_map.json'), encoding='utf-8'))
assert len(rows) == 352 and all(r['review_status'] == 'مقبول' for r in rows)

ROLE = {'تأسيس': 'foundation', 'فهم': 'understanding', 'تطبيق': 'application', 'مراجعة وتأمل': 'reflection'}
IMP = S.IMP
RES_ROLE = {'core': 'core', 'supplementary': 'supplementary', 'enrichment': 'supplementary'}

def lesson_key(r):
    """Return (module, sort-key-in-sheet, ar title, en title) for a row."""
    mod, lab = r['module'], r['lesson']
    m = re.match(r'L(\d+) (.+)$', lab)
    if mod == 'P02-M01' and lab.startswith('L03 مقاصد السور: '):
        s = lab.split(': ', 1)[1]
        return ('سورة ' + s + ': مقاصدها', 'Surah ' + S.SURAH_EN[s] + ': Its Aims')
    if mod == 'P02-M02':
        h = re.match(r'الحديث (\d+): (.+)$', lab)
        n = int(h.group(1))
        ar = f'الحديث {n}: ' + ('قضاء الحوائج وطريق العلم' if n == 36 else h.group(2))
        return (ar, f'Hadith {n}: {S.HADITH_EN[n]}')
    if mod == 'P02-M04' and lab == 'L02 السيرة متسلسلة':
        return S.SEERAH[int(r['week'])]
    if mod == 'P02-M04' and lab == 'L03 قصص الأنبياء':
        return S.PROPHETS[int(r['week'])]
    ar = m.group(2)
    if mod == 'P02-M03':
        k = re.match(r'معاني الأسماء الحسنى \((\d+)\)', ar)
        if k:
            return (ar, f'{S.NAMES_EN} ({k.group(1)})')
    return (ar, S.LEN.get(ar))

pillars = OrderedDict(); modules = OrderedDict(); lessons = OrderedDict()
for i, (code, slug, ar, en) in enumerate(S.P, 1):
    pillars[code] = dict(code=code, slug=slug, title={'ar': ar, 'en': en}, display_order=i)
for code, (ar, q, imp, phase, dom) in S.MS.items():
    p = code[:3]
    slug, en, qen = S.M.get(code, (None, None, None))
    modules[code] = dict(code=code, pillar=p, slug=slug, title={'ar': ar, 'en': en} if en else None,
                         central_question={'ar': q, 'en': qen} if qen else None,
                         importance=IMP[imp], launch_phase=phase, challenge_domain=dom,
                         display_order=int(code[-2:]))

for r in rows:
    ar, en = lesson_key(r)
    k = (r['module'], ar)
    if k not in lessons:
        n = sum(1 for kk in lessons if kk[0] == r['module']) + 1
        lessons[k] = dict(code=f"{r['module']}-L{n:02d}", module=r['module'], display_order=n,
                          slug=None, title={'ar': ar, 'en': en}, videos=[])
    lessons[k]['videos'].append(r)

out_lessons = []
for (mod, ar), L in lessons.items():
    assert L['title']['en'] or mod.startswith('P01'), (mod, ar)
    vids = L['videos']
    core = [v for v in vids if v['importance'] == 'أساسي'] or vids
    lv = []
    for j, v in enumerate(sorted(vids, key=lambda v: (v['order'], v['n'])), 1):
        lv.append(dict(video_id=v['video_id'], display_order=10 + j,
                       learning_role=ROLE[v['role']], importance=IMP[v['importance']],
                       resource_role=RES_ROLE[IMP[v['importance']]], suggested_week=int(v['week']),
                       summary=v['summary'], why_selected=v['why'], link_confidence=v['confidence'],
                       map_row=int(v['n'])))
    out_lessons.append(dict(code=L['code'], module=mod, display_order=L['display_order'],
                            slug=L['code'].lower(), title=L['title'],
                            suggested_week=min(int(v['week']) for v in vids),
                            estimated_effort_minutes=int(sum(v['minutes'] for v in core)),
                            videos=lv))

videos = OrderedDict()
for r in rows:
    if r['video_id'] in videos: continue
    lang = 'en' if r['channel'] in ('Stanford Online',) else 'ar'
    pil = r['module'][:3]
    dom = ('islamic' if pil in ('P01', 'P02', 'P03') else 'psychological' if pil == 'P04' or 'تثقيف نفسي' in r['format']
           else 'scientific' if r['module'] == 'P07-M03' else 'general')
    videos[r['video_id']] = dict(video_id=r['video_id'], url=f"https://www.youtube.com/watch?v={r['video_id']}",
                                 title=r['title'], channel=r['channel'], minutes=int(r['minutes']),
                                 format=r['format'], registry_no=int(r['registry_no']), language=lang, domain=dom)

plan = dict(source='Approved content map, sheet خريطة المواد (352 rows, all مقبول), 2026-12-14',
            pillars=list(pillars.values()), modules=list(modules.values()),
            lessons=out_lessons, videos=list(videos.values()))
json.dump(plan, open(os.path.join(ROOT, 'database/content/curriculum_plan.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, indent=1)

js = json.dumps(plan, ensure_ascii=False, separators=(',', ':'))
assert '$plan$' not in js
sql = ("-- 014_seed_content_map: load the approved video content map into the curriculum.\n"
       "-- Generated by scripts/curriculum/build_content_map.py from database/content/curriculum_plan.json.\n"
       "-- Everything stays 'draft'. Idempotent: safe to run again.\n"
       "select public._load_content_map($plan$" + js + "$plan$::jsonb);\n")
open(os.path.join(ROOT, 'database/migrations/014_seed_content_map.sql'), 'w', encoding='utf-8').write(sql)
print('pillars', len(pillars), 'modules', len(modules), 'lessons', len(out_lessons),
      'lesson-videos', sum(len(l['videos']) for l in out_lessons), 'videos', len(videos), 'sql bytes', len(sql.encode()))
