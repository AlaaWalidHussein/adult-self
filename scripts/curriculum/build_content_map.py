"""Build the curriculum seed from the approved video content map.

Inputs  : database/content/content_map.json   (rows of the approved sheet "خريطة المواد", 352 videos)
          scripts/curriculum/structure.py      (pillars/modules from sheet "الهيكل المقترح" + English titles)
          scripts/curriculum/v2_additions.py + database/content/content_map_v2_additions.json (v2: sources spread)
          scripts/curriculum/v3_review.py + database/content/content_map_v3_additions.json (v3: second review, merges, brain module)
          database/content/nawawi40_ara.json   (Forty Nawawi text, fawazahmed0/hadith-api, for Dorar review)
Outputs : database/content/curriculum_plan.json (pillars, modules, lessons, resources, evidence; what gets loaded)
          database/migrations/015_seed_content_map.sql (calls public._load_content_map(plan))

Run: python3 -I scripts/curriculum/build_content_map.py  (from the repo root)
"""
import json, re, sys, os
from collections import OrderedDict
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'scripts', 'curriculum'))
import structure as S
import v2_additions as V2
import v3_review as V3
from dorar_check import DORAR, DISPUTED, EXPLAIN

rows = json.load(open(os.path.join(ROOT, 'database/content/content_map.json'), encoding='utf-8'))
assert len(rows) == 352 and all(r['review_status'] == 'مقبول' for r in rows)
v2rows = json.load(open(os.path.join(ROOT, 'database/content/content_map_v2_additions.json'), encoding='utf-8'))
v3rows = json.load(open(os.path.join(ROOT, 'database/content/content_map_v3_additions.json'), encoding='utf-8'))
for r in v3rows: r['v3'] = True
# Registry 11 is the Beautiful Names playlist; its videos were filed under the channel (30) in v1.
ASMA_PLAYLIST = {'P02-M03'}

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

for code, slug, ar, en, q, qen, imp, phase, dom in V3.NEW_MODULES:
    modules[code] = dict(code=code, pillar=code[:3], slug=slug, title={'ar': ar, 'en': en},
                         central_question={'ar': q, 'en': qen}, importance=imp, launch_phase=phase,
                         challenge_domain=dom, display_order=int(code[-2:]))
for code, ph in V3.PHASES.items():
    modules[code]['launch_phase'] = ph

for r in rows:
    ar, en = lesson_key(r)
    k = (r['module'], ar)
    if k not in lessons:
        n = sum(1 for kk in lessons if kk[0] == r['module']) + 1
        lessons[k] = dict(code=f"{r['module']}-L{n:02d}", module=r['module'], display_order=n,
                          slug=None, title={'ar': ar, 'en': en}, videos=[])
    lessons[k]['videos'].append(r)

out_lessons = []
for mod, code, ar, en, week in V2.NEW_LESSONS + V3.NEW_LESSONS:
    n = sum(1 for kk in lessons if kk[0] == mod) + 1
    assert code == f"{mod}-L{n:02d}", code
    lessons[(mod, ar)] = dict(code=code, module=mod, display_order=n, slug=None, title={'ar': ar, 'en': en}, videos=[], week=week)
by_code = {L['code']: L for L in lessons.values()}
V2_NOTE = 'إضافة النسخة الثانية (توزيع المصادر): اختيرت من العنوان ولم تُشاهد بعد'
for r in v2rows + v3rows:
    L = by_code[r['lesson']]
    L.setdefault('extra', []).append(r)
for code, (ar, en) in V3.RENAMES.items():
    by_code[code]['title'] = {'ar': ar, 'en': en}
V3_NOTE = 'إضافة المراجعة الثالثة: اختيرت من العنوان ولم تُشاهد بعد'
REMOVED = set(V3.REMOVE)

for (mod, ar), L in lessons.items():
    assert L['title']['en'] or mod.startswith('P01'), (mod, ar)
    vids = [v for v in L['videos'] if (L['code'], 'yt:' + v['video_id']) not in REMOVED]
    extra = L.get('extra', [])
    week = min([int(v['week']) for v in (vids or L['videos'])] or [L.get('week')])
    core = [v for v in vids if v['importance'] == 'أساسي'] or vids or [x for x in extra if x['importance'] == 'core']
    lv = []
    j = 0
    for j, v in enumerate(sorted(vids, key=lambda v: (v['order'], v['n'])), 1):
        lv.append(dict(key='yt:' + v['video_id'], display_order=10 + j,
                       learning_role=ROLE[v['role']], importance=IMP[v['importance']],
                       resource_role=RES_ROLE[IMP[v['importance']]], suggested_week=int(v['week']),
                       summary=v['summary'], why_selected=v['why'], link_confidence=v['confidence'],
                       map_row=int(v['n'])))
    imp_rank = {'core': 0, 'supplementary': 1, 'enrichment': 2}
    for x in sorted(extra, key=lambda x: imp_rank[x['importance']]):
        j += 1
        key = 'yt:' + x['video_id'] if x['video_id'] else 'url:' + x['url']
        lv.append(dict(key=key, display_order=10 + j, learning_role=x['role'], importance=x['importance'],
                       resource_role=RES_ROLE[x['importance']], suggested_week=week,
                       summary=x['summary'], why_selected=x['why'], link_confidence=V3_NOTE if x.get('v3') else V2_NOTE))
    ref = []
    if L['code'] in V2.SURAH:
        num, name = V2.SURAH[L['code']]
        ref.append(dict(key=f'url:https://quran.com/{num}', display_order=90, learning_role='foundation', importance='supplementary',
                        resource_role='reference', suggested_week=week,
                        summary=f'نص سورة {name} وتلاواتها وتفاسيرها على Quran.com. المخرج: يقرأ السورة كاملة مع التفسير الميسر.',
                        why_selected='مصدر نص القرآن المعتمد في السجل (58).', link_confidence=V2_NOTE))
    hm = re.match(r'P02-M02-L(\d+)$', L['code'])
    if hm:
        n = int(hm.group(1))
        ref.append(dict(key=f'url:https://sunnah.com/nawawi40:{n}', display_order=90, learning_role='foundation', importance='supplementary',
                        resource_role='reference', suggested_week=week,
                        summary=f'نص الحديث {n} من الأربعين النووية بالعربية والإنجليزية على Sunnah.com. المخرج: يقرأ نص الحديث قبل الشرح.',
                        why_selected='مصدر نصوص الحديث في السجل (60).', link_confidence=V2_NOTE))
    lv += ref
    allv = vids + extra
    out_lessons.append(dict(code=L['code'], module=mod, display_order=L['display_order'],
                            slug=L['code'].lower(), title=L['title'],
                            suggested_week=week,
                            estimated_effort_minutes=int(sum(v.get('minutes') or 0 for v in core)) or 20,
                            videos=lv))

videos = OrderedDict()
for r in rows:
    if r['video_id'] in videos: continue
    lang = 'en' if r['channel'] in ('Stanford Online',) else 'ar'
    pil = r['module'][:3]
    dom = ('islamic' if pil in ('P01', 'P02', 'P03') else 'psychological' if pil == 'P04' or 'تثقيف نفسي' in r['format']
           else 'scientific' if r['module'] == 'P07-M03' else 'general')
    reg = 11 if r['module'] in ASMA_PLAYLIST and int(r['registry_no']) == 30 and 'أسماء الله' in r['title'] else int(r['registry_no'])
    videos[r['video_id']] = dict(key='yt:' + r['video_id'], type='video', video_id=r['video_id'], url=f"https://www.youtube.com/watch?v={r['video_id']}",
                                 title=r['title'], channel=r['channel'], minutes=int(r['minutes']),
                                 format=r['format'], registry_no=reg, language=lang, domain=dom)

DOM = {'P01': 'islamic', 'P02': 'islamic', 'P03': 'islamic', 'P04': 'psychological', 'P05': 'psychological'}
links = OrderedDict()
for r in v2rows + v3rows:
    if r['video_id']:
        if r['video_id'] not in videos:
            videos[r['video_id']] = dict(key='yt:' + r['video_id'], type='video', video_id=r['video_id'], url=r['url'],
                                         title=r['title'], channel=r['channel'], minutes=r['minutes'], format='فيديو',
                                         registry_no=r['registry_no'], language='en' if r['registry_no'] in (56, 57) else 'ar',
                                         domain=DOM.get(r['lesson'][:3], 'general'))
    elif r['url'] in V3.LINKS:
        t, ch, fmt, reg, dom = V3.LINKS[r['url']]
        links['url:' + r['url']] = dict(key='url:' + r['url'], type='website', url=r['url'], title=t, channel=ch, minutes=None,
                                        format=fmt, registry_no=reg, language='ar', domain=dom)
    else:
        links['url:' + r['url']] = dict(key='url:' + r['url'], type='course', url=r['url'], title='رحلة التعافي: الخطوات الاثنتا عشرة من الفهم إلى العمل',
                                        channel='د. عماد رشاد عثمان', minutes=None, format='برنامج مجاني بالتسجيل', registry_no=r['registry_no'],
                                        language='ar', domain='psychological')
for code, (num, name) in V2.SURAH.items():
    links[f'url:https://quran.com/{num}'] = dict(key=f'url:https://quran.com/{num}', type='website', url=f'https://quran.com/{num}',
                                                  title=f'سورة {name} على Quran.com', channel='Quran.com', minutes=None, format='نص وتلاوة وتفسير',
                                                  registry_no=58, language='ar', domain='islamic')
nawawi = json.load(open(os.path.join(ROOT, 'database/content/nawawi40_ara.json'), encoding='utf-8'))['hadiths']
evidence = []
for h in nawawi:
    n = h['hadithnumber']
    links[f'url:https://sunnah.com/nawawi40:{n}'] = dict(key=f'url:https://sunnah.com/nawawi40:{n}', type='website', url=f'https://sunnah.com/nawawi40:{n}',
                                                          title=f'الأربعون النووية: الحديث {n} على Sunnah.com', channel='Sunnah.com', minutes=None,
                                                          format='نص الحديث', registry_no=60, language='ar', domain='islamic')
    text = h['text'].strip()
    cut = max(text.rfind('رَوَاهُ'), text.rfind('رواه'))
    takhrij = text[cut:].strip() if cut > 0 else ''
    from urllib.parse import quote
    plain = re.sub('[\u064B-\u0652\u0640]', '', text)
    matn = re.search(r'["“]([^"”]{12,})', plain)
    if matn:
        body = matn.group(1)
    else:
        k = plain.find('صلى الله عليه')
        body = plain[plain.find(':', k) + 1:] if k >= 0 and plain.find(':', k) > 0 else plain
    probe = ' '.join(re.sub(r'[^\u0621-\u064A ]', ' ', body).split()[:7])
    mh, book, num, verdict, dnote = DORAR[n]
    evidence.append(dict(key=f'nawawi40:{n}', lesson=f'P02-M02-L{n:02d}', number=str(n), text_ar=text,
                         collection='الأربعون النووية', grading=f'{verdict} ({mh}، {book} {num}) حسب الدرر السنية',
                         source_title=f'الأربعون النووية، الحديث {n}',
                         source_url=f'https://sunnah.com/nawawi40:{n}',
                         scholarly_disagreement=({'ar': EXPLAIN[n]} if n in EXPLAIN else {}),
                         verification_status='verified',
                         context_notes={'ar': 'النص والتخريج كما في متن الأربعين النووية (نسخة fawazahmed0/hadith-api). الدرجة نُقلت من الدرر السنية يوم 2026-12-14 (حكم المحدث المذكور، لا حكم المنصة). لم يُقارن النص حرفا بحرف. اعتمدت صاحبة المنصة عرض الأحاديث الـ42 مع توضيح الخلاف (2026-12-14).',
                                        'dorar': {'muhaddith': mh, 'book': book, 'number': num, 'verdict': verdict, 'checked': '2026-12-14'},
                                        'dorar_note': dnote,
                                        'needs_scholar_decision': n in DISPUTED,
                                        'takhrij_by_nawawi': takhrij,
                                        'dorar_search': 'https://dorar.net/hadith/search?q=' + quote(probe)}))

plan = dict(source='Approved content map, sheet خريطة المواد (352 rows, all مقبول), 2026-12-14',
            pillars=list(pillars.values()), modules=list(modules.values()),
            lessons=out_lessons, videos=list(videos.values()), links=list(links.values()), evidence=evidence)
json.dump(plan, open(os.path.join(ROOT, 'database/content/curriculum_plan.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, indent=1)

js = json.dumps(plan, ensure_ascii=False, separators=(',', ':'))
assert '$plan$' not in js
sql = ("-- 015_seed_content_map: load the approved video content map into the curriculum.\n"
       "-- Generated by scripts/curriculum/build_content_map.py from database/content/curriculum_plan.json.\n"
       "-- Everything stays 'draft'. Idempotent: safe to run again.\n"
       "select public._load_content_map($plan$" + js + "$plan$::jsonb);\n")
open(os.path.join(ROOT, 'database/migrations/015_seed_content_map.sql'), 'w', encoding='utf-8').write(sql)
print('pillars', len(pillars), 'modules', len(modules), 'lessons', len(out_lessons),
      'lesson-videos', sum(len(l['videos']) for l in out_lessons), 'videos', len(videos), 'links', len(links), 'evidence', len(evidence), 'sql bytes', len(sql.encode()))
