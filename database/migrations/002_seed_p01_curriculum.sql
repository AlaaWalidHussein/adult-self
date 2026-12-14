-- Adult Self Platform — P01 curriculum seed data
-- This seeds the P01 structure only. Full lesson content, sources, objectives,
-- tasks and assessments are added after editorial/source review.

begin;

insert into public.pillars (code, slug, title, description, display_order, status)
values (
  'P01',
  'spiritual-foundation-islamic-identity',
  jsonb_build_object('en', 'Spiritual Foundation & Islamic Identity', 'ar', 'الأساس الروحي والهوية الإسلامية'),
  jsonb_build_object(
    'en', 'Build an informed foundation for understanding servitude, human nature, Islamic identity, and values.',
    'ar', 'تأسيس فهم واعٍ للعبودية وطبيعة الإنسان والهوية الإسلامية والقيم والمبادئ.'
  ),
  1,
  'draft'
)
on conflict (code) do update set
  title = excluded.title,
  description = excluded.description,
  display_order = excluded.display_order;

with p as (select id from public.pillars where code = 'P01')
insert into public.modules (pillar_id, code, slug, title, description, central_question, display_order, status)
select p.id, v.code, v.slug, v.title::jsonb, v.description::jsonb, v.central_question::jsonb, v.display_order, 'draft'::public.publication_status
from p
cross join (values
  ('P01-M01', 'understanding-servitude',
   '{"en":"Understanding Servitude","ar":"فهم العبودية"}',
   '{"en":"Understand the purpose of creation, worship, intention, and human responsibility.","ar":"فهم غاية الخلق والعبادة والنية ومسؤولية الإنسان."}',
   '{"en":"Why am I here, and what does it mean to live as a servant of Allah?","ar":"لماذا خُلقت، وماذا يعني أن أعيش عبدًا لله؟"}', 1),
  ('P01-M02', 'human-nature-fitrah',
   '{"en":"Human Nature & Fitrah","ar":"طبيعة الإنسان والفطرة"}',
   '{"en":"Explore human nature, fitrah, dignity, needs, individual differences, and growth.","ar":"فهم طبيعة الإنسان والفطرة والكرامة والاحتياجات والاختلافات والنمو."}',
   '{"en":"What does it mean to be human, and how can I understand myself responsibly?","ar":"ماذا يعني أن أكون إنسانة، وكيف أفهم نفسي بوعي ومسؤولية؟"}', 2),
  ('P01-M03', 'islamic-identity',
   '{"en":"Islamic Identity","ar":"الهوية الإسلامية"}',
   '{"en":"Understand identity, its formation, social influences, belonging, and lived expression.","ar":"فهم الهوية وتكوينها وتأثير المجتمع والانتماء وكيفية عيشها."}',
   '{"en":"How do I understand and live my Islamic identity amid family, culture, and society?","ar":"كيف أفهم هويتي الإسلامية وأعيشها وسط الأسرة والثقافة والمجتمع؟"}', 3),
  ('P01-M04', 'values-principles',
   '{"en":"Values & Principles","ar":"القيم والمبادئ"}',
   '{"en":"Understand values, their sources, moral priorities, difficult choices, and daily action.","ar":"فهم القيم ومصادرها والأولويات الأخلاقية والاختيارات الصعبة والتطبيق اليومي."}',
   '{"en":"How do I identify the values I believe in and translate them into principles and actions?","ar":"كيف أحدد القيم التي أؤمن بها وأحوّلها إلى مبادئ واختيارات وسلوك؟"}', 4)
) as v(code, slug, title, description, central_question, display_order)
on conflict (code) do update set
  title = excluded.title,
  description = excluded.description,
  central_question = excluded.central_question,
  display_order = excluded.display_order;

-- Lesson titles and ordering for the 24 P01 lessons.
with m as (select id, code from public.modules where code like 'P01-M%')
insert into public.lessons (module_id, code, slug, title, introduction, display_order, completion_rule, status)
select m.id, v.lesson_code, v.slug, v.title::jsonb, '{}'::jsonb, v.lesson_order,
       '{"requirements":[]}'::jsonb, 'draft'::public.publication_status
from m
join (values
  ('P01-M01','P01-M01-L01','why-am-i-here','{"en":"Why Am I Here?","ar":"لماذا أنا هنا؟"}',1),
  ('P01-M01','P01-M01-L02','what-does-worship-mean','{"en":"What Does Worship Mean?","ar":"ما معنى العبادة؟"}',2),
  ('P01-M01','P01-M01-L03','worship-everyday-life','{"en":"Worship & Everyday Life","ar":"العبادة والحياة اليومية"}',3),
  ('P01-M01','P01-M01-L04','niyyah-ikhlas','{"en":"Niyyah & Ikhlas","ar":"النية والإخلاص"}',4),
  ('P01-M01','P01-M01-L05','human-will-responsibility','{"en":"Human Will & Responsibility","ar":"إرادة الإنسان ومسؤوليته"}',5),
  ('P01-M01','P01-M01-L06','bringing-it-all-together','{"en":"Bringing It All Together","ar":"ربط المفاهيم معًا"}',6),

  ('P01-M02','P01-M02-L01','understanding-fitrah','{"en":"Understanding Fitrah","ar":"فهم الفطرة"}',1),
  ('P01-M02','P01-M02-L02','understanding-human-self','{"en":"Understanding the Human Self","ar":"فهم النفس الإنسانية"}',2),
  ('P01-M02','P01-M02-L03','human-dignity-worth','{"en":"Human Dignity & Worth","ar":"الكرامة الإنسانية والقيمة"}',3),
  ('P01-M02','P01-M02-L04','human-needs-limits-vulnerability','{"en":"Human Needs, Limits & Vulnerability","ar":"احتياجات الإنسان وحدوده وضعفه"}',4),
  ('P01-M02','P01-M02-L05','nature-temperament-individual-differences','{"en":"Nature, Temperament & Individual Differences","ar":"الطبيعة والمزاج والاختلافات الفردية"}',5),
  ('P01-M02','P01-M02-L06','human-growth-change-tazkiyah','{"en":"Human Growth, Change & Tazkiyah","ar":"النمو والتغير وتزكية النفس"}',6),

  ('P01-M03','P01-M03-L01','what-is-identity','{"en":"What Is Identity?","ar":"ما الهوية؟"}',1),
  ('P01-M03','P01-M03-L02','foundations-islamic-identity','{"en":"Foundations of Islamic Identity","ar":"أسس الهوية الإسلامية"}',2),
  ('P01-M03','P01-M03-L03','identity-formation','{"en":"Identity Formation","ar":"تكوين الهوية"}',3),
  ('P01-M03','P01-M03-L04','family-culture-social-influence','{"en":"Family, Culture & Social Influence","ar":"الأسرة والثقافة والتأثير الاجتماعي"}',4),
  ('P01-M03','P01-M03-L05','authenticity-belonging-consistency','{"en":"Authenticity, Belonging & Consistency","ar":"الأصالة والانتماء والاتساق"}',5),
  ('P01-M03','P01-M03-L06','living-islamic-identity','{"en":"Living Your Islamic Identity","ar":"عيش هويتك الإسلامية"}',6),

  ('P01-M04','P01-M04-L01','understanding-values-principles','{"en":"Understanding Values & Principles","ar":"فهم القيم والمبادئ"}',1),
  ('P01-M04','P01-M04-L02','sources-of-values','{"en":"Sources of Values: Revelation, Reason & Experience","ar":"مصادر القيم: الوحي والعقل والخبرة"}',2),
  ('P01-M04','P01-M04-L03','islamic-values-core-values-meanings','{"en":"Islamic Values: Core Values & Their Meanings","ar":"القيم الإسلامية: القيم الأساسية ومعانيها"}',3),
  ('P01-M04','P01-M04-L04','principles-priorities-moral-boundaries','{"en":"Principles, Priorities & Moral Boundaries","ar":"المبادئ والأولويات والحدود الأخلاقية"}',4),
  ('P01-M04','P01-M04-L05','values-in-conflict-difficult-choices','{"en":"Values in Conflict: How to Make Difficult Choices","ar":"تعارض القيم: كيف نتخذ قرارات صعبة؟"}',5),
  ('P01-M04','P01-M04-L06','living-by-my-values','{"en":"Living by My Values","ar":"العيش وفق قيمي"}',6)
) as v(module_code, lesson_code, slug, title, lesson_order) on m.code = v.module_code
on conflict (code) do update set
  title = excluded.title,
  display_order = excluded.display_order;

-- Module-level portfolio outputs.
with m as (select id, code from public.modules where code like 'P01-M%')
insert into public.module_outputs (module_id, code, title, description, output_schema, is_required, display_order)
select m.id, v.output_code, v.title::jsonb, v.description::jsonb, '{}'::jsonb, true, 1
from m
join (values
  ('P01-M01','P01-M01-OUT-01','{"en":"My Life Through the Lens of Servitude","ar":"حياتي من منظور العبودية"}','{"en":"A personal learning synthesis of purpose, worship, intention, and responsibility.","ar":"خلاصة تعلم شخصية عن الغاية والعبادة والنية والمسؤولية."}'),
  ('P01-M02','P01-M02-OUT-01','{"en":"Human Nature & Fitrah Profile","ar":"ملف طبيعة الإنسان والفطرة"}','{"en":"A reflective profile of human nature, needs, differences, and growth.","ar":"ملف تأملي لفهم الطبيعة الإنسانية والاحتياجات والاختلافات والنمو."}'),
  ('P01-M03','P01-M03-OUT-01','{"en":"My Islamic Identity Map","ar":"خريطة هويتي الإسلامية"}','{"en":"A personal map of identity, foundations, influences, and daily expression.","ar":"خريطة شخصية للهوية وأسسها ومؤثراتها وتطبيقها اليومي."}'),
  ('P01-M04','P01-M04-OUT-01','{"en":"My Values & Principles Blueprint","ar":"مخطط قيمي ومبادئي"}','{"en":"A practical framework for values, principles, priorities, and decisions.","ar":"إطار عملي للقيم والمبادئ والأولويات واتخاذ القرار."}')
) as v(module_code, output_code, title, description) on m.code = v.module_code
on conflict (code) do update set
  title = excluded.title,
  description = excluded.description;

commit;
