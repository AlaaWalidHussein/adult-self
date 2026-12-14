-- 034: Reflection prompts of the tadabbur verses compared with al-Shaarawi's tafsir (her chosen reference, 2026-12-14).
-- Shaarawi text: meibassam/Quran-Data-JSON tafsir/ar/quranpedia-tafsir-27803 (Quranpedia book 27803).
-- Details per verse: database/content/quran/shaarawi_review.md
-- Idempotent: plain UPDATEs, no DROP.

update public.companionship_items
set reflection = '{"ar": "هل تأخذ من الناس الميسور من أخلاقهم وتكون سمحًا معهم، أم تتكلف وتعقّد الأمور؟"}'::jsonb,
    action     = '{"ar": "معاملة واحدة اليوم بسماحة: قبول الميسور أو التجاوز عن خطأ صغير."}'::jsonb,
    scholar_review = 'عُدّل التأمل ليوافق تفسير الشعراوي لمعنى «خذ العفو»: الأخذ بالميسور والسماحة في المعاملة'
where id = 'tadabbur:7:199-199';

update public.companionship_items
set scholar_review = 'قُورن هذا التأمل بتفسير الشعراوي للآية، وهو متسق مع معناها'
where id in (
  'tadabbur:2:186-186',
  'tadabbur:2:286-286',
  'tadabbur:13:28-28',
  'tadabbur:39:53-53',
  'tadabbur:3:159-159',
  'tadabbur:49:12-12',
  'tadabbur:49:11-11',
  'tadabbur:17:23-24',
  'tadabbur:31:18-19',
  'tadabbur:25:63-63',
  'tadabbur:41:34-34',
  'tadabbur:14:7-7',
  'tadabbur:2:152-152',
  'tadabbur:29:69-69',
  'tadabbur:12:87-87',
  'tadabbur:3:134-134',
  'tadabbur:16:97-97',
  'tadabbur:51:56-56',
  'tadabbur:50:16-16',
  'tadabbur:57:16-16',
  'tadabbur:17:53-53',
  'tadabbur:2:45-45',
  'tadabbur:2:155-157',
  'tadabbur:28:77-77',
  'tadabbur:4:28-28',
  'tadabbur:33:41-42',
  'tadabbur:3:139-139',
  'tadabbur:20:132-132',
  'tadabbur:23:1-2',
  'tadabbur:49:13-13',
  'tadabbur:2:216-216',
  'tadabbur:24:22-22'
);
