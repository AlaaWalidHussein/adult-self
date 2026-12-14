# Regenerates src/devotion/adhkarData.js and verifies every hadith text against the source editions.
# Usage: download ara-/eng-{bukhari,muslim,abudawud,tirmidhi,ibnmajah}.min.json from
#   https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions/ (saved as ara-<book>.json / eng-<book>.json)
# and 112/113/114.json from https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/ara-quransimple/
# then: python3 scripts/devotion/gen_adhkar.py <hadith_dir> <quran_dir> src/devotion/adhkarData.js
import json,re,sys
D=sys.argv[1]; Q=sys.argv[2]; OUT=sys.argv[3]
def norm(s):
    s=re.sub(r'[ً-ْٰـۡۖ-ۭ‏‎]','',s)
    s=re.sub('[إأآٱ]','ا',s).replace('ى','ي').replace('ة','ه').replace('ؤ','و').replace('ئ','ي')
    s=re.sub(r'[^ء-ي]','',s)
    return s
cache={}
def hadith(book,num):
    if book not in cache:
        A=json.load(open(f'{D}/ara-{book}.json'));E=json.load(open(f'{D}/eng-{book}.json'))
        cache[book]=(A['hadiths'],{h['hadithnumber']:h for h in E['hadiths']})
    A,E=cache[book]
    k=lambda h:str(h.get('arabicnumber',h['hadithnumber']))
    hs=[h for h in A if k(h)==str(num) or (('.' in k(h)) and k(h).split('.')[0]==str(num))]
    assert hs,(book,num)
    grades=[]
    for h in hs:
        e=E.get(h['hadithnumber'])
        if e: grades+= [f"{g['name']}: {g['grade']}" for g in e.get('grades',[])]
    return ' '.join(h['text'] for h in hs), sorted(set(grades))
def quran(n,only=None):
    vs=json.load(open(f'{Q}/{n}.json'))['chapter']
    if only:
        v=[x for x in vs if x['verse']==only][0]
        num=str(only).translate(str.maketrans('0123456789','٠١٢٣٤٥٦٧٨٩'))
        return f"{v['text']} ﴿{num}﴾"
    out=[]
    for v in vs:
        t=v['text']
        if v['verse']==1 and norm(t).startswith('بسماللهالرحمنالرحيم'):
            i=t.index('حِيمِ')+len('حِيمِ'); t=t[i:].strip()
        num=str(v['verse']).translate(str.maketrans('0123456789','٠١٢٣٤٥٦٧٨٩'))
        out.append(f"{t} ﴿{num}﴾")
    return 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ\n'+' '.join(out)
BOOK={'bukhari':('صحيح البخاري','Sahih al-Bukhari'),'muslim':('صحيح مسلم','Sahih Muslim'),'abudawud':('سنن أبي داود','Sunan Abi Dawud'),'tirmidhi':('جامع الترمذي','Jami at-Tirmidhi'),'ibnmajah':('سنن ابن ماجه','Sunan Ibn Majah')}
SUNNAH={'bukhari':'bukhari','muslim':'muslim','abudawud':'abudawud','tirmidhi':'tirmidhi','ibnmajah':'ibnmajah'}
# (id, when, count, text (exact as shown), segments to verify (None = whole text), refs[(book,num)], meaning_en, note_ar, note_en)
EXTERNAL={
 'ayat_kursi':[{'book':'nasai_kubra','num':None,'ar':'السنن الكبرى للنسائي، والطبراني؛ صحيح الترغيب والترهيب 662','en':"al-Nasa'i (al-Kubra) and al-Tabarani; Sahih al-Targhib 662",'url':'https://en.tohed.com/hadith/sahih-al-targhib-wat-tarhib/662/','grades':['Al-Albani: Sahih']}],
}
TAFSIR={
 'ayat_kursi':[{'ar':'تفسير الشعراوي للآية 255 من سورة البقرة','en':"al-Sha'rawi's tafsir of al-Baqarah 2:255 (Arabic)",'url':'https://www.masrawy.com/islameyat/quran-ayt_elyoum/details/2015/6/16/602579/%D8%AA%D9%81%D8%B3%D9%8A%D8%B1-%D8%A7%D9%84%D8%B4%D8%B9%D8%B1%D8%A7%D9%88%D9%8A-%D9%84%D9%84%D8%A2%D9%8A%D8%A9-255-%D9%85%D9%86-%D8%B3%D9%88%D8%B1%D8%A9-%D8%A7%D9%84%D8%A8%D9%82%D8%B1%D8%A9'}],
}
items=[
 ('ayat_kursi','both',1,'QURAN_KURSI',None,[],
  'Ayat al-Kursi (al-Baqarah 2:255): Allah, there is no god but Him, the Ever-Living, the Sustainer of all; neither drowsiness nor sleep overtakes Him... (meaning, approximate)',
  'في حديث أُبيّ بن كعب رضي الله عنه: «من قالها حين يمسي أُجير منّا حتى يصبح»، صحّحه الألباني. ويذكرها حصن المسلم في أذكار الصباح والمساء. وللتدبّر: تفسير الشيخ الشعراوي للآية.',
  'In the hadith of Ubayy ibn Ka\'b: "whoever recites it in the evening is protected from us until morning" (graded sahih by al-Albani). Hisn al-Muslim lists it for morning and evening.'),
 ('ikhlas_muawwidhat','both',3,'QURAN',None,[('abudawud',5082),('tirmidhi',3575)],
  'Surat al-Ikhlas, al-Falaq and an-Nas, three times each, morning and evening.',
  'تُقرأ سورة الإخلاص والمعوذتان ثلاث مرات صباحًا ومساءً.','Recite al-Ikhlas, al-Falaq and an-Nas three times.'),
 ('asbahna_mulk','morning',1,'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ',
  ['أصبحنا وأصبح الملك لله','والحمد لله لا إله إلا الله وحده لا شريك له','له الملك وله الحمد وهو على كل شيء قدير','رب أعوذ بك من الكسل وسوء الكبر رب أعوذ بك من عذاب في النار وعذاب في القبر','وخير ما بعدها'],[('muslim',2723)],
  'We have entered the morning and all sovereignty belongs to Allah... (meaning, approximate)',
  'في الحديث صيغة المساء، وفيه: «وإذا أصبح قال ذلك أيضًا: أصبحنا وأصبح الملك لله»، فتُبدَّل «الليلة» بـ«اليوم».','The hadith gives the evening wording and says he said the same in the morning with "asbahna"; "night" becomes "day".'),
 ('amsayna_mulk','evening',1,'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ',
  ['أمسينا وأمسى الملك لله والحمد لله لا إله إلا الله وحده لا شريك له','له الملك وله الحمد وهو على كل شيء قدير رب أسألك خير ما في هذه الليلة وخير ما بعدها وأعوذ بك من شر ما في هذه الليلة وشر ما بعدها رب أعوذ بك من الكسل وسوء الكبر رب أعوذ بك من عذاب في النار وعذاب في القبر'],[('muslim',2723)],
  'We have entered the evening and all sovereignty belongs to Allah... (meaning, approximate)','',''),
 ('bika_asbahna','morning',1,'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ',None,[('abudawud',5068)],
  'O Allah, by You we enter the morning and by You we enter the evening, by You we live and by You we die, and to You is the resurrection.','',''),
 ('bika_amsayna','evening',1,'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ',None,[('tirmidhi',3391)],
  'O Allah, by You we enter the evening and by You we enter the morning, by You we live and by You we die, and to You is the resurrection.','',''),
 ('sayyid_istighfar','both',1,'اللَّهُمَّ أَنْتَ رَبِّي، لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ لَكَ بِذَنْبِي، فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',None,[('bukhari',6306)],
  'Sayyid al-Istighfar: O Allah, You are my Lord, there is no god but You; You created me and I am Your servant... forgive me, for none forgives sins but You.','',''),
 ('alim_ghayb','both',1,'اللَّهُمَّ عَالِمَ الْغَيْبِ وَالشَّهَادَةِ، فَاطِرَ السَّمَوَاتِ وَالْأَرْضِ، رَبَّ كُلِّ شَيْءٍ وَمَلِيكَهُ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا أَنْتَ، أَعُوذُ بِكَ مِنْ شَرِّ نَفْسِي، وَمِنْ شَرِّ الشَّيْطَانِ وَشِرْكِهِ',None,[('tirmidhi',3392),('abudawud',5067,'similar')],
  'O Allah, Knower of the unseen and the seen, Originator of the heavens and the earth, Lord and Sovereign of all things... I seek refuge in You from the evil of my soul and from the evil of Satan and his call to associate partners.','',''),
 ('afiyah','both',1,'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي، وَآمِنْ رَوْعَاتِي، اللَّهُمَّ احْفَظْنِي مِنْ بَيْنِ يَدَيَّ، وَمِنْ خَلْفِي، وَعَنْ يَمِينِي، وَعَنْ شِمَالِي، وَمِنْ فَوْقِي، وَأَعُوذُ بِعَظَمَتِكَ أَنْ أُغْتَالَ مِنْ تَحْتِي',
  ['اللهم إني أسألك العافية في الدنيا والآخرة','اللهم إني أسألك العفو والعافية في ديني ودنياي وأهلي ومالي','اللهم استر','عوراتي وآمن روعاتي اللهم احفظني من بين يدي ومن خلفي وعن يميني وعن شمالي ومن فوقي وأعوذ بعظمتك أن أغتال من تحتي'],[('abudawud',5074),('ibnmajah',3871,'similar')],
  'O Allah, I ask You for well-being in this world and the Hereafter... protect me from in front, behind, my right, my left and above. (meaning, approximate)','',''),
 ('bismillah_yadurr','both',3,'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ، وَهُوَ السَّمِيعُ الْعَلِيمُ',None,[('abudawud',5088),('tirmidhi',3388)],
  'In the name of Allah, with whose name nothing on earth or in heaven can cause harm, and He is the All-Hearing, the All-Knowing.','',''),
 ('subhan_adad','morning',3,'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ',None,[('muslim',2726)],
  'Glory and praise be to Allah, as many as His creation, as He is pleased, as weighty as His Throne, and as limitless as His words.',
  'قالها النبي ﷺ ثلاث مرات بعد صلاة الصبح كما في الحديث.','The Prophet ﷺ said these words three times after the dawn prayer, per the hadith.'),
 ('audhu_kalimat','evening',1,'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',None,[('muslim',2709)],
  'I seek refuge in the perfect words of Allah from the evil of what He has created.',
  'ورد في الحديث عند المساء دون تحديد عدد، ويُذكر في بعض الكتب ثلاثًا من رواية أخرى.','The hadith mentions the evening without a count; some books say three times from another narration.'),
 ('subhan_bihamdih_100','both',100,'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',None,[('muslim',2692)],
  'Glory and praise be to Allah. (100 times, morning and evening)','',''),
 ('tahlil_100','morning',100,'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',None,[('bukhari',3293),('muslim',2691)],
  'There is no god but Allah alone, without partner; His is the dominion and His the praise, and He has power over all things.',
  'الحديث: «من قالها في يوم مائة مرة… وكانت له حرزًا من الشيطان يومه ذلك حتى يمسي»، فيُستحب أولَ النهار.','The hadith says "in a day, 100 times... a protection from Satan that day until evening", so it fits the morning.'),
]
out=[]
for (id_,when,count,text,segs,refs,men,nar,nen) in items:
    srcs=[]
    for r in refs:
        b,n=r[0],r[1]; similar=len(r)>2
        t,g=hadith(b,n)
        nt=norm(t)
        if not text.startswith('QURAN') and not similar:
            for s in (segs or [text]):
                assert norm(s) in nt, f'NOT VERIFIED {id_} in {b} {n}: {s}'
        srcs.append({'book':b,'num':n,'ar':BOOK[b][0]+' '+str(n)+(' (بنحوه)' if similar else ''),'en':BOOK[b][1]+' '+str(n)+(' (similar wording)' if similar else ''),'url':f'https://sunnah.com/{SUNNAH[b]}:{n}','grades':[x for x in g if x.startswith('Al-Albani')] if b not in('bukhari','muslim') else []})
    srcs=EXTERNAL.get(id_,[])+srcs
    if text=='QURAN_KURSI':
        text=quran(2,255); quranRef='البقرة (2): 255'
    elif text=='QURAN':
        text='\n\n'.join(quran(n) for n in (112,113,114)); quranRef='الإخلاص (112)، الفلق (113)، الناس (114)'
    else: quranRef=None
    out.append({'id':id_,'when':when,'count':count,'text':text,'quran':quranRef,'meaning_en':men,'note':{'ar':nar,'en':nen} if nar else None,'sources':srcs,'tafsir':TAFSIR.get(id_,[])})
    print('verified',id_)
hdr='''// AUTO-GENERATED by scripts in the devotion PR. Do not hand-edit texts.
// Every hadith text below was checked (diacritics-insensitive substring match) against
// the Arabic hadith editions in github.com/fawazahmed0/hadith-api, and Quran text comes
// from the Tanzil "simple" edition via github.com/fawazahmed0/quran-api.
// Selection follows the morning/evening chapter found in Hisn al-Muslim (Sa'id al-Qahtani),
// limited to narrations in the Sahihayn or graded Sahih/Hasan by al-Albani in the editions above.
// English lines are approximate meanings, not scripture; they need human review before publishing.
'''
open(OUT,'w').write(hdr+'export const ADHKAR = '+json.dumps(out,ensure_ascii=False,indent=1)+';\n')
