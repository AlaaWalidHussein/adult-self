-- Rebalances lessons and modules (owner's request, 2026-12-29): splits crowded lessons by topic, splits three
-- long modules, and recomputes suggested weeks and durations. Nothing is deleted and no level changes: every
-- video keeps its notes. Existing lessons keep their id and code, also when they move to a new module, so a
-- code's prefix may differ from its module. Runs once: does nothing if the new lessons already exist.
do $$
declare v_n int;
begin
  if exists (select 1 from public.lessons where code = 'P01-M01-L07') then return; end if;

  create temp table _mod(code text, pillar text, src text, ord int, ar text, en text, qar text, qen text) on commit drop;
  insert into _mod values
    ('P02-M06','P02','P02-M04',5,'قصص الأنبياء','Stories of the Prophets','ماذا أتعلم من ثبات الأنبياء ودعوتهم؟','What do I learn from the prophets'' steadfastness and call?'),
    ('P03-M06','P03','P03-M02',3,'الصبر والبلاء','Patience and Trials','كيف أصبر وأرضى وقت الشدة؟','How do I stay patient and content in hardship?'),
    ('P04-M07','P04','P04-M01',2,'فهم المشاعر والأفكار','Understanding Emotions and Thoughts','فهم المشاعر وتسميتها وإدارتها','Understand, name and manage emotions');

  -- Make room for the new modules. Two steps because (pillar_id, display_order) is unique.
  update public.modules m set display_order = m.display_order + 100
  from _mod n join public.pillars p on p.code = n.pillar where m.pillar_id = p.id and m.display_order >= n.ord;
  update public.modules set display_order = display_order - 99 where display_order > 100;
  insert into public.modules (pillar_id, code, slug, title, central_question, display_order, status, importance, launch_phase, challenge_domain)
  select s.pillar_id, n.code, lower(n.code), jsonb_build_object('ar', n.ar, 'en', n.en), jsonb_build_object('ar', n.qar, 'en', n.qen),
         n.ord, s.status, s.importance, s.launch_phase, s.challenge_domain
  from _mod n join public.modules s on s.code = n.src;
  update public.modules set title = jsonb_build_object('ar','السيرة النبوية','en','The Prophet''s Seerah') where code = 'P02-M04';
  update public.modules set central_question = jsonb_build_object('ar','الإخلاص والشكر والتوكل','en','Sincerity, gratitude and trust in Allah') where code = 'P03-M02';
  update public.modules set title = jsonb_build_object('ar','الوعي بالذات','en','Self-Awareness'),
    central_question = jsonb_build_object('ar','من أنا، وكيف أبني شخصيتي؟','en','Who am I, and how do I build my character?') where code = 'P04-M01';

  -- New lessons: code, English and Arabic titles. Module and order come from _order below.
  create temp table _new(code text, ar text, en text) on commit drop;
  insert into _new values
    ('P01-M01-L07','مسؤولية الإنسان','Human Responsibility'),
    ('P01-M02-L07','معارك النفس','Battles of the Self'),
    ('P01-M03-L07','عيش هويتك الإسلامية (2): وسط المجتمع','Living Your Islamic Identity (2): Within Society'),
    ('P01-M04-L07','فساد القيم','The Corruption of Values'),
    ('P02-M05-L09','توحيد الألوهية وأنواع العبادة','Oneness of Worship and Its Forms'),
    ('P02-M05-L10','المعجزات والإسراء والمعراج','Miracles and the Night Journey'),
    ('P02-M05-L11','القبر ويوم القيامة','The Grave and the Day of Resurrection'),
    ('P03-M01-L07','تذوّق الصلاة','Tasting the Sweetness of Prayer'),
    ('P03-M01-L08','الصلاة على النبي ﷺ','Sending Blessings upon the Prophet ﷺ'),
    ('P03-M02-L15','أهمية أعمال القلوب','Why the Deeds of the Heart Matter'),
    ('P03-M02-L16','أمراض القلوب (2): الحسد','Diseases of the Heart (2): Envy'),
    ('P03-M06-L01','الهم والحزن (2)','Worry and Sadness (2)'),
    ('P03-M06-L02','التعامل مع الأزمات والمصائب (2)','Dealing with Crises and Calamities (2)'),
    ('P04-M01-L15','دورة الشخصية القوية (2)','The Strong Personality Course (2)'),
    ('P04-M01-L16','دورة الشخصية القوية (3)','The Strong Personality Course (3)'),
    ('P04-M01-L17','دورة الشخصية القوية (4)','The Strong Personality Course (4)'),
    ('P04-M07-L01','مواجهة المشاعر الصعبة','Facing Difficult Emotions'),
    ('P04-M02-L05','الاكتئاب (1): أسبابه وعلاماته وعلاجه','Depression (1): Causes, Signs and Treatment'),
    ('P04-M02-L06','الاكتئاب (2): التعافي والعلاقة مع النفس','Depression (2): Recovery and Your Relationship with Yourself'),
    ('P04-M02-L07','أبي الذي أكره (2): العلاقات والتعافي','The Father I Hate (2): Relationships and Recovery'),
    ('P04-M03-L08','الكمالية: التحرر من فخ المثالية','Perfectionism: Escaping the Trap'),
    ('P04-M06-L07','خطوات اتخاذ القرار','The Steps of Making a Decision'),
    ('P04-M06-L08','كتاب التفكير الواضح (2)','The Book Clear Thinking (2)'),
    ('P05-M01-L07','التعلق: فهمه وجذوره','Attachment: What It Is and Where It Comes From'),
    ('P05-M02-L07','قوة الكلمة','The Power of Words'),
    ('P05-M03-L08','الخطوبة وتكاليف الزواج','Engagement and the Costs of Marriage'),
    ('P05-M03-L09','فهم مشاعر الأبناء وإدارة الغضب','Understanding Children''s Feelings and Managing Anger'),
    ('P06-M01-L07','المغالطات المنطقية','Logical Fallacies'),
    ('P06-M02-L06','شبهات حول مصدر القرآن','Doubts About the Source of the Quran'),
    ('P06-M03-L06','عثمان وعلي والصحابة','Uthman, Ali and the Companions'),
    ('P08-M01-L09','التسويف وتنظيم اليوم','Procrastination and Organising the Day'),
    ('P08-M01-L10','البحث عن دوري في الحياة (2)','Finding My Role in Life (2)'),
    ('P09-M01-L07','الضغط المالي','Financial Pressure'),
    ('P09-M01-L08','سيكولوجية المال (2)','The Psychology of Money (2)'),
    ('P09-M02-L06','سلسلة «لماذا ننام» (2)','The Series "Why We Sleep" (2)'),
    ('P09-M03-L05','دخول سوق العمل','Entering the Job Market');

  -- Final lesson order of every module that changes.
  create temp table _order on commit drop as
  select m.module, x.code, x.ord::int from (values
    ('P01-M01','P01-M01-L01 P01-M01-L02 P01-M01-L03 P01-M01-L04 P01-M01-L05 P01-M01-L07 P01-M01-L06'),
    ('P01-M02','P01-M02-L01 P01-M02-L02 P01-M02-L07 P01-M02-L03 P01-M02-L04 P01-M02-L05 P01-M02-L06'),
    ('P01-M03','P01-M03-L01 P01-M03-L02 P01-M03-L03 P01-M03-L04 P01-M03-L05 P01-M03-L06 P01-M03-L07'),
    ('P01-M04','P01-M04-L01 P01-M04-L02 P01-M04-L03 P01-M04-L04 P01-M04-L05 P01-M04-L07 P01-M04-L06'),
    ('P02-M06','P02-M04-L09 P02-M04-L10 P02-M04-L11 P02-M04-L12 P02-M04-L13 P02-M04-L14'),
    ('P02-M05','P02-M05-L01 P02-M05-L02 P02-M05-L09 P02-M05-L03 P02-M05-L04 P02-M05-L05 P02-M05-L06 P02-M05-L10 P02-M05-L07 P02-M05-L11 P02-M05-L08'),
    ('P03-M01','P03-M01-L01 P03-M01-L02 P03-M01-L07 P03-M01-L06 P03-M01-L03 P03-M01-L08 P03-M01-L04 P03-M01-L05'),
    ('P03-M02','P03-M02-L01 P03-M02-L15 P03-M02-L10 P03-M02-L11 P03-M02-L13 P03-M02-L16 P03-M02-L02 P03-M02-L04 P03-M02-L05 P03-M02-L06'),
    ('P03-M06','P03-M02-L03 P03-M02-L07 P03-M02-L08 P03-M02-L09 P03-M02-L14 P03-M06-L01 P03-M02-L12 P03-M06-L02'),
    ('P04-M01','P04-M01-L01 P04-M01-L08 P04-M01-L10 P04-M01-L09 P04-M01-L13 P04-M01-L14 P04-M01-L12 P04-M01-L15 P04-M01-L16 P04-M01-L17'),
    ('P04-M07','P04-M01-L02 P04-M01-L07 P04-M01-L03 P04-M01-L04 P04-M01-L05 P04-M01-L06 P04-M07-L01 P04-M01-L11'),
    ('P04-M02','P04-M02-L01 P04-M02-L03 P04-M02-L02 P04-M02-L05 P04-M02-L06 P04-M02-L04 P04-M02-L07'),
    ('P04-M03','P04-M03-L01 P04-M03-L05 P04-M03-L08 P04-M03-L02 P04-M03-L06 P04-M03-L03 P04-M03-L04 P04-M03-L07'),
    ('P04-M06','P04-M06-L01 P04-M06-L07 P04-M06-L02 P04-M06-L04 P04-M06-L08 P04-M06-L03 P04-M06-L05 P04-M06-L06'),
    ('P05-M01','P05-M01-L01 P05-M01-L02 P05-M01-L06 P05-M01-L05 P05-M01-L07 P05-M01-L03 P05-M01-L04'),
    ('P05-M02','P05-M02-L01 P05-M02-L02 P05-M02-L05 P05-M02-L03 P05-M02-L07 P05-M02-L06 P05-M02-L04'),
    ('P05-M03','P05-M03-L01 P05-M03-L05 P05-M03-L02 P05-M03-L08 P05-M03-L07 P05-M03-L03 P05-M03-L06 P05-M03-L04 P05-M03-L09'),
    ('P06-M01','P06-M01-L01 P06-M01-L02 P06-M01-L03 P06-M01-L04 P06-M01-L07 P06-M01-L05 P06-M01-L06'),
    ('P06-M02','P06-M02-L01 P06-M02-L02 P06-M02-L03 P06-M02-L04 P06-M02-L05 P06-M02-L06'),
    ('P06-M03','P06-M03-L01 P06-M03-L02 P06-M03-L06 P06-M03-L03 P06-M03-L04 P06-M03-L05'),
    ('P08-M01','P08-M01-L01 P08-M01-L02 P08-M01-L09 P08-M01-L03 P08-M01-L04 P08-M01-L07 P08-M01-L05 P08-M01-L06 P08-M01-L08 P08-M01-L10'),
    ('P09-M01','P09-M01-L01 P09-M01-L07 P09-M01-L02 P09-M01-L05 P09-M01-L03 P09-M01-L04 P09-M01-L06 P09-M01-L08'),
    ('P09-M02','P09-M02-L01 P09-M02-L05 P09-M02-L06 P09-M02-L02 P09-M02-L03 P09-M02-L04'),
    ('P09-M03','P09-M03-L01 P09-M03-L02 P09-M03-L04 P09-M03-L03 P09-M03-L05')
  ) m(module, codes), lateral regexp_split_to_table(m.codes, ' ') with ordinality x(code, ord);

  update public.lessons l set display_order = l.display_order + 100 from _order o where o.code = l.code;
  update public.lessons l set display_order = o.ord, module_id = m.id
  from _order o join public.modules m on m.code = o.module where o.code = l.code;
  insert into public.lessons (module_id, code, slug, title, display_order, status)
  select m.id, n.code, lower(n.code), jsonb_build_object('ar', n.ar, 'en', n.en), o.ord, 'published'
  from _new n join _order o on o.code = n.code join public.modules m on m.code = o.module;
  get diagnostics v_n = row_count;
  if v_n <> 36 then raise exception 'expected 36 new lessons, got %', v_n; end if;

  update public.lessons l set title = jsonb_build_object('ar', t.ar, 'en', t.en) from (values
    ('P01-M01-L05','إرادة الإنسان والقدر','Human Will and Qadar'),
    ('P01-M03-L06','عيش هويتك الإسلامية (1): الثبات','Living Your Islamic Identity (1): Steadfastness'),
    ('P02-M05-L02','توحيد الربوبية','Oneness of Lordship'),
    ('P02-M05-L07','علامات الساعة','Signs of the Hour'),
    ('P02-M05-L06','الإيمان بالرسل ومكانة نبينا ﷺ','Belief in the Messengers and Our Prophet''s Standing ﷺ'),
    ('P03-M02-L01','معنى التزكية','The Meaning of Tazkiyah'),
    ('P03-M02-L13','أمراض القلوب (1): الرياء','Diseases of the Heart (1): Showing Off'),
    ('P03-M02-L14','الهم والحزن (1)','Worry and Sadness (1)'),
    ('P03-M02-L12','التعامل مع الأزمات والمصائب (1)','Dealing with Crises and Calamities (1)'),
    ('P04-M01-L12','دورة الشخصية القوية (1)','The Strong Personality Course (1)'),
    ('P04-M02-L04','أبي الذي أكره (1): التعافي من أثر التربية','The Father I Hate (1): Recovering from Upbringing'),
    ('P04-M03-L05','الفشل والأخطاء: نتعلم ونكمّل','Failure and Mistakes: Learn and Keep Going'),
    ('P04-M06-L04','كتاب التفكير الواضح (1)','The Book Clear Thinking (1)'),
    ('P05-M01-L03','العلاقات المؤذية والخروج منها','Harmful Relationships and Leaving Them'),
    ('P06-M02-L05','القرآن: كيف وصل إلينا','The Quran: How It Reached Us'),
    ('P06-M03-L02','زمن الخلفاء الراشدين: أبو بكر وعمر','The Rightly Guided Caliphs: Abu Bakr and Umar'),
    ('P08-M01-L08','البحث عن دوري في الحياة (1)','Finding My Role in Life (1)'),
    ('P09-M01-L06','سيكولوجية المال (1)','The Psychology of Money (1)'),
    ('P09-M02-L05','سلسلة «لماذا ننام» (1)','The Series "Why We Sleep" (1)'),
    ('P09-M03-L03','اختيار الشغل المناسب','Choosing the Right Work')
  ) t(code, ar, en) where l.code = t.code;

  -- Links that move, by video id (books by Arabic title). Notes, level and order go with them.
  create temp table _move on commit drop as
  select m.src, m.dst, k.key from (values
    ('P01-M01-L05','P01-M01-L07','2TbI2NhTAd0|oHzCwP6w9D4'),
    ('P01-M02-L02','P01-M02-L07','5PnRDaDICGM'),
    ('P01-M03-L06','P01-M03-L07','6dUBniwpJRQ|sWCo9TqFuZA'),
    ('P01-M04-L05','P01-M04-L07','FCgz5z7VSU0'),
    ('P02-M05-L02','P02-M05-L09','2e9g16KOT-I|2i370FWNVZM'),
    ('P02-M05-L06','P02-M05-L10','wNy5bQ2Y26o'),
    ('P02-M05-L07','P02-M05-L11','ZOvvg3TwZDE|2VYM7c9oemI'),
    ('P03-M01-L02','P03-M01-L07','63_AOCldyXo'),
    ('P03-M01-L03','P03-M01-L08','fCTbbCHAagQ|trNoi25CYPk'),
    ('P03-M02-L01','P03-M02-L15','YbHLICQRhkY|9O73OIoIeGo|ZWraKKwNfpE|المنهاج من ميراث النبوة|ملحق المنهاج من ميراث النبوة|القبس الوهاج في تلخيص شرح المنهاج'),
    ('P03-M02-L13','P03-M02-L16','rNO57Ru15A0'),
    ('P03-M02-L14','P03-M06-L01','d5ec-69PXNI'),
    ('P03-M02-L12','P03-M06-L02','OLKs3n8ZsV0|7IqaHhdWKjI'),
    ('P04-M01-L12','P04-M01-L15','c1DQQ40-Uc4'),
    ('P04-M01-L12','P04-M01-L16','sRbNC-jye4g'),
    ('P04-M01-L12','P04-M01-L17','gmo7Mno7c6Q'),
    ('P04-M01-L06','P04-M07-L01','_4COs6gMpVU|lpJEs6yp8uM|ntfd8vwKAQs|UVuEWyYMQog|EV6bnGJSZC0'),
    ('P04-M02-L02','P04-M02-L05','-g41MUVhGL0'),
    ('P04-M02-L02','P04-M02-L06','bOr-QcW3VfQ'),
    ('P04-M02-L04','P04-M02-L07','JkZ4jVc3Qo4|Yzo0CcRHJEE'),
    ('P04-M03-L05','P04-M03-L08','GYXS08B9oQs|utE9GciEmXk'),
    ('P04-M06-L01','P04-M06-L07','E7TWgvFa5bE'),
    ('P04-M06-L04','P04-M06-L08','c-Nbbo_LWi8|hZ1paCOsp8s|wK5SJXJSsOM'),
    ('P05-M01-L03','P05-M01-L07','m7PJPHCXiz0|hgAevxNt-bM|6g1v862Kepo|kldjCet2Rvg|TQQNe9Ir6xU'),
    ('P05-M02-L03','P05-M02-L07','nPt4FCOxPqM|x1tV4JPOlIE|-0nW9651A1k'),
    ('P05-M03-L02','P05-M03-L08','oNiNk_D8buE|THnm38y2gsA|dFGpuoaKq90|zwt9g22QI_E'),
    ('P05-M03-L04','P05-M03-L09','YUoSgh_YuXI|O9iNa_shFYQ|WVG3_j0v5tk|5hFDTq8i5sE|9NoY30prv7w|jnWQOW5wpXU'),
    ('P06-M01-L04','P06-M01-L07','JqNHY1YGy9w|dfQxpz8af9I'),
    ('P06-M02-L05','P06-M02-L06','A-hvYrUjMmk|xa_4brCzCiU'),
    ('P06-M03-L02','P06-M03-L06','fJrR-QLEdtU|BDH7aP6m-nY|man17GSV8qQ|IuREhtCAwMw|FKh1PH02XBY|eVMRUDRXyo8'),
    ('P08-M01-L02','P08-M01-L09','XN6o7FYEhpY|7JSCqtLQdnM|nncVRXEQxE8|hnD7qWJyzo8'),
    ('P08-M01-L08','P08-M01-L10','XHNT9sYOqNE|5MoOd_mfm28'),
    ('P09-M01-L01','P09-M01-L07','KIuV2Ab4_b8'),
    ('P09-M01-L06','P09-M01-L08','BhzfAQZbKJU|ow0hz2vkM-Q|e7p1F9wnz1Y'),
    ('P09-M02-L05','P09-M02-L06','No-MaZ0ejyQ|ifZcUjU508o|LQSvVfJ2iJM|5FqupU54qFg|M8c_p5KnuMM|sKKHerN_RiQ'),
    ('P09-M03-L03','P09-M03-L05','1c6mO2bXujg|L1wmA0ELkO4|wJEFqU-8sw0|5KdvSwr9I_M|Crrvw4T-wYY|fnPRsh_UWfw')
  ) m(src, dst, keys), lateral regexp_split_to_table(m.keys, '\|') k(key);
  update public.lesson_resources lr set lesson_id = d.id
  from _move v join public.lessons s on s.code = v.src join public.lessons d on d.code = v.dst, public.resources r
  where lr.lesson_id = s.id and lr.resource_id = r.id and v.key in (r.youtube_video_id, r.title->>'ar');
  get diagnostics v_n = row_count;
  if v_n <> (select count(*) from _move) then raise exception 'expected % moved links, got %', (select count(*) from _move), v_n; end if;

  -- Suggested duration of the split lessons: their core videos.
  update public.lessons l set estimated_effort_minutes = x.mins
  from (select lr.lesson_id, sum(r.duration_minutes) filter (where lr.importance = 'core') mins
        from public.lesson_resources lr join public.resources r on r.id = lr.resource_id and r.verification_status = 'verified' group by 1) x
  where x.lesson_id = l.id and x.mins is not null and l.code in (select src from _move union select dst from _move);
end $$;

-- Suggested weeks: at most 3 lessons and about two and a half hours a week, module after module.
-- Quran, hadith, names of Allah, seerah and the brain module run beside the rest and keep their weeks.
do $$
declare r record; v_pillar uuid; v_module uuid; v_week int; v_min int; v_cnt int;
begin
  for r in
    select l.id, l.module_id, m.pillar_id, m.code mcode, coalesce(l.estimated_effort_minutes, 30) mins
    from public.lessons l join public.modules m on m.id = l.module_id join public.pillars p on p.id = m.pillar_id
    where l.status = 'published' and (p.code <> 'P02' or m.code = 'P02-M05') and m.code <> 'P04-M05'
    order by p.display_order, m.display_order, l.display_order
  loop
    if v_pillar is distinct from r.pillar_id then
      v_week := case when r.mcode = 'P02-M05' then 22 else 1 end; v_min := 0; v_cnt := 0;
    elsif v_cnt = 3 or v_module <> r.module_id or v_min + r.mins > 150 then
      v_week := v_week + 1; v_min := 0; v_cnt := 0;
    end if;
    v_pillar := r.pillar_id; v_module := r.module_id; v_min := v_min + r.mins; v_cnt := v_cnt + 1;
    update public.lessons set suggested_week = v_week where id = r.id;
  end loop;
  update public.lesson_resources lr set suggested_week = l.suggested_week
  from public.lessons l where l.id = lr.lesson_id and lr.suggested_week is distinct from l.suggested_week;
end $$;
