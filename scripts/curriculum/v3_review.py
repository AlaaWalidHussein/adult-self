"""Content map v3: second review of all sources (owner's ask, 2026-12-14 04:16 Cairo).

- Bring in sources that were still unused or barely used (Dahih 38, Shaheen 16, Khateera 46,
  AJ+ Kibreet 32, Bidon Waraq 43, Moneim 37, Akhdar 42, Dupamicaffeine 41, Hazimi 28,
  Reem Zoubi 25, Harvard 56, Stanford 57, Ibn Baz 3, Mawred 52, Udemy 53, Coursera 54, Edraak 55).
- Where several sources covered the same point, merge them into one slot:
  sleep was in P04-M04-L04 and P09-M02-L01 (same video twice) -> one sleep lesson (P09-M02-L01);
  "contemplating creation" was in P06-M02-L04 and P07-M03-L04 -> one lesson (P06-M02-L04).
  The freed slots get new names and new content.
- Open one new named space for a point that many sources cover and the map lacked:
  P04-M05 "الدماغ والجهاز العصبي".
- Sequence: regulation before insight. Body, sleep, stress and the nervous system move to
  launch phase 1 next to the spiritual foundation, so a learner starts from safety.
Rows: (lesson_code, video_id or "url:<url>", registry_no, learning_role, importance, summary_ar, why_ar).
Picked by title from the channel exports; not watched from the sandbox.
"""

NEW_MODULES = [
    # code, slug, ar title, en title, ar question, en question, importance, phase, domain
    ("P04-M05", "brain-and-nervous-system", "الدماغ والجهاز العصبي", "The Brain & the Nervous System",
     "كيف يعمل دماغي وجهازي العصبي، وكيف أهدّئه وأحميه؟", "How do my brain and nervous system work, and how do I calm and protect them?",
     "core", 1, "EMO"),
]

NEW_LESSONS = [
    ("P04-M05", "P04-M05-L01", "كيف يعمل دماغك", "How Your Brain Works", 1),
    ("P04-M05", "P04-M05-L02", "الجهاز العصبي: من التوتر إلى الهدوء", "The Nervous System: From Stress to Calm", 2),
    ("P04-M05", "P04-M05-L03", "الدوبامين والمتعة والإدمان", "Dopamine, Pleasure and Addiction", 3),
    ("P04-M05", "P04-M05-L04", "الانتباه في زمن الشاشات", "Attention in the Age of Screens", 4),
    ("P04-M05", "P04-M05-L05", "الذاكرة: كيف نتذكر وننسى", "Memory: How We Remember and Forget", 5),
    ("P06-M01", "P06-M01-L06", "التشكك العلمي والمصادر الموثوقة", "Scientific Skepticism and Reliable Sources", 5),
    ("P07-M01", "P07-M01-L06", "أين أتعلم مجانًا؟", "Where Can I Learn for Free?", 5),
]

RENAMES = {
    "P04-M04-L04": ("التنفس والتهدئة السريعة", "Breathing and Quick Calming"),
    "P07-M03-L04": ("العلم في حياتنا اليومية", "Science in Everyday Life"),
}
# (lesson, resource key) links removed because the same point now lives in one slot.
REMOVE = [("P04-M04-L04", "yt:qioJf8Y8828"), ("P07-M03-L04", "yt:s1yi6kaR44M")]
PHASES = {"P04-M04": 1, "P09-M02": 1, "P03-M03": 1}

LINKS = {
    "https://binbaz.org.sa/": ("موقع الشيخ عبد العزيز بن باز", "موقع الشيخ عبد العزيز بن باز", "موقع فتاوى ودروس", 3, "islamic"),
    "https://mawred.io/": ("منصة موارد: دورات وبرامج مبنية على مواد الشيخ أحمد السيد", "Mawred", "منصة دورات", 52, "islamic"),
    "https://www.edraak.org/": ("منصة إدراك: دورات مجانية بالعربية", "إدراك", "منصة دورات", 55, "general"),
    "https://www.coursera.org/": ("Coursera: دورات جامعية (التعلم المجاني أو Audit)", "Coursera", "منصة دورات", 54, "general"),
    "https://www.udemy.com/": ("Udemy: دورات (منها المجاني)", "Udemy", "منصة دورات", 53, "general"),
}

A = [
 # ---- P04-M05 brain & nervous system (new space)
 ("P04-M05-L01","3z3xLhexAnA",32,"foundation","core","رحلة داخل الدماغ: كيف تصنع اللوزة الدماغية الخوف وكيف يهدأ. المخرج: يفهم أن الخوف استجابة جسدية يمكن تهدئتها.","مدخل مبسط ومرئي للدماغ."),
 ("P04-M05-L01","KoT7SJMzyz0",43,"understanding","enrichment","حوار مطول مع عالم أعصاب عن أسرار الدماغ. المخرج: يختار معلومة واحدة تغير نظرته لنفسه.","بدون ورق لم يكن مستخدمًا تقريبًا."),
 ("P04-M05-L01","uau3MdbOowU",33,"understanding","enrichment","حلقة عن الهرمونات وتأثيرها في المزاج والسلوك. المخرج: يربط بين حالته الجسدية ومشاعره.","يوزع د. مصطفى محمود على مسار النفس."),
 ("P04-M05-L02","mIGitI5vRK4",35,"application","core","عادات تنظم الجهاز العصبي وتنقله من التوتر للهدوء. المخرج: يجرب عادة تهدئة واحدة يوميًا لمدة أسبوع.","عملي وقصير."),
 ("P04-M05-L02","8s3waZw1as0",32,"understanding","supplementary","الضغط العصبي: ماذا يحدث في الجسم تحت الضغط. المخرج: يتعرف على علامات الضغط في جسده.","حلقة الدحيح على AJ+ كبريت، تبسيط علمي."),
 ("P04-M05-L03","1_5e2flND5g",41,"understanding","core","الجزء الأول من شرح كتاب «أمة الدوبامين»: كيف تقود المتعة السريعة إلى الإدمان. المخرج: يحدد مصدر متعة سريعة يستهلك وقته.","سلسلة شرح كتاب كاملة."),
 ("P04-M05-L03","ejPGEM3ZZsU",42,"understanding","supplementary","ملخص قصير لكتاب «أمة الدوبامين»: عندما تتحول المتعة إلى ألم. المخرج: يفهم التوازن بين اللذة والألم.","ملخص مختصر لنفس الكتاب من مصدر آخر في نفس الخانة."),
 ("P04-M05-L03","cZT9dKrxPJM",35,"application","supplementary","صيام الدوبامين: إعادة ضبط اليوم. المخرج: يجرب يومًا مخففًا من المحفزات.","تطبيق عملي."),
 ("P04-M05-L03","n1cktysJq9k",37,"understanding","enrichment","حوار مطول عن الدوبامين وعلاقته بالإدمان والحب. المخرج: يلاحظ متى يبحث عن مكافأة سريعة.","منعم لم يكن مستخدمًا تقريبًا."),
 ("P04-M05-L03","wNwjd99-AV4",42,"understanding","enrichment","ملخص كتاب عن أثر الإباحية في الدماغ. المخرج: يفهم كيف تتشكل الدائرة الإدمانية وطريق الخروج منها.","موضوع حساس ومهم للتعافي؛ مكانه الإثراء."),
 ("P04-M05-L04","1hWbccrddAI",28,"understanding","core","تعفن الدماغ وأثره على الذاكرة والتركيز. المخرج: يقيس وقت الشاشة يومًا واحدًا.","الحزيمي، بأسلوب قريب."),
 ("P04-M05-L04","V0cwx589Js8",42,"understanding","supplementary","ملخص كتاب «السطحيون»: ماذا يفعل الإنترنت بأدمغتنا. المخرج: يحدد عادة تصفح يريد تقليلها.","مصدر ثانٍ لنفس النقطة في نفس الخانة."),
 ("P04-M05-L04","j5vk174ttG8",35,"application","supplementary","عادات تقوي الدماغ. المخرج: يختار عادة واحدة يبدأ بها.","تطبيقي."),
 ("P04-M05-L04","aN8yDfHVUTQ",37,"application","enrichment","حوار عن إنقاذ النفس من تعفن الدماغ. المخرج: يضع حدًا يوميًا للمحتوى القصير.","إثراء."),
 ("P04-M05-L05","LpsIXtCN-EM",38,"understanding","core","حلقة عن فقدان الذاكرة وكيف تتكون الذكريات. المخرج: يفهم أن الذاكرة بناء وليست تسجيلًا.","الدحيح لم يكن مستخدمًا تقريبًا."),
 ("P04-M05-L05","08AF2au-Y0w",38,"understanding","supplementary","ذاكرة اللحظات القوية ولماذا نثق فيها أكثر مما ينبغي. المخرج: يراجع ذكرى قديمة بتواضع.","يكمل الحلقة السابقة."),
 ("P04-M05-L05","ZavCg_DcSiU",57,"application","enrichment","ندوة من ستانفورد (بالإنجليزية) عن روابط الدماغ والتعلم الأفضل. المخرج: يطبق تقنية مراجعة واحدة.","ستانفورد كان شبه غير مستخدم."),
 # ---- merged sleep slot + freed calming slot
 ("P09-M02-L01","KpP97oZV1fs",56,"understanding","enrichment","محاضرة من هارفارد (بالإنجليزية) عن الدماغ مع قلة النوم. المخرج: يفهم لماذا النوم أساس للتركيز والمزاج.","يجمع مصادر النوم في خانة واحدة."),
 ("P04-M04-L04","ayhDwGyCWso",28,"application","core","التنفس الصحيح وأثره على الهدوء. المخرج: يتدرب على تنفس بطيء دقيقتين مرتين يوميًا.","الخانة صارت للتهدئة بعد نقل النوم لمكان واحد."),
 ("P04-M04-L04","Byu1cFWYO84",25,"application","supplementary","التنفس من البطن وعلاقته بالأفكار السلبية. المخرج: يجرب التنفس البطني عند بداية القلق.","مصدر ثانٍ لنفس النقطة."),
 # ---- merged creation slot + freed science slot
 ("P06-M02-L04","s1yi6kaR44M",33,"reflection","enrichment","حلقة من «العلم والإيمان» عن لغة التخاطب في عالم الأحياء. المخرج: يتأمل آية في الخلق.","نُقلت هنا لتجتمع حلقات «العلم والإيمان» في خانة واحدة."),
 ("P06-M02-L04","cKAdi4-4qTg",16,"understanding","enrichment","الإنتروبي كدليل على وجود الله. المخرج: يفهم دليلًا عقليًا من الفيزياء.","مصدر 16 كان شبه غير مستخدم."),
 ("P07-M03-L04","z9VlaSRmcWE",38,"understanding","core","لماذا يصعب نطق اللغات الأجنبية: إدراك الكلام. المخرج: يلاحظ كيف يتعلم الدماغ الأصوات.","تبسيط علمي ممتع."),
 ("P07-M03-L04","shkThcSCWqM",38,"understanding","supplementary","مدخل لعلم فوق الجينات (Epigenetics). المخرج: يفهم أن البيئة والعادات تؤثر في الجسد.","يكمل الفضول العلمي."),
 ("P07-M03-L04","xSaSS197mGk",38,"reflection","enrichment","السبات عند الكائنات انطلاقًا من قصة أصحاب الكهف. المخرج: يربط بين التأمل في الخلق والعلم.","ربط لطيف بين القرآن والعلم، للتأمل لا للتفسير."),
 # ---- critical thinking: biases slot gets more sources + new skepticism lesson
 ("P06-M01-L04","dfQxpz8af9I",38,"understanding","supplementary","مغالطة الخلط بين الارتباط والسببية. المخرج: يراجع خبرًا يخلط بينهما.","مصادر متعددة لنفس النقطة في خانة واحدة."),
 ("P06-M01-L04","6Po1k_yXq9o",38,"understanding","supplementary","انحياز الإتاحة: لماذا تؤثر القصة أكثر من الأرقام. المخرج: يطلب الرقم قبل الحكم.","نفس الخانة."),
 ("P06-M01-L04","hA2y3DwLYug",38,"reflection","supplementary","أثر دانينغ كروجر: ثقة الجاهل وتواضع العالم. المخرج: يحدد مجالًا يحتاج فيه للتعلم قبل الرأي.","نفس الخانة."),
 ("P06-M01-L04","m678ClZ9La0",38,"understanding","enrichment","انحياز التأكيد: نبحث عما يؤكد رأينا. المخرج: يقرأ رأيًا مخالفًا بإنصاف.","نفس الخانة."),
 ("P06-M01-L06","OmV0UfDcRVY",38,"foundation","core","التشكك العلمي: كيف نختبر الادعاءات. المخرج: يسأل «ما الدليل؟» قبل نشر معلومة.","خانة جديدة لمنهج التحقق."),
 ("P06-M01-L06","YgKyFV8n9Js",38,"understanding","supplementary","مراجعة الأقران وكيف يصبح المصدر موثوقًا. المخرج: يفرق بين دراسة محكّمة ورأي.","يكمل الخانة."),
 # ---- thinking patterns and social comparison
 ("P04-M01-L03","obhciS90EWA",38,"understanding","enrichment","النبوءة التي تحقق نفسها: كيف تصنع توقعاتنا الواقع. المخرج: يراجع توقعًا سلبيًا عن نفسه.","يكمل أنماط التفكير."),
 ("P06-M04-L03","FQrs9QiwWic",38,"reflection","supplementary","المقارنة الاجتماعية وأثرها. المخرج: يلاحظ متى يقارن نفسه بغيره على السوشيال ميديا.","يكمل خانة السوشيال ميديا."),
 # ---- money
 ("P09-M01-L04","1V7DVYpnSPs",38,"understanding","supplementary","التضخم ببساطة: لماذا تقل قيمة الفلوس. المخرج: يفهم أثر التضخم على مدخراته.","الدحيح موزع على المال."),
 # ---- relationships and faith questions
 ("P05-M01-L03","73vK6STcuoI",46,"understanding","enrichment","حلقة توعية قصيرة عن العنف الأسري. المخرج: يعرف أن العنف ليس أمرًا طبيعيًا وأن طلب المساعدة حق.","المصدر 46 كان غير مستخدم؛ اخترت حلقة التوعية فقط لأن بقية محتواه لا يناسب منطلقات المنصة."),
 ("P06-M02-L02","TPfQRaUoU1w",16,"understanding","supplementary","موقف ستيفن هوكينغ من وجود الله ونقده. المخرج: يفرق بين سلطة العالم في تخصصه ورأيه في الغيب.","مصدر 16 في خانته الطبيعية."),
 # ---- worship references and free learning
 ("P03-M01-L01","url:https://binbaz.org.sa/",3,"foundation","enrichment","موقع الشيخ ابن باز للدروس والفتاوى في العبادات. المخرج: يعرف أين يسأل أهل العلم عن الأحكام. المنصة لا تُفتي.","السجل 3 كان غير مستخدم."),
 ("P03-M02-L01","url:https://mawred.io/",52,"foundation","enrichment","منصة موارد: دورات وبرامج مبنية على مواد الشيخ أحمد السيد. المخرج: يختار دورة واحدة للتعمق.","السجل 52 مرتبط بالسجل 1."),
 ("P07-M01-L06","url:https://www.edraak.org/",55,"application","core","منصة إدراك: دورات مجانية بالعربية في مجالات كثيرة. المخرج: يسجل في دورة واحدة تناسب هدفه.","السجل 55 كان غير مستخدم."),
 ("P07-M01-L06","url:https://www.coursera.org/",54,"application","supplementary","Coursera: دورات جامعية؛ كثير منها يمكن حضوره مجانًا والشهادة قد تكون مدفوعة. المخرج: يجد دورة مجانية في مجاله.","السجل 54."),
 ("P07-M01-L06","url:https://www.udemy.com/",53,"application","enrichment","Udemy: دورات متنوعة منها المجاني؛ راجع التقييمات والمدرّس قبل البدء. المخرج: يقارن بين دورتين قبل الاختيار.","السجل 53."),
]
