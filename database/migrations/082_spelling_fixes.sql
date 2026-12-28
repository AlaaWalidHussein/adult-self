-- Spelling only: one lesson title, two journal prompts and one module question that were
-- feminine for everyone, and our notes under the seerah videos (the videos' own titles are untouched).
-- Safe to run twice.
update public.lessons set title = jsonb_set(title, '{ar}', to_jsonb('الحديث 19: احفظ الله يحفظك'::text))
where code = 'P02-M02-L19' and title->>'ar' = 'الحديث 19: احفظ الله يحفظ';

update public.modules set central_question = jsonb_set(central_question, '{ar}', to_jsonb(replace(central_question->>'ar', 'أن أكون إنسانة،', 'أن أكون إنسانًا،')))
where code = 'P01-M02' and central_question->>'ar' like '%أن أكون إنسانة،%';

update public.journal_prompts set prompt_text = jsonb_set(prompt_text, '{ar}', to_jsonb('إيه اللي أحتاجه دلوقتي، من غير ما أحكم على احتياجي؟'::text))
where prompt_text->>'ar' = 'أنا محتاجة إيه دلوقتي، من غير ما أحكم على احتياجي؟';
update public.journal_prompts set prompt_text = jsonb_set(prompt_text, '{ar}', to_jsonb('إيه حاجة تعاملت معاها أحسن مما توقعت؟'::text))
where prompt_text->>'ar' = 'إيه حاجة تعاملت معاها أحسن مما كنت متوقعة؟';

do $$
declare
  p text[];
  pairs text[][] := array[
    ['مع ابا بكر', 'مع أبي بكر'], ['سُمي ابو بكر', 'سُمي أبو بكر'],
    ['إتهموا زوجة الرسول إتهام شديد جداً', 'اتهموا زوجة الرسول اتهامًا شديدًا جدًا'],
    ['الغدر الآكبر الذي تعرض له المسلمين', 'الغدر الأكبر الذي تعرض له المسلمون'],
    ['حمزة ابن عبد المطلب', 'حمزة بن عبد المطلب'], ['نهاية أبو لهب علي يد أمراة', 'نهاية أبي لهب على يد امرأة'],
    ['مخنوقاً', 'مخنوقًا'], ['من هم ال 6 شباب', 'من هم الـ6 شباب'],
    ['موسي ', 'موسى '], ['عيسي ', 'عيسى '], ['الله ادم', 'الله آدم'], ['قصة نبيا الله', 'قصة نبيي الله'],
    ['قصة نبي الله إبراهيم و إسماعيل', 'قصة نبيي الله إبراهيم وإسماعيل'],
    ['الياس و اليسع', 'إلياس واليسع'], ['شيث و إدريس', 'شيث وإدريس'], ['يوسف و يعقوب', 'يوسف ويعقوب'],
    [' و اكتشاف', ' واكتشاف'], [' و كيف', ' وكيف'], [' و من هم', ' ومن هم'], [' و تفاصيل', ' وتفاصيل'], [' و الدم', ' والدم']];
begin
  create temp table _n on commit drop as
    select lr.lesson_id, lr.resource_id, lr.lesson_notes->>'ar' as old, lr.lesson_notes->>'ar' as new
    from public.lesson_resources lr join public.lessons l on l.id = lr.lesson_id
    where l.code like 'P02-M04-%' or lr.lesson_notes->>'ar' ~ '[؟!]\.';
  foreach p slice 1 in array pairs loop
    update _n set new = replace(new, p[1], p[2]) where true;
  end loop;
  -- "( عليه السلام )" -> "(عليه السلام)", "؟!." -> "؟!", " ؟" -> "؟", double spaces, a stray leading dot.
  update _n set new = regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
    new, '\( +', '(', 'g'), ' +\)', ')', 'g'), ' +([؟!])', '\1', 'g'), '([؟!])\.(?!\.)', '\1', 'g'), '(\S)  +(\S)', '\1 \2', 'g'), '^\. ', '') where true;
  update public.lesson_resources lr set lesson_notes = jsonb_set(lr.lesson_notes, '{ar}', to_jsonb(n.new))
  from _n n where n.lesson_id = lr.lesson_id and n.resource_id = lr.resource_id and n.new <> n.old;
end $$;
