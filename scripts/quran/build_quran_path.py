"""Build the Quran & Sunnah companionship path data.

Usage:
  python3 -I scripts/quran/build_quran_path.py <src_dir> <repo_root> [--sql <out_dir>]

<src_dir> must hold, downloaded from github.com/fawazahmed0:
  quran-api/1/editions/ara-quranuthmanienc.min.json   -> ara-quranuthmanienc.json  (Uthmani Hafs, KFGQPC encoding)
  quran-api/1/editions/ara-kingfahadquranc.min.json   -> ara-kingfahadquranc.json  (التفسير الميسر, King Fahd Complex)
  quran-api/1/info.json                               -> info.json (pages, juz)
  hadith-api/1/editions/ara-bukhari.min.json, ara-muslim.min.json -> ara-bukhari.json, ara-muslim.json
and semar/s1..s114.json from github.com/semarketir/quranjson (independent Quran text for cross-check).

Nothing religious is typed by hand: Quran, tafsir and hadith texts are copied from these files.
The script stops if the two Quran sources disagree on any verse's consonant skeleton, or if
a hadith search phrase does not match exactly one narration (or the first of several).
"""
import json, os, re, sys, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from path_items_spec import TADABBUR, DUA, SUNNAH

src, root = sys.argv[1], sys.argv[2]
sql_out = sys.argv[sys.argv.index('--sql') + 1] if '--sql' in sys.argv else None
J = lambda f: json.load(open(os.path.join(src, f), encoding='utf-8'))

quran = {(v['chapter'], v['verse']): v['text'].strip() for v in J('ara-quranuthmanienc.json')['quran']}
tafsir = {(v['chapter'], v['verse']): v['text'].strip() for v in J('ara-kingfahadquranc.json')['quran']}
info = J('info.json')
assert len(quran) == 6236 and len(tafsir) == 6236

def skel(s):
    s = unicodedata.normalize('NFKD', s)
    for a, b in [('ٱ','ا'),('ٰ','ا'),('ى','ي'),('ی','ي'),('ۦ','ي'),('ۥ','و'),('أ','ا'),('إ','ا'),('آ','ا'),('ؤ','و'),('ئ','ي'),('ة','ه')]:
        s = s.replace(a, b)
    s = ''.join(c for c in s if 'ء' <= c <= 'ي' and c not in 'ءـ')
    return s.replace('ا', '').replace('و', '').replace('ي', '')

bad = 0
for i in range(1, 115):
    for k, t in J(f'semar/s{i}.json')['verse'].items():
        a = int(k.split('_')[1])
        if a and skel(quran[(i, a)]) != skel(t):
            bad += 1; print('QURAN MISMATCH', i, a)
assert bad == 0, 'Quran sources disagree'
print('Quran text: 6236 verses agree with the independent source')

surahs, ayahs = [], []
for ch in info['chapters']:
    name = ch['arabicname'].split(' ', 1)[1] if ' ' in ch['arabicname'] else ch['arabicname']
    name = re.sub('[ً-ْٰ]', '', name)
    surahs.append({'n': ch['chapter'], 'ar': name, 'en': ch['name'], 'count': len(ch['verses']), 'rev': ch['revelation']})
    for v in ch['verses']:
        ayahs.append({'s': ch['chapter'], 'a': v['verse'], 'p': v['page'], 'j': v['juz'],
                      't': quran[(ch['chapter'], v['verse'])], 'm': tafsir[(ch['chapter'], v['verse'])]})
assert len(ayahs) == 6236 and max(x['p'] for x in ayahs) == 604

def ref(r):
    s, a = r.split(':'); a1, a2 = (a.split('-') + [a])[:2]
    s, a1, a2 = int(s), int(a1), int(a2)
    for a in range(a1, a2 + 1): assert (s, a) in quran, r
    return s, a1, a2

STRIP = set('ًٌٍَُِّْٰـ‏‎،,.:;"«»()[]!؟?-')
MAP = {'أ':'ا','إ':'ا','آ':'ا','ٱ':'ا','ى':'ي','ة':'ه'}
def normmap(s):
    out, idx = [], []
    for i, c in enumerate(s):
        if c in STRIP: continue
        c = MAP.get(c, c)
        if c.isspace():
            if out and out[-1] == ' ': continue
            c = ' '
        out.append(c); idx.append(i)
    return ''.join(out), idx
hadith = {k: J(f'ara-{k}.json')['hadiths'] for k in ['bukhari', 'muslim']}
COL_AR = {'bukhari': 'صحيح البخاري', 'muslim': 'صحيح مسلم'}
def clean(t): return re.sub(r'\s+', ' ', re.sub('[‏‎"]', '', t)).strip(' .‏')

items, order = [], 0
for r, q, act in TADABBUR:
    s, a1, a2 = ref(r); order += 1
    items.append({'id': f'tadabbur:{s}:{a1}-{a2}', 'kind': 'tadabbur', 'surah': s, 'ayah_from': a1, 'ayah_to': a2,
                  'reflection': {'ar': q}, 'action': {'ar': act}, 'display_order': order,
                  'source_url': f'https://quran.com/{s}/{a1}-{a2}'})
for r, title in DUA:
    s, a1, a2 = ref(r); order += 1
    assert 'رب' in skel(''.join(quran[(s, a)] for a in range(a1, a2 + 1))) or r in ('21:87', '40:44'), r
    items.append({'id': f'dua:{s}:{a1}-{a2}', 'kind': 'dua', 'surah': s, 'ayah_from': a1, 'ayah_to': a2,
                  'title': {'ar': title}, 'display_order': order, 'source_url': f'https://quran.com/{s}/{a1}-{a2}'})
for key, kind, col, phrase, title, act in SUNNAH:
    k, _ = normmap(phrase); hits = []
    for h in hadith[col]:
        n, idx = normmap(h['text']); p = n.find(k)
        if p >= 0:
            e = idx[p + len(k) - 1] + 1
            while e < len(h['text']) and 'ً' <= h['text'][e] <= 'ْ': e += 1
            hits.append((h, idx[p], e))
    assert hits, 'hadith not found: ' + key
    h, a, b = hits[0]
    num = str(h['hadithnumber']) if col == 'bukhari' else str(h['arabicnumber']).split('.')[0]
    order += 1
    q = clean(h['text'][a:b])
    items.append({'id': f'{kind}:{key}', 'kind': kind, 'title': {'ar': title}, 'action': {'ar': act},
                  'hadith_collection': COL_AR[col], 'hadith_number': num,
                  'hadith_excerpt': q,
                  'grading': 'صحيح (' + COL_AR[col] + ')', 'display_order': order,
                  'source_url': (f'https://sunnah.com/bukhari:{num}' if col == 'bukhari'
                                 else 'https://dorar.net/hadith/search?q=' + __import__('urllib.parse').parse.quote(' '.join(k.split()[:6])))})
print('items:', {k: sum(1 for x in items if x['kind'] == k) for k in ['tadabbur', 'dua', 'sunnah', 'dhikr']})

out = os.path.join(root, 'database', 'content', 'quran')
os.makedirs(out, exist_ok=True)
json.dump({'source': 'github.com/fawazahmed0/quran-api editions ara-quranuthmanienc (Quran, Uthmani Hafs) and ara-kingfahadquranc (التفسير الميسر); cross-checked with github.com/semarketir/quranjson',
           'surahs': surahs, 'ayahs': ayahs}, open(os.path.join(out, 'quran_uthmani_muyassar.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
json.dump(items, open(os.path.join(out, 'path_items.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

if sql_out:
    os.makedirs(sql_out, exist_ok=True)
    lit = lambda v: 'null' if v is None else ("'" + str(v).replace("'", "''") + "'")
    js = lambda v: 'null' if v is None else lit(json.dumps(v, ensure_ascii=False)) + '::jsonb'
    with open(os.path.join(sql_out, '00_surahs.sql'), 'w') as f:
        f.write('insert into public.quran_surahs(number,name_ar,name_en,ayah_count,revelation) values\n' +
                ',\n'.join(f"({x['n']},{lit(x['ar'])},{lit(x['en'])},{x['count']},{lit(x['rev'])})" for x in surahs) +
                '\non conflict (number) do update set name_ar=excluded.name_ar,name_en=excluded.name_en,ayah_count=excluded.ayah_count,revelation=excluded.revelation;\n')
    chunk, n, size = [], 1, 0
    def flush():
        global chunk, n, size
        if not chunk: return
        with open(os.path.join(sql_out, f'{n:02d}_ayahs.sql'), 'w') as f:
            f.write('insert into public.quran_ayahs(surah,ayah,page,juz,text_uthmani,tafsir_muyassar) values\n' + ',\n'.join(chunk) +
                    '\non conflict (surah,ayah) do update set page=excluded.page,juz=excluded.juz,text_uthmani=excluded.text_uthmani,tafsir_muyassar=excluded.tafsir_muyassar;\n')
        chunk, n, size = [], n + 1, 0
    for x in ayahs:
        row = f"({x['s']},{x['a']},{x['p']},{x['j']},{lit(x['t'])},{lit(x['m'])})"
        chunk.append(row); size += len(row.encode())
        if size > 700_000: flush()
    flush()
    with open(os.path.join(sql_out, '99_items.sql'), 'w') as f:
        f.write('insert into public.companionship_items(id,kind,title,surah,ayah_from,ayah_to,hadith_collection,hadith_number,hadith_excerpt,hadith_full,grading,reflection,action,source_url,display_order,status,text_check) values\n' +
                ',\n'.join('(' + ','.join([lit(x['id']), lit(x['kind']), js(x.get('title')), str(x.get('surah') or 'null'), str(x.get('ayah_from') or 'null'), str(x.get('ayah_to') or 'null'),
                                           lit(x.get('hadith_collection')), lit(x.get('hadith_number')), lit(x.get('hadith_excerpt')), lit(x.get('hadith_full')), lit(x.get('grading')),
                                           js(x.get('reflection')), js(x.get('action')), lit(x.get('source_url')), str(x['display_order']), "'published'",
                                           lit('نص مطابق آليًا للمصدر (build_quran_path.py)')]) + ')' for x in items) +
                '\non conflict (id) do update set kind=excluded.kind,title=excluded.title,surah=excluded.surah,ayah_from=excluded.ayah_from,ayah_to=excluded.ayah_to,hadith_collection=excluded.hadith_collection,hadith_number=excluded.hadith_number,hadith_excerpt=excluded.hadith_excerpt,hadith_full=excluded.hadith_full,grading=excluded.grading,reflection=excluded.reflection,action=excluded.action,source_url=excluded.source_url,display_order=excluded.display_order,text_check=excluded.text_check;\n')
    print('sql written to', sql_out, sorted(os.listdir(sql_out)))
