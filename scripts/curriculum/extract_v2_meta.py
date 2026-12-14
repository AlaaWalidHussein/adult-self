"""One-off: look up title/channel/duration of the v2 additions in the YouTube export.
Usage: python3 -I scripts/curriculum/extract_v2_meta.py <dir with raw/*.jsonl> [v2|v3]
Writes database/content/content_map_<v>_additions.json (rows of v2_additions.A / v3_review.A with metadata)."""
import json, glob, re, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'scripts', 'curriculum'))
import importlib
VER = sys.argv[2] if len(sys.argv) > 2 else 'v2'
V = importlib.import_module({'v2': 'v2_additions', 'v3': 'v3_review'}[VER])
want = {r[1] for r in V.A if not r[1].startswith('url:')}
meta = {}
def dur(d):
    m = re.match(r'PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?', d or '')
    return int(m.group(1) or 0) * 60 + int(m.group(2) or 0) + (1 if int(m.group(3) or 0) >= 30 else 0)
for f in glob.glob(os.path.join(sys.argv[1], 'raw', '*.jsonl')):
    for line in open(f, encoding='utf-8'):
        try: d = json.loads(line)
        except Exception: continue
        if d.get('id') in want and d['id'] not in meta:
            meta[d['id']] = dict(title=d['title'], channel=(d.get('channel') or '').strip(), minutes=max(1, dur(d.get('duration'))))
missing = want - set(meta)
assert not missing, missing
rows = []
for code, vid, reg, role, imp, summ, why in V.A:
    m = meta.get(vid, {})
    rows.append(dict(lesson=code, video_id=None if vid.startswith('url:') else vid,
                     url=vid[4:] if vid.startswith('url:') else f'https://www.youtube.com/watch?v={vid}',
                     registry_no=reg, role=role, importance=imp, summary=summ, why=why, **m))
json.dump(rows, open(os.path.join(ROOT, f'database/content/content_map_{VER}_additions.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(rows), 'rows')
