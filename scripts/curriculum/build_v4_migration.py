"""Builds database/content/curriculum_plan_v4_delta.json and database/migrations/040_content_map_v4.sql
from v4_transcript_review.py. Minutes/channels for batch 1 come from /tmp/meta.json (YouTube Data API)."""
import json, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from v4_transcript_review import R, B1, SPLITS, MH_NOTICE, EN

REF = "ولو بتمر بأفكار عن الموت أو إيذاء نفسك، كلّم مختص نفسي أو حد تثق فيه فورًا."
p = json.load(open('database/content/curriculum_plan.json'))
meta = json.load(open(sys.argv[1] if len(sys.argv) > 1 else '/tmp/meta.json'))
L = {l['code']: l for l in p['lessons']}
have = {v['video_id'] for v in p['videos']}
res, les = {}, {}

def secs(t):
    s = 0
    for x in t.split(':'): s = s * 60 + int(x)
    return s

def note(text, flags, death=False):
    if 'mh' in flags:
        text = f"⚠️ {MH_NOTICE}" + (f" {REF}" if death else "") + "\n" + text
    if 'adv' in flags:
        text = "مستوى متقدم.\n" + text
    return text

def add(lc, key, imp, role, summ, why):
    b = L[lc]
    e = les.setdefault(lc, {k: b[k] for k in b if k != 'videos'} | {'videos': []})
    mx = max([x['display_order'] for x in b.get('videos', [])] + [0])
    e['videos'].append(dict(key=key, display_order=mx + 10 + len(e['videos']), learning_role=role, importance=imp,
        resource_role='core' if imp == 'core' else 'supplementary', suggested_week=b['suggested_week'],
        summary=summ, why_selected=why, link_confidence='مقبول: مراجعة 24 ديسمبر 2026'))

def yt(vid, title, ch, mins, fmt, reg):
    assert vid not in have, vid
    res['yt:' + vid] = dict(key='yt:' + vid, type='video', video_id=vid, url='https://www.youtube.com/watch?v=' + vid,
        title=title, channel=ch, minutes=mins, format=fmt, registry_no=reg, language='en' if vid in EN else 'ar', domain='islamic')

for (lc, vid, reg, role, imp, mins, ch, title, fmt, summ, why, nk) in R:
    yt(vid, title, ch, mins, fmt, reg)
    add(lc, 'yt:' + vid, imp, role, note(summ, nk or '', death=True), why)
titles = {}
for (lc, vid, imp, role, title, fmt, summ, why, fl) in B1:
    mins, ch = meta[vid]
    yt(vid, title, ch, mins, fmt, None); titles[vid] = (title, ch, fmt)
    add(lc, 'yt:' + vid, imp, role, note(summ, fl), why)
for (lc, vid, t, summ, fl) in SPLITS:
    title, ch, fmt = titles[vid]
    url = f'https://www.youtube.com/watch?v={vid}&t={secs(t)}s'
    res['url:' + url] = dict(key='url:' + url, type='video', video_id=None, url=url, title=f'{title} (جزء من {t})',
        channel=ch, minutes=None, format=fmt, registry_no=None, language='ar', domain='islamic')
    add(lc, 'url:' + url, 'supplementary', 'understanding', note(summ, fl), 'جزء مقسّم بالتوقيت من مراجعتك (دفعة 1)')

plan = {'source': 'content map v4 (2026-12-24)', 'pillars': [], 'modules': [], 'lessons': list(les.values()),
        'videos': list(res.values()), 'links': [], 'evidence': []}
json.dump(plan, open('database/content/curriculum_plan_v4_delta.json', 'w'), ensure_ascii=False, indent=1)
open('database/migrations/040_content_map_v4.sql', 'w').write(
    "-- Content map v4 (2026-12-24): videos approved after the transcript review and the owner's batch 1,\n"
    "-- plus timestamped parts of split videos. Delta load through _load_content_map (014); lessons exist and are published.\n"
    "select public._load_content_map($plan$" + json.dumps(plan, ensure_ascii=False) + "$plan$::jsonb);\n")
print(len(res), 'resources', sum(len(l['videos']) for l in les.values()), 'links', len(les), 'lessons')
