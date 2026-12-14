-- Adult Self Platform — First structured lesson content seed
-- Migration: 004_seed_p01_m01_l01
-- Seeds a reviewable draft of P01-M01-L01 only. All source records remain
-- unverified until a human editorial/source audit is completed.

begin;

-- Ensure the lesson exists from migration 002.
-- Update introduction and completion rule without publishing the lesson.
update public.lessons
set introduction = jsonb_build_object(
  'en', 'This lesson explores the purpose of human creation through the Islamic worldview. It distinguishes the purpose given by revelation from personal goals, roles, and changing life circumstances.',
  'ar', 'يستكشف هذا الدرس غاية خلق الإنسان في التصور الإسلامي، ويميّز بين الغاية التي يقررها الوحي وبين الأهداف الشخصية والأدوار والظروف المتغيرة في الحياة.'
),
completion_rule = jsonb_build_object(
  'requirements', jsonb_build_array(
    jsonb_build_object('type', 'content_review', 'required', true),
    jsonb_build_object('type', 'task_group', 'group', 'core_activities', 'required', true),
    jsonb_build_object('type', 'assessment', 'code', 'P01-M01-L01-ASSESS-01', 'required', true, 'passing_score', 75)
  )
),
content_version = 1,
status = 'draft'
where code = 'P01-M01-L01';

-- A–H sections. Content is bilingual; this is an editorial draft, not a published lesson.
insert into public.lesson_sections (lesson_id, section_key, title, content, display_order, is_required)
select l.id, v.section_key::public.lesson_section_key, v.title::jsonb, v.content::jsonb, v.display_order, true
from public.lessons l
join (values
  ('A', '{"en":"Introduction","ar":"مقدمة الدرس"}',
   '{"en":"The question “Why am I here?” is not only a question about career, achievement, or personal happiness. In the Islamic worldview, revelation gives human life an overarching purpose: worshipping Allah. This lesson examines that purpose carefully, without reducing worship to rituals alone or claiming that every ordinary activity automatically becomes worship.","ar":"سؤال «لماذا أنا هنا؟» مش مجرد سؤال عن الدراسة أو الشغل أو النجاح أو السعادة الشخصية. في التصور الإسلامي، يقدّم الوحي غاية عامة لوجود الإنسان، وهي عبادة الله. هنتناول المعنى ده بهدوء، من غير ما نختزل العبادة في الطقوس وحدها، ومن غير ما نفترض إن كل نشاط يومي يتحول تلقائيًا إلى عبادة."}', 1),
  ('B', '{"en":"Learning Objectives","ar":"أهداف التعلم"}',
   '{"en":"By the end of this lesson, the learner should be able to explain the purpose of creation in the light of the cited Qur’anic passages; distinguish an overarching purpose from personal goals and social roles; and identify questions that require further scholarly explanation rather than personal speculation.","ar":"بنهاية الدرس، يُتوقع أن تكون المتعلمة قادرة على شرح غاية الخلق في ضوء الآيات المذكورة، والتمييز بين الغاية العامة والأهداف الشخصية والأدوار الاجتماعية، وتحديد الأسئلة التي تحتاج إلى الرجوع لمصدر علمي بدلًا من التخمين الشخصي."}', 2),
  ('C', '{"en":"Islamic Perspective","ar":"المنظور الإسلامي"}',
   '{"en":"The Qur’an states that Allah created jinn and humankind to worship Him (Qur’an 51:56). Another passage describes life and death as a test of who is best in deeds (Qur’an 67:2). These passages establish worship and accountable action as central to the Islamic understanding of human life. They do not mean that Allah needs human worship, nor do they mean that worldly roles, rest, relationships, and ordinary responsibilities should be ignored. The precise meanings and implications should be studied through reliable tafsir and scholarship. Distinguish the Qur’anic text from its interpretation and from this lesson’s explanatory wording.","ar":"يقرر القرآن أن الله خلق الجن والإنس لعبادته (الذاريات: 56)، ويذكر أن الله خلق الموت والحياة ليبلو الناس أيهم أحسن عملًا (الملك: 2). تؤسس الآيتان لمركزية العبادة والعمل المسؤول في التصور الإسلامي للحياة. ولا يعني ذلك أن الله محتاج إلى عبادة خلقه، ولا أن أدوار الإنسان الدنيوية أو راحته أو علاقاته ومسؤولياته تُهمل. وتُدرس المعاني والتفاصيل من خلال التفاسير الموثوقة وأهل العلم. لازم نفرّق بين نص القرآن وتفسيره وبين الصياغة التوضيحية الموجودة في الدرس."}', 3),
  ('D', '{"en":"Psychological Perspective","ar":"المنظور النفسي"}',
   '{"en":"Psychology can investigate how people form goals, experience meaning, and organize behavior. These are useful descriptive questions, but psychological theories do not establish the metaphysical purpose of human creation and are not substitutes for revelation. Personal meaning, intrinsic motivation, and goal-setting must not be treated as synonyms for worship or ikhlas.","ar":"علم النفس يقدر يدرس إزاي الإنسان بيكوّن أهدافه، وبيختبر المعنى، وبينظم سلوكه. دي أسئلة وصفية مفيدة، لكنها لا تحدد الغاية الغيبية من خلق الإنسان، ولا تحل محل الوحي. المعنى الشخصي والدافع الداخلي وتحديد الأهداف مش مرادفات للعبادة أو الإخلاص."}', 4),
  ('E', '{"en":"Study Materials","ar":"مواد التعلم"}',
   '{"en":"Core reading: Qur’an 51:56 and 67:2, with a reliable tafsir for each passage. Supplementary study: an introductory explanation of the meaning of worship in Islamic scholarship. The links attached to this lesson are starting points; their availability, exact tafsir editions, and suitability must be checked before publication.","ar":"القراءة الأساسية: الذاريات 56 والملك 2، مع الرجوع إلى تفسير موثوق لكل آية. مادة إضافية: شرح تمهيدي لمعنى العبادة في كتب أهل العلم. الروابط المرفقة بالدرس نقاط بداية للبحث؛ ولازم نراجع صلاحيتها والطبعة أو التفسير المحدد ومدى مناسبته قبل النشر."}', 5),
  ('F', '{"en":"Understanding","ar":"الفهم والاستيعاب"}',
   '{"en":"Key terms: purpose of creation, worship, accountability, personal goals, and social roles. Discussion questions: (1) What is the difference between the purpose of creation and a personal career goal? (2) Why should the Qur’anic text be distinguished from an individual explanation? (3) What can psychology describe here, and what is outside its scope? Avoid treating a short definition as a complete tafsir or a final theological ruling.","ar":"المصطلحات الأساسية: غاية الخلق، العبادة، المسؤولية، الأهداف الشخصية، والأدوار الاجتماعية. أسئلة للمناقشة: (1) إيه الفرق بين غاية الخلق وهدف مهني شخصي؟ (2) ليه لازم نفرّق بين النص القرآني وشرح أي شخص له؟ (3) إيه اللي يقدر علم النفس يدرسه هنا، وإيه اللي خارج نطاقه؟ ما نتعاملش مع تعريف مختصر باعتباره تفسيرًا كاملًا أو حكمًا عقديًا نهائيًا."}', 6),
  ('G', '{"en":"Reflection & Application","ar":"التأمل والتطبيق"}',
   '{"en":"Reflect privately: Which goals currently occupy most of my attention? How might understanding worship as the overarching purpose change the way I think about study, work, relationships, rest, and responsibility? Do not force a particular personal answer. The task is thoughtful reflection, not judging the sincerity or worth of yourself or others.","ar":"اكتبي لنفسك: إيه الأهداف اللي واخدة أكبر مساحة من اهتمامي حاليًا؟ وإزاي ممكن فهم العبادة باعتبارها الغاية العامة يغيّر نظرتي للدراسة والشغل والعلاقات والراحة والمسؤولية؟ مش مطلوب إجابة مثالية أو إجابة واحدة صحيحة في التأمل الشخصي. المطلوب تفكير واعٍ، مش الحكم على إخلاصك أو قيمة نفسك أو الآخرين."}', 7),
  ('H', '{"en":"Assessment & Review","ar":"التقييم والمراجعة"}',
   '{"en":"Complete the short understanding assessment. It checks whether the learner can distinguish revealed purpose from personal goals, and whether she understands the limits of psychological explanation. A passing result indicates completion of this lesson’s defined learning requirements; it is not a measure of faith, sincerity, piety, or personal worth.","ar":"أكملي اختبار الفهم القصير. هدفه التأكد من قدرتك على التمييز بين الغاية التي يقررها الوحي والأهداف الشخصية، وفهم حدود التفسير النفسي. اجتياز الاختبار يعني استيفاء متطلبات التعلم المحددة للدرس فقط؛ ولا يقيس الإيمان أو الإخلاص أو التقوى أو قيمة الإنسان."}', 8)
) as v(section_key, title, content, display_order) on true
where l.code = 'P01-M01-L01'
on conflict (lesson_id, section_key) do update set
  title = excluded.title,
  content = excluded.content,
  display_order = excluded.display_order,
  is_required = excluded.is_required;

-- Learning objectives.
insert into public.learning_objectives (lesson_id, code, description, skill_level, assessment_required, display_order)
select l.id, v.code, v.description::jsonb, v.skill_level::public.skill_level, true, v.display_order
from public.lessons l
join (values
  ('P01-M01-L01-OBJ01', '{"en":"Explain the purpose of human creation using the cited Qur’anic passages.","ar":"شرح غاية خلق الإنسان بالاستناد إلى الآيات القرآنية المذكورة."}', 'understand', 1),
  ('P01-M01-L01-OBJ02', '{"en":"Distinguish the overarching purpose of worship from personal goals and social roles.","ar":"التمييز بين الغاية العامة للعبادة وبين الأهداف الشخصية والأدوار الاجتماعية."}', 'analyze', 2),
  ('P01-M01-L01-OBJ03', '{"en":"Identify the limits of psychological explanations when discussing the purpose of creation.","ar":"تحديد حدود التفسيرات النفسية عند مناقشة غاية الخلق."}', 'evaluate', 3)
) as v(code, description, skill_level, display_order) on true
where l.code = 'P01-M01-L01'
on conflict (code) do update set
  description = excluded.description,
  skill_level = excluded.skill_level,
  assessment_required = excluded.assessment_required,
  display_order = excluded.display_order;

-- Qur’anic evidence records remain unverified until the editorial source audit.
create unique index if not exists uq_resources_direct_url
  on public.resources(direct_url) where direct_url is not null;

create unique index if not exists uq_islamic_evidence_quran_reference
  on public.islamic_evidence(surah_name, ayah_start, ayah_end)
  where evidence_type = 'quran';

insert into public.islamic_evidence (
  evidence_type, text_ar, surah_name, ayah_start, ayah_end,
  source_title, source_url, context_notes, verification_status
)
values
(
  'quran', 'وَمَا خَلَقْتُ الْجِنَّ وَالْإِنْسَ إِلَّا لِيَعْبُدُونِ',
  'الذاريات', 56, 56, 'Qur’an — Adh-Dhariyat 51:56', 'https://quran.com/51/56',
  '{"en":"Use with tafsir; do not imply that Allah needs the worship of creation.","ar":"تُدرس مع التفسير، ولا يُفهم منها أن الله محتاج إلى عبادة خلقه."}'::jsonb,
  'unverified'
),
(
  'quran', 'الَّذِي خَلَقَ الْمَوْتَ وَالْحَيَاةَ لِيَبْلُوَكُمْ أَيُّكُمْ أَحْسَنُ عَمَلًا',
  'الملك', 2, 2, 'Qur’an — Al-Mulk 67:2', 'https://quran.com/67/2',
  '{"en":"Study the verse in context and with reliable tafsir; avoid reducing it to productivity language.","ar":"تُدرس الآية في سياقها ومع تفسير موثوق، ولا تُختزل في خطاب الإنتاجية والإنجاز."}'::jsonb,
  'unverified'
)
on conflict (surah_name, ayah_start, ayah_end) where evidence_type = 'quran' do update set
  text_ar = excluded.text_ar,
  source_title = excluded.source_title,
  source_url = excluded.source_url,
  context_notes = excluded.context_notes;

insert into public.lesson_evidence (lesson_id, evidence_id, section_key, display_order)
select l.id, e.id, v.section_key::public.lesson_section_key, v.display_order
from public.lessons l
join (values ('الذاريات', 'C', 1), ('الملك', 'C', 2)) as v(surah_name, section_key, display_order) on true
join public.islamic_evidence e on e.surah_name = v.surah_name and e.ayah_start = case v.surah_name when 'الذاريات' then 56 else 2 end
where l.code = 'P01-M01-L01'
on conflict (lesson_id, evidence_id) do update set section_key = excluded.section_key, display_order = excluded.display_order;

-- Resource links are starting points and intentionally unverified.
insert into public.resources (title, author, resource_type, domain, language, access_type, direct_url, reliability_notes, verification_status)
values
  ('{"en":"Qur’an 51:56 — Adh-Dhariyat","ar":"القرآن الكريم — الذاريات 56"}'::jsonb, 'Qur’an', 'website', 'islamic', 'ar', 'free', 'https://quran.com/51/56', '{"en":"Primary text link; verify tafsir selection separately.","ar":"رابط للنص القرآني؛ يجب التحقق من اختيار التفسير بصورة مستقلة."}'::jsonb, 'unverified'),
  ('{"en":"Qur’an 67:2 — Al-Mulk","ar":"القرآن الكريم — الملك 2"}'::jsonb, 'Qur’an', 'website', 'islamic', 'ar', 'free', 'https://quran.com/67/2', '{"en":"Primary text link; verify tafsir selection separately.","ar":"رابط للنص القرآني؛ يجب التحقق من اختيار التفسير بصورة مستقلة."}'::jsonb, 'unverified')
on conflict (direct_url) where direct_url is not null do update set
  title = excluded.title,
  reliability_notes = excluded.reliability_notes;

insert into public.lesson_resources (lesson_id, resource_id, resource_role, required_portion, why_selected, display_order)
select l.id, r.id, 'core', '{}'::jsonb,
       '{"en":"Direct access to the cited Qur’anic passage; tafsir must be selected and reviewed separately.","ar":"للوصول المباشر إلى الآية المذكورة؛ ويجب اختيار التفسير ومراجعته بصورة مستقلة."}'::jsonb,
       row_number() over (order by r.direct_url)::integer
from public.lessons l
join public.resources r on r.direct_url in ('https://quran.com/51/56', 'https://quran.com/67/2')
where l.code = 'P01-M01-L01'
on conflict (lesson_id, resource_id) do update set
  resource_role = excluded.resource_role,
  why_selected = excluded.why_selected,
  display_order = excluded.display_order;

-- Required task templates for this lesson.
insert into public.task_templates (code, lesson_id, title, description, task_type, estimated_minutes, is_required, task_group, display_order, status)
select 'P01-M01-L01-TASK-01', l.id,
       '{"en":"Read the core Qur’anic passages","ar":"قراءة الآيات الأساسية"}'::jsonb,
       '{"en":"Read Qur’an 51:56 and 67:2. Consult a reliable tafsir before treating your interpretation as settled.","ar":"اقرئي الذاريات 56 والملك 2، وارجعي إلى تفسير موثوق قبل اعتبار فهمك للآيتين نهائيًا."}'::jsonb,
       'reading', 20, true, 'core_activities', 1, 'draft'
from public.lessons l where l.code = 'P01-M01-L01'
on conflict (code) do update set title = excluded.title, description = excluded.description, estimated_minutes = excluded.estimated_minutes;

insert into public.task_templates (code, lesson_id, title, description, task_type, estimated_minutes, is_required, task_group, display_order, status)
select 'P01-M01-L01-TASK-02', l.id,
       '{"en":"Compare purpose and personal goals","ar":"التمييز بين الغاية والأهداف الشخصية"}'::jsonb,
       '{"en":"Write two examples of personal goals and explain why they are not identical to the overarching purpose described by revelation.","ar":"اكتبي مثالين لأهداف شخصية، واشرحي لماذا لا تتطابق مع الغاية العامة التي يقررها الوحي."}'::jsonb,
       'reflection', 15, true, 'core_activities', 2, 'draft'
from public.lessons l where l.code = 'P01-M01-L01'
on conflict (code) do update set title = excluded.title, description = excluded.description, estimated_minutes = excluded.estimated_minutes;

insert into public.task_templates (code, lesson_id, title, description, task_type, estimated_minutes, is_required, task_group, display_order, status)
select 'P01-M01-L01-TASK-03', l.id,
       '{"en":"Complete the lesson assessment","ar":"إكمال تقييم الدرس"}'::jsonb,
       '{"en":"Complete the short understanding assessment and review any incorrect answers.","ar":"أكملي اختبار الفهم القصير وراجعي الإجابات التي تحتاج إلى تصحيح."}'::jsonb,
       'assessment', 10, true, 'core_activities', 3, 'draft'
from public.lessons l where l.code = 'P01-M01-L01'
on conflict (code) do update set title = excluded.title, description = excluded.description, estimated_minutes = excluded.estimated_minutes;

-- Short assessment. Answer keys are stored separately and never exposed by RLS.
insert into public.assessments (code, lesson_id, title, instructions, assessment_type, passing_score, attempts_allowed, is_required, status)
select 'P01-M01-L01-ASSESS-01', l.id,
       '{"en":"Why Am I Here? — Understanding Check","ar":"لماذا أنا هنا؟ — اختبار الفهم"}'::jsonb,
       '{"en":"Choose the best answer for each question. The assessment checks lesson understanding, not faith or personal worth.","ar":"اختاري أفضل إجابة لكل سؤال. الاختبار يقيس فهم محتوى الدرس فقط، ولا يقيس الإيمان أو قيمة الإنسان."}'::jsonb,
       'quiz', 75, null, true, 'draft'
from public.lessons l where l.code = 'P01-M01-L01'
on conflict (code) do update set title = excluded.title, instructions = excluded.instructions, passing_score = excluded.passing_score, is_required = excluded.is_required;

insert into public.assessment_items (assessment_id, item_type, prompt, options, points, explanation, display_order)
select a.id, v.item_type::public.assessment_item_type, v.prompt::jsonb, v.options::jsonb, 1, v.explanation::jsonb, v.display_order
from public.assessments a
join (values
  (1, 'single_choice',
   '{"en":"According to Qur’an 51:56, what purpose is stated for the creation of jinn and humankind?","ar":"وفقًا للذاريات 56، ما الغاية المذكورة لخلق الجن والإنس؟"}',
   '[{"id":"a","en":"To accumulate wealth","ar":"جمع الثروة"},{"id":"b","en":"To worship Allah","ar":"عبادة الله"},{"id":"c","en":"To avoid all worldly responsibilities","ar":"ترك كل المسؤوليات الدنيوية"}]',
   '{"en":"The verse states that jinn and humankind were created to worship Allah.","ar":"تنص الآية على أن الجن والإنس خُلقوا لعبادة الله."}'),
  (2, 'single_choice',
   '{"en":"Which statement best distinguishes an overarching purpose from a personal goal?","ar":"أي عبارة تميّز بصورة أدق بين الغاية العامة والهدف الشخصي؟"}',
   '[{"id":"a","en":"A career goal replaces the purpose of creation","ar":"الهدف المهني يحل محل غاية الخلق"},{"id":"b","en":"Personal goals are different aims pursued within one’s life; they are not identical to the purpose stated by revelation","ar":"الأهداف الشخصية مقاصد يسعى إليها الإنسان في حياته، لكنها ليست هي نفسها الغاية التي يقررها الوحي"},{"id":"c","en":"Personal goals have no place in a meaningful life","ar":"الأهداف الشخصية ليس لها مكان في الحياة"}]',
   '{"en":"Personal goals and roles can exist within life, but they should not be confused with the overarching purpose stated by revelation.","ar":"يمكن أن تكون للإنسان أهداف وأدوار شخصية، لكن لا ينبغي الخلط بينها وبين الغاية العامة التي يقررها الوحي."}'),
  (3, 'single_choice',
   '{"en":"What is the appropriate role of psychology in this lesson?","ar":"ما الدور المناسب لعلم النفس في هذا الدرس؟"}',
   '[{"id":"a","en":"To determine the metaphysical purpose of creation","ar":"تحديد الغاية الغيبية من الخلق"},{"id":"b","en":"To replace revelation","ar":"أن يحل محل الوحي"},{"id":"c","en":"To study goals, meaning, and behavior descriptively within its research scope","ar":"دراسة الأهداف والمعنى والسلوك وصفياً في حدود مجاله البحثي"}]',
   '{"en":"Psychology can study human experience and behavior, but it does not establish the metaphysical purpose of creation.","ar":"يستطيع علم النفس دراسة الخبرة والسلوك الإنساني، لكنه لا يحدد الغاية الغيبية من الخلق."}'),
  (4, 'single_choice',
   '{"en":"Does the statement that humans were created to worship Allah mean that Allah needs their worship?","ar":"هل معنى أن الإنسان خُلق لعبادة الله أن الله محتاج إلى عبادته؟"}',
   '[{"id":"a","en":"Yes","ar":"نعم"},{"id":"b","en":"No","ar":"لا"},{"id":"c","en":"The lesson does not make that claim","ar":"الدرس لا يقرر هذا المعنى"}]',
   '{"en":"No. The lesson explicitly warns against implying that Allah needs the worship of creation.","ar":"لا. الدرس ينبه صراحة إلى عدم فهم الآية على أن الله محتاج إلى عبادة خلقه."}')
) as v(display_order, item_type, prompt, options, explanation) on true
where a.code = 'P01-M01-L01-ASSESS-01'
on conflict (assessment_id, display_order) do update set
  item_type = excluded.item_type,
  prompt = excluded.prompt,
  options = excluded.options,
  points = excluded.points,
  explanation = excluded.explanation;

insert into public.assessment_item_keys (assessment_item_id, answer_key, grading_rubric)
select ai.id, v.answer_key::jsonb, '{}'::jsonb
from public.assessment_items ai
join public.assessments a on a.id = ai.assessment_id
join (values (1, '"b"'), (2, '"b"'), (3, '"c"'), (4, '"b"')) as v(display_order, answer_key)
  on v.display_order = ai.display_order
where a.code = 'P01-M01-L01-ASSESS-01'
on conflict (assessment_item_id) do update set answer_key = excluded.answer_key;

-- Snapshot version 1 after the content seed. Idempotent on re-run.
insert into public.lesson_content_versions (
  lesson_id, version_number, title_snapshot, introduction_snapshot,
  sections_snapshot, objectives_snapshot, change_summary
)
select
  l.id,
  1,
  l.title,
  l.introduction,
  coalesce((select jsonb_agg(jsonb_build_object(
    'section_key', s.section_key,
    'title', s.title,
    'content', s.content,
    'display_order', s.display_order,
    'is_required', s.is_required
  ) order by s.display_order) from public.lesson_sections s where s.lesson_id = l.id), '[]'::jsonb),
  coalesce((select jsonb_agg(jsonb_build_object(
    'code', o.code,
    'description', o.description,
    'skill_level', o.skill_level,
    'assessment_required', o.assessment_required,
    'display_order', o.display_order
  ) order by o.display_order) from public.learning_objectives o where o.lesson_id = l.id), '[]'::jsonb),
  '{"en":"Initial structured content draft for lesson P01-M01-L01.","ar":"أول نسخة منظمة من محتوى الدرس P01-M01-L01."}'::jsonb
from public.lessons l
where l.code = 'P01-M01-L01'
on conflict (lesson_id, version_number) do update set
  title_snapshot = excluded.title_snapshot,
  introduction_snapshot = excluded.introduction_snapshot,
  sections_snapshot = excluded.sections_snapshot,
  objectives_snapshot = excluded.objectives_snapshot,
  change_summary = excluded.change_summary;

insert into public.content_change_logs (lesson_id, from_version, to_version, change_type, change_summary)
select l.id, null, 1, 'created',
       '{"en":"Initial structured content seed.","ar":"إدخال أول نسخة منظمة من المحتوى."}'::jsonb
from public.lessons l
where l.code = 'P01-M01-L01'
  and not exists (
    select 1 from public.content_change_logs c
    where c.lesson_id = l.id and c.to_version = 1 and c.change_type = 'created'
  );

commit;
