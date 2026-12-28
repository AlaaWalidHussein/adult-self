// صحبة القرآن والسنة — the Quran & Sunnah companionship path.
// Design doc: https://claude.ai/artifact/VJJjnVosciSm977qAX1QN5
// Rules: no points, no streaks, no counters, no guilt; every text carries a badge for its kind
// (Quran / hadith with takhrij and grading / tafsir with its source / platform prompt / personal);
// the platform never issues fatwa. Quran, tafsir and hadith texts come only from the database,
// which is loaded verbatim from verified datasets (scripts/quran/build_quran_path.py).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, ExternalLink, Flag, Heart, Leaf, Moon, RefreshCw, Settings, Sparkles, X } from 'lucide-react';
import './companionship.css';
import { forgetScroll, writePlace } from '../keepPlace.js';

const LS_PLAN = 'adult-self-companionship-plan';
const LS_ACTIVE = 'adult-self-companionship-last-active';
const LS_REMINDED = 'adult-self-companionship-reminded';
const LS_REVIEW_SKIP = 'adult-self-companionship-review-skip';

const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 86400000);
const dayNumber = (s = ymd()) => Math.floor(parseYmd(s).getTime() / 86400000 + 0.5);
const weekStart = (s = ymd()) => { const d = parseYmd(s); d.setDate(d.getDate() - ((d.getDay() + 1) % 7)); return ymd(d); }; // weeks start on Saturday
const arNum = n => Number(n).toLocaleString('ar-EG-u-nu-latn', { useGrouping: false });
const readJson = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } };
const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };

export const COMPONENTS = ['tilawa', 'tadabbur', 'hadith', 'sunnah', 'dhikr', 'dua', 'lesson', 'seerah', 'names', 'muhasaba'];
const SIZES = {
  minimal: { components: ['tadabbur', 'dhikr'], pages: 0 },
  short: { components: ['tilawa', 'tadabbur', 'sunnah'], pages: 1 },
  medium: { components: ['tilawa', 'tadabbur', 'lesson', 'dua'], pages: 3 },
  wide: { components: ['tilawa', 'tadabbur', 'hadith', 'lesson', 'seerah', 'muhasaba'], pages: 5 },
};
const SIZE_ORDER = ['minimal', 'short', 'medium', 'wide'];
const DEFAULT_PLAN = { size: 'short', components: SIZES.short.components, recitation_pages: 1, days: [0, 1, 2, 3, 4, 5, 6], reminder_enabled: false, reminder_time: '20:00', intention: '', next_page: 1 };
const DISTRESS = ['انتحار', 'أنتحر', 'انتحر', 'اموت نفسي', 'أموت نفسي', 'أؤذي نفسي', 'اذي نفسي', 'أأذي نفسي', 'مش عايزة أعيش', 'مش عايز أعيش', 'مش عاوزة أعيش', 'نفسي أموت', 'suicide', 'kill myself', 'hurt myself', 'self-harm'];

function useText(lang, gender) {
  const ar = lang !== 'en';
  const f = gender === 'female'; // the general form for everyone else, visitors included
  const g = (fem, masc) => (f ? fem : masc);
  return useMemo(() => ar ? {
    kicker: 'صحبة يومية من غير عدّاد', title: 'صحبة القرآن والسنة',
    desc: g('خدي من الورد ما يناسب يومك، قليلًا كان أو كثيرًا. مفيش نقاط ولا سلاسل هنا.', 'خد من الورد ما يناسب يومك، قليلًا كان أو كثيرًا. مفيش نقاط ولا سلاسل هنا.'),
    comp: { tilawa: 'ورد التلاوة', tadabbur: 'آية للتدبر', hadith: 'حديث وعمل (الأربعون النووية)', sunnah: 'سنة يومية', dhikr: 'ذكر اليوم', dua: 'دعاء من القرآن', lesson: 'درس قصير', seerah: 'من السيرة وقصص الأنبياء', names: 'أسماء الله الحسنى', muhasaba: 'محاسبة رحيمة' },
    compHint: { tilawa: 'صفحات من المصحف تكمل من حيث توقفت', tadabbur: 'آية بمعناها من تفسير معتمد وسؤال تأمل', hadith: 'حديث بتخريجه ودرجته وخطوة عمل', sunnah: 'سنة واحدة يمكن إحياؤها اليوم', dhikr: 'ذكر ثابت في السنة', dua: 'دعاء من آيات القرآن', lesson: 'درس من مساري التعليمي', seerah: 'موقف من السيرة', names: 'اسم من أسماء الله ومعناه', muhasaba: g('سؤالين آخر اليوم، خاصين بيكي', 'سؤالين آخر اليوم، خاصين بيك') },
    size: { minimal: 'ورد الحد الأدنى', short: 'ورد قصير', medium: 'ورد متوسط', wide: 'ورد واسع' },
    sizeTime: { minimal: '2–3 دقايق', short: '10 دقايق', medium: '20 دقيقة', wide: '30 دقيقة أو أكثر' },
    days: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
    setupTitle: g('نبدأ بهدوء', 'نبدأ بهدوء'), setupDesc: g('ثلاثة أسئلة بس، وتقدري تغيّري أي حاجة بعدين من غير أي تقييم.', 'ثلاثة أسئلة بس، وتقدر تغيّر أي حاجة بعدين من غير أي تقييم.'),
    q1: g('كام وقت يناسبك في اليوم؟', 'كام وقت يناسبك في اليوم؟'), q2: g('تبدئي بإيه؟ (اختاري اتنين أو أكتر)', 'تبدأ بإيه؟ (اختار اتنين أو أكتر)'), q3: 'أيام الورد',
    pages: 'عدد صفحات التلاوة', reminder: g('تذكير لطيف مرة واحدة في اليوم', 'تذكير لطيف مرة واحدة في اليوم'), reminderAt: 'الساعة',
    intention: g('جملة نيتك (تكتبيها بنفسك)', 'جملة نيتك (تكتبها بنفسك)'), intentionPh: 'مثال: أريد أن أعرف ربي وأن يكون القرآن رفيق يومي',
    start: g('ابدئي الصحبة', 'ابدأ الصحبة'), save: 'حفظ', cancel: 'إلغاء', editPlan: g('عدّلي الخطة', 'عدّل الخطة'),
    yourIntention: 'نيتك', renew: g('جدّدي النية', 'جدّد النية'), renewHint: g('قبل ما تبدئي: استحضري نيتك.', 'قبل ما تبدأ: استحضر نيتك.'),
    modeNormal: 'ورد اليوم', modeBusy: 'يوم مزدحم', modeExcuse: 'يوم عذر',
    busyNote: 'ورد اليوم بقى ورد الحد الأدنى. ده مش تقصير، ده تكيّف مع يومك.',
    excuseNote: 'ورد بديل: ذكر ودعاء واستماع.',
    fiqhBadge: 'خلاف فقهي',
    fiqhText: 'قراءة الحائض للقرآن مسألة فيها خلاف فقهي معتبر بين العلماء، والموقع لا يرجّح فيها ولا يفتي. للسؤال عن حالتك، ارجعي لأهل العلم الموثوقين أو جهات الفتوى الرسمية في بلدك.',
    restDay: g('النهارده مش من أيام وردك. لو حبيتي، دي آية اليوم وذكر خفيف.', 'النهارده مش من أيام وردك. لو حبيت، دي آية اليوم وذكر خفيف.'),
    welcomeBack: g('أهلًا بيكي', 'أهلًا بيك'), welcomeText: 'الصحبة مستنياك، قليلًا كان أو كثيرًا.',
    continue: g('أكملي من حيث توقفتِ', 'أكمل من حيث توقفت'), minimalStart: g('ابدئي بورد الحد الأدنى', 'ابدأ بورد الحد الأدنى'),
    done: 'تمّ', undo: 'إلغاء', report: 'بلّغ عن خطأ', reportTitle: 'بلاغ عن خطأ في المحتوى', reportPh: 'إيه الخطأ اللي لاحظته؟', send: 'إرسال', reportThanks: 'وصل البلاغ، وهيرجع المحتوى للمراجعة. شكرًا.',
    badgeQuran: 'قرآن', badgeTafsir: 'تفسير', badgeHadith: 'حديث', badgePrompt: 'تأمل مقترح من الموقع', badgePersonal: 'تأملك الشخصي (خاص)', badgeAction: 'خطوة عمل مقترحة',
    tafsirSrc: 'التفسير الميسر — مجمع الملك فهد لطباعة المصحف الشريف', showTafsir: 'المعنى من التفسير الميسر', hideTafsir: 'إخفاء المعنى',
    tafsirNote: 'المعنى منسوب لمصدره، ومش المعنى الوحيد للآية.',
    reflectPh: g('سطر عن أثر الآية عليكي…', 'سطر عن أثر الآية عليك…'), actionPh: g('نيتك للعمل اليوم (اختياري)', 'نيتك للعمل اليوم (اختياري)'),
    fromHadith: 'من نص الحديث', fullText: 'النص الكامل بالإسناد', hideFull: 'إخفاء النص الكامل', narrated: 'من',
    grading: 'الدرجة', disagreement: 'ملاحظة في التخريج',
    pagesRange: (a, b) => a === b ? `صفحة ${arNum(a)}` : `الصفحات ${arNum(a)}–${arNum(b)}`,
    readDone: g('قرأتها', 'قرأتها'), listen: 'استماع على Quran.com', changeStart: 'تغيير مكان البداية', tapAyah: g('اضغطي على أي آية لعرض معناها.', 'اضغط على أي آية لعرض معناها.'),
    restarted: 'رجعنا لأول المصحف. بارك الله في صحبتك.',
    hadithSignin: 'حديث اليوم من الأربعين النووية بيظهر بعد تسجيل الدخول.', openLesson: 'افتح في مساري التعليمي',
    lessonText: 'درس قصير من مسار «صحبة القرآن والسنة» في مساري التعليمي.', seerahText: 'مواقف من السيرة وقصص الأنبياء في مساري التعليمي.', namesText: 'أسماء الله الحسنى ومعانيها في مساري التعليمي.',
    mq1: g('إيه اللي أعانك النهارده؟', 'إيه اللي أعانك النهارده؟'), mq2: g('إيه حاجة واحدة تحبي تصلحيها بكرة؟', 'إيه حاجة واحدة تحب تصلحها بكرة؟'),
    muhasabaNote: 'المحاسبة هنا رحمة مش جلد ذات، ومش بديل عن المختص.',
    distress: g('واضح إن الحمل تقيل عليك. مش لازم تشيليه لوحدك: كلّمي حد بتثقي فيه، أو مختص نفسي، أو خط مساعدة في بلدك. ولو في خطر دلوقتي، اتصلي بالطوارئ.', 'واضح إن الحمل تقيل عليك. مش لازم تشيله لوحدك: كلّم حد بتثق فيه، أو مختص نفسي، أو خط مساعدة في بلدك. ولو في خطر دلوقتي، اتصل بالطوارئ.'),
    listenTitle: 'استماع للقرآن', listenText: g('اسمعي صفحة أو سورة بهدوء.', 'اسمع صفحة أو سورة بهدوء.'),
    reviewTitle: 'مراجعة الأسبوع', reviewDesc: 'نظرة هادئة على أسبوعك، كذكرى لا كإحصاء.', memories: 'من تأملاتك الأسبوع ده', noMemories: 'مفيش تأملات مكتوبة الأسبوع ده، ودا عادي.',
    touched: g('إيه اللي أثّر فيكي الأسبوع ده؟', 'إيه اللي أثّر فيك الأسبوع ده؟'), changeSize: g('تحبي تغيّري حجم الورد؟', 'تحب تغيّر حجم الورد؟'), keep: 'يفضل زي ما هو', later: 'مش دلوقتي', reviewSaved: 'اتحفظت مراجعتك',
    growTitle: g('اقتراح لو حابة', 'اقتراح لو حابب'), growText: s => g(`بقالك فترة مستقرة في الورد. لو حاسة إن عندك مساحة، ممكن تجربي «${s}». ولو لأ، فالورد الحالي كفاية وزيادة.`, `بقالك فترة مستقر في الورد. لو حاسس إن عندك مساحة، ممكن تجرب «${s}». ولو لأ، فالورد الحالي كفاية وزيادة.`),
    growYes: 'أجرّب', growNo: 'كده مناسب',
    footer: 'مفيش نقاط ولا عدّاد أيام ولا ترتيب في المسار ده، والغياب مش بيتسجل كتقصير. المحتوى للتعلّم والتذكير، ومش فتوى: للأحكام ارجع لأهل العلم.',
    signin: g('سجّل الدخول عشان تحفظ خطتك وتأملاتك.', 'سجّل الدخول عشان تحفظ خطتك وتأملاتك.'),
    guestBanner: g('دي معاينة للمسار. تقدري تتصفحي كل حاجة، والحفظ بعد تسجيل الدخول.', 'دي معاينة للمسار. تقدر تتصفح كل حاجة، والحفظ بعد تسجيل الدخول.'),
    saved: 'اتحفظ', loading: 'جاري التحميل…', noContent: 'محتوى المسار لسه مش متاح على قاعدة البيانات دي.',
    surah: 'سورة', ayah: 'آية', ayat: 'الآيات', readHere: 'اقرأ هنا', hidePages: 'إخفاء الصفحات', source: 'المصدر',
    reviewStatus: 'النص مطابق آليًا لمصدره؛ المراجعة الشرعية البشرية لسه جارية.',
  } : {
    kicker: 'A DAILY COMPANIONSHIP, NO COUNTERS', title: 'Quran & Sunnah Companionship',
    desc: 'Take what fits your day, little or much. No points or streaks here.',
    comp: { tilawa: 'Recitation', tadabbur: 'A verse to reflect on', hadith: 'Hadith & action (Nawawi 40)', sunnah: 'Daily sunnah', dhikr: 'Dhikr of the day', dua: "Du'a from the Quran", lesson: 'Short lesson', seerah: 'Seerah & prophets', names: 'Names of Allah', muhasaba: 'Gentle self-review' },
    compHint: { tilawa: 'Mushaf pages, continuing where you stopped', tadabbur: 'A verse, its meaning from a named tafsir, a question', hadith: 'Hadith with source, grading and one step', sunnah: 'One sunnah to revive today', dhikr: 'A dhikr from the Sunnah', dua: "A du'a from Quranic verses", lesson: 'A lesson from My Roadmap', seerah: 'A moment from the Seerah', names: 'A Name of Allah and its meaning', muhasaba: 'Two private evening questions' },
    size: { minimal: 'Minimum wird', short: 'Short wird', medium: 'Medium wird', wide: 'Wide wird' },
    sizeTime: { minimal: '2–3 min', short: '10 min', medium: '20 min', wide: '30+ min' },
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    setupTitle: 'Begin gently', setupDesc: 'Three questions. You can change anything later, with no judgement.',
    q1: 'How much time fits your day?', q2: 'What would you like to start with? (two or more)', q3: 'Wird days',
    pages: 'Pages of recitation', reminder: 'One gentle reminder a day', reminderAt: 'At',
    intention: 'Your intention, in your own words', intentionPh: 'e.g. I want to know my Lord and keep the Quran close every day',
    start: 'Start', save: 'Save', cancel: 'Cancel', editPlan: 'Edit plan',
    yourIntention: 'Your intention', renew: 'Renew intention', renewHint: 'Before you begin: bring your intention to mind.',
    modeNormal: "Today's wird", modeBusy: 'Busy day', modeExcuse: 'Excused day',
    busyNote: "Today's wird is now the minimum. That is adapting, not falling short.",
    excuseNote: "An alternative wird: dhikr, du'a and listening.",
    fiqhBadge: 'Fiqh difference',
    fiqhText: 'Whether a menstruating woman may recite the Quran is a matter of recognised scholarly difference. The platform does not take a side or issue rulings; please ask trusted scholars or official fatwa bodies.',
    restDay: "Today isn't one of your wird days. If you like, here is today's verse and a light dhikr.",
    welcomeBack: 'Welcome', welcomeText: 'Your companionship is here, whether a little or a lot.',
    continue: 'Continue where I stopped', minimalStart: 'Start with the minimum wird',
    done: 'Done', undo: 'Undo', report: 'Report an error', reportTitle: 'Report a content error', reportPh: 'What did you notice?', send: 'Send', reportThanks: 'Thank you. The item goes back to review.',
    badgeQuran: 'Quran', badgeTafsir: 'Tafsir', badgeHadith: 'Hadith', badgePrompt: 'Reflection prompt (platform)', badgePersonal: 'Your reflection (private)', badgeAction: 'Suggested step', reviewedEn: "Compared with al-Shaarawi's tafsir of this verse",
    tafsirSrc: 'al-Tafsir al-Muyassar — King Fahd Quran Complex', showTafsir: 'Meaning (al-Muyassar)', hideTafsir: 'Hide meaning',
    tafsirNote: 'The meaning is attributed to its source and is not the only reading of the verse.',
    reflectPh: 'One line about what this verse means to you…', actionPh: 'Your intention for action today (optional)',
    fromHadith: 'From the hadith', fullText: 'Full text with chain', hideFull: 'Hide full text', narrated: 'From',
    grading: 'Grading', disagreement: 'Note on the grading',
    pagesRange: (a, b) => a === b ? `Page ${a}` : `Pages ${a}–${b}`,
    readDone: 'I read it', listen: 'Listen on Quran.com', changeStart: 'Change starting point', tapAyah: 'Tap any verse to see its meaning.',
    restarted: 'Back to the start of the mushaf. May Allah bless your companionship.',
    hadithSignin: "Sign in to see today's hadith from the Forty Nawawi.", openLesson: 'Open in My Roadmap',
    lessonText: 'A short lesson from the Quran & Sunnah track in My Roadmap.', seerahText: 'Moments from the Seerah in My Roadmap.', namesText: 'The Names of Allah in My Roadmap.',
    mq1: 'What helped you today?', mq2: 'One thing you would like to mend tomorrow?',
    muhasabaNote: 'This is gentle self-review, not self-blame, and not a substitute for a professional.',
    distress: 'It sounds heavy. You do not have to carry it alone: talk to someone you trust, a mental-health professional, or a local helpline. If you are in danger now, call emergency services.',
    listenTitle: 'Listen to the Quran', listenText: 'Listen to a page or a surah calmly.',
    reviewTitle: 'Weekly review', reviewDesc: 'A calm look at your week, as memories, not statistics.', memories: 'From your reflections this week', noMemories: 'No written reflections this week, and that is fine.',
    touched: 'What touched you this week?', changeSize: 'Would you like to change your wird size?', keep: 'Keep it as it is', later: 'Not now', reviewSaved: 'Review saved',
    growTitle: 'A suggestion, if you like', growText: s => `You have been steady for a while. If you have room, you could try "${s}". If not, your current wird is more than enough.`,
    growYes: "I'll try", growNo: 'This fits me',
    footer: 'No points, day counters or rankings in this path, and absence is never recorded as failure. Content is for learning and reminding, not fatwa: ask scholars for rulings.',
    signin: 'Sign in to save your plan and reflections.', guestBanner: 'This is a preview. Browse everything; saving needs sign-in.',
    saved: 'Saved', loading: 'Loading…', noContent: 'Path content is not available on this database yet.',
    surah: 'Surah', ayah: 'Ayah', ayat: 'Verses', readHere: 'Read here', hidePages: 'Hide pages', source: 'Source',
    reviewStatus: 'Text machine-matched to its source; human scholarly review is ongoing.',
  }, [ar, f]);
}

function Badge({ kind, children }) { return <span className={'cp-badge cp-badge-' + kind}>{children}</span>; }

function AyahText({ rows, lang, onTap, openKey }) {
  return <div className="cp-quran" lang="ar" dir="rtl">{rows.map(r => {
    const k = r.surah + ':' + r.ayah;
    return <React.Fragment key={k}><span className={'cp-ayah' + (onTap ? ' tappable' : '') + (openKey === k ? ' open' : '')} onClick={onTap ? () => onTap(r) : undefined} role={onTap ? 'button' : undefined} tabIndex={onTap ? 0 : undefined}>{r.text_uthmani}</span><span className="cp-ayah-no">﴿{arNum(r.ayah)}﴾</span> </React.Fragment>;
  })}</div>;
}

function refLabel(surahs, s, a1, a2, T, ar) {
  const name = surahs[s]?.[ar ? 'name_ar' : 'name_en'] || s;
  const nums = a1 === a2 ? (ar ? arNum(a1) : a1) : (ar ? `${arNum(a1)}–${arNum(a2)}` : `${a1}–${a2}`);
  return `${T.surah} ${name}: ${a1 === a2 ? T.ayah : T.ayat} ${nums}`;
}

export default function CompanionshipPath({ sb, session, lang, demo, notify, onGo, gender }) {
  const ar = lang !== 'en';
  const T = useText(lang, gender);
  const uid = session?.user?.id;
  const today = ymd();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [surahs, setSurahs] = useState({});
  const [basmala, setBasmala] = useState('');
  const [plan, setPlan] = useState(null);         // saved plan (null = none yet)
  const [draft, setDraft] = useState(null);       // plan being edited in setup
  const [days, setDays] = useState([]);           // last 28 days of rows
  const [lastReview, setLastReview] = useState(null);
  const [verses, setVerses] = useState({});       // key -> rows
  const [hadith, setHadith] = useState(null);
  const [returnDismissed, setReturnDismissed] = useState(false);
  const [report, setReport] = useState(null);
  const [renewing, setRenewing] = useState(false);
  const [guestDay, setGuestDay] = useState({ mode: 'normal', done: [] });
  const saveTimer = useRef({});
  const rowRef = useRef(null);
  const [reviewSkipped, setReviewSkipped] = useState(false);

  const signedIn = !!(sb && uid && !demo);
  const nudge = () => notify?.(T.signin);
  // Opens the roadmap on a module (P02-M03) or directly on a lesson (P02-M02-L07).
  const openPath = async code => {
    const moduleCode = code.slice(0, 7), isLesson = code.length > 7;
    const [m, l] = await Promise.all([
      sb.from('modules').select('id').eq('code', moduleCode).maybeSingle(),
      isLesson ? sb.from('lessons').select('id').eq('code', code).eq('status', 'published').maybeSingle() : { data: null },
    ]);
    writePlace('roadmap.query', '');
    writePlace('roadmap.module', m.data?.id || '');
    writePlace('roadmap.lesson', l.data?.id || '');
    writePlace('roadmap.focusModule', isLesson ? '' : m.data?.id || '');
    if (l.data) forgetScroll('roadmap/' + l.data.id);
    onGo?.('roadmap');
  };

  // ---------- loading ----------
  const load = useCallback(async () => {
    if (!sb) { setLoading(false); return; }
    setLoading(true);
    const [it, su, bs] = await Promise.all([
      sb.from('companionship_items').select('*').eq('status', 'published').order('display_order'),
      sb.from('quran_surahs').select('number,name_ar,name_en,ayah_count').order('number'),
      sb.from('quran_ayahs').select('text_uthmani').eq('surah', 1).eq('ayah', 1).maybeSingle(),
    ]);
    if (bs.data) setBasmala(bs.data.text_uthmani);
    if (!it.error) setItems(it.data || []);
    if (!su.error) setSurahs(Object.fromEntries((su.data || []).map(x => [x.number, x])));
    if (signedIn) {
      const since = new Date(); since.setDate(since.getDate() - 28);
      const [pl, dy, rv] = await Promise.all([
        sb.from('companionship_plans').select('*').eq('user_id', uid).maybeSingle(),
        sb.from('companionship_days').select('*').eq('user_id', uid).gte('day', ymd(since)).order('day', { ascending: false }),
        sb.from('companionship_weekly_reviews').select('*').eq('user_id', uid).order('week_start', { ascending: false }).limit(1),
      ]);
      if (pl.error) notify?.(pl.error.message);
      const p = pl.data ? { ...pl.data, reminder_time: pl.data.reminder_time?.slice(0, 5) || '20:00' } : null;
      setPlan(p);
      if (!p) setDraft({ ...DEFAULT_PLAN });
      setDays(dy.data || []);
      setLastReview(rv.data?.[0] || null);
      if (p) writeJson(LS_PLAN, { days: p.days, reminder_enabled: p.reminder_enabled, reminder_time: p.reminder_time });
      const last = (dy.data || [])[0]?.day; if (last) writeJson(LS_ACTIVE, last);
    } else {
      setPlan(null);
    }
    setLoading(false);
  }, [sb, uid, signedIn]);
  useEffect(() => { load(); }, [load]);

  const effectivePlan = plan || (!signedIn ? DEFAULT_PLAN : null);
  const todayRow = signedIn ? (days.find(d => d.day === today) || { day: today, mode: 'normal', done: [] }) : { day: today, ...guestDay };
  rowRef.current = todayRow;

  // ---------- today's picks (same for everyone on a given day) ----------
  const dn = dayNumber(today);
  const pick = useCallback((kind, offset = 0) => { const list = items.filter(x => x.kind === kind); return list.length ? list[(dn + offset) % list.length] : null; }, [items, dn]);
  const picks = useMemo(() => ({ tadabbur: pick('tadabbur'), dua: pick('dua', 3), sunnah: pick('sunnah', 1), dhikr: pick('dhikr', 2) }), [pick]);
  const nawawiNo = (dn % 42) + 1;

  const fetchRange = useCallback(async (key, s, a1, a2) => {
    if (!sb || verses[key]) return;
    const r = await sb.from('quran_ayahs').select('surah,ayah,page,text_uthmani,tafsir_muyassar').eq('surah', s).gte('ayah', a1).lte('ayah', a2).order('ayah');
    if (!r.error) setVerses(v => ({ ...v, [key]: r.data || [] }));
  }, [sb, verses]);
  const fetchPages = useCallback(async (p1, p2) => {
    const key = `p${p1}-${p2}`;
    if (!sb || verses[key]) return;
    const r = await sb.from('quran_ayahs').select('surah,ayah,page,text_uthmani,tafsir_muyassar').gte('page', p1).lte('page', p2).order('surah').order('ayah');
    if (!r.error) setVerses(v => ({ ...v, [key]: r.data || [] }));
  }, [sb, verses]);

  useEffect(() => {
    for (const k of ['tadabbur', 'dua']) { const it = picks[k]; if (it) fetchRange(it.id, it.surah, it.ayah_from, it.ayah_to); }
  }, [picks, fetchRange]);
  useEffect(() => {
    if (!signedIn) { setHadith(null); return; }
    sb.from('islamic_evidence').select('external_key,text_ar,hadith_grading,scholarly_disagreement,source_url').eq('external_key', 'nawawi40:' + nawawiNo).maybeSingle()
      .then(({ data }) => setHadith(data || null));
  }, [signedIn, sb, nawawiNo]);

  // ---------- saving ----------
  const saveDay = useCallback(async patch => {
    if (!signedIn) { setGuestDay(g => ({ ...g, ...patch })); if (patch.reflection === undefined && patch.helped === undefined) nudge(); return; }
    const row = { ...rowRef.current, ...patch, user_id: uid, day: today };
    setDays(ds => [row, ...ds.filter(d => d.day !== today)]);
    writeJson(LS_ACTIVE, today);
    const { error } = await sb.from('companionship_days').upsert({ user_id: uid, day: today, mode: row.mode, done: row.done, reflection: row.reflection ?? null, action_note: row.action_note ?? null, helped: row.helped ?? null, to_fix: row.to_fix ?? null }, { onConflict: 'user_id,day' });
    if (error) notify?.(error.message);
  }, [signedIn, uid, today, sb]);
  const saveText = (field, value) => {
    if (!signedIn) { setGuestDay(g => ({ ...g, [field]: value })); return; }
    setDays(ds => { const cur = ds.find(d => d.day === today) || { day: today, mode: 'normal', done: [] }; return [{ ...cur, [field]: value }, ...ds.filter(d => d.day !== today)]; });
    clearTimeout(saveTimer.current[field]);
    saveTimer.current[field] = setTimeout(() => saveDay({ [field]: value }), 900);
  };
  const toggleDone = c => { const done = rowRef.current.done || []; saveDay({ done: done.includes(c) ? done.filter(x => x !== c) : [...done, c] }); };
  const setMode = m => saveDay({ mode: todayRow.mode === m ? 'normal' : m });

  const savePlan = async (p, quiet) => {
    if (!signedIn) { nudge(); return false; }
    const body = { user_id: uid, size: p.size, components: p.components, recitation_pages: p.components.includes('tilawa') ? Math.max(1, Number(p.recitation_pages) || 1) : Number(p.recitation_pages) || 0, days: p.days, reminder_enabled: !!p.reminder_enabled, reminder_time: p.reminder_enabled ? p.reminder_time : null, intention: (p.intention || '').trim() || null, next_page: p.next_page || 1, growth_dismissed_at: p.growth_dismissed_at || null };
    const { data, error } = await sb.from('companionship_plans').upsert(body, { onConflict: 'user_id' }).select().single();
    if (error) { notify?.(error.message); return false; }
    const np = { ...data, reminder_time: data.reminder_time?.slice(0, 5) || '20:00' };
    setPlan(np); writeJson(LS_PLAN, { days: np.days, reminder_enabled: np.reminder_enabled, reminder_time: np.reminder_time });
    if (np.reminder_enabled && typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    if (!quiet) notify?.(T.saved);
    return true;
  };

  // ---------- derived states ----------
  const lastActive = signedIn ? days.find(d => d.day !== today)?.day : null;
  const showReturn = signedIn && plan && !returnDismissed && !days.some(d => d.day === today) && lastActive && daysBetween(lastActive, today) > 3;
  const isWirdDay = !effectivePlan || effectivePlan.days.includes(parseYmd(today).getDay());
  const mode = todayRow.mode || 'normal';
  let comps;
  if (mode === 'busy') comps = SIZES.minimal.components;
  else if (mode === 'excuse') comps = ['dhikr', 'dua', 'listen', 'fiqh'];
  else if (!isWirdDay) comps = SIZES.minimal.components;
  else comps = effectivePlan ? COMPONENTS.filter(c => effectivePlan.components.includes(c)) : [];

  const ws = weekStart(today);
  const wd = parseYmd(today).getDay();
  const reviewDue = signedIn && plan && !reviewSkipped && daysBetween(plan.created_at.slice(0, 10), today) >= 6 && lastReview?.week_start !== ws && readJson(LS_REVIEW_SKIP, '') !== ws && (wd === 4 || wd === 5 || !lastReview || daysBetween(lastReview.week_start, today) >= 10);
  const recentDays = days.filter(d => daysBetween(d.day, today) < 21 && (d.done || []).length > 0).length;
  const growDue = signedIn && plan && plan.size !== 'wide' && daysBetween(plan.size_changed_at.slice(0, 10), today) >= 21 && recentDays >= 12 && (!plan.growth_dismissed_at || daysBetween(plan.growth_dismissed_at.slice(0, 10), today) >= 30);

  if (!sb) return <div className="content cp-page"><Head T={T} /><div className="panel cp-empty">{T.noContent}</div></div>;
  if (loading) return <div className="content cp-page"><Head T={T} /><div className="loading">{T.loading}</div></div>;

  if (draft && (!plan || draft.editing)) {
    return <div className="content cp-page"><Head T={T} />
      <Setup T={T} ar={ar} draft={draft} setDraft={setDraft} signedIn={signedIn} onCancel={plan ? () => setDraft(null) : null}
        onSave={async () => { if (await savePlan(draft)) setDraft(null); }} />
    </div>;
  }

  return <div className="content cp-page">
    <Head T={T} action={<button className="ghost-btn cp-edit" onClick={() => setDraft({ ...(plan || DEFAULT_PLAN), editing: true })}><Settings size={15} />{T.editPlan}</button>} />
    {!signedIn && <div className="cp-guest">{T.guestBanner}</div>}

    {showReturn && <section className="panel cp-return">
      <Sparkles size={20} />
      <div><h3>{T.welcomeBack}</h3><p>{T.welcomeText}</p></div>
      <div className="cp-return-actions">
        <button className="primary-btn" onClick={() => setReturnDismissed(true)}>{T.continue}</button>
        <button className="ghost-btn" onClick={() => { setReturnDismissed(true); saveDay({ mode: 'busy' }); }}>{T.minimalStart}</button>
      </div>
    </section>}

    <section className="cp-intention">
      <div className="cp-intention-main">
        <Heart size={16} />
        {renewing ? <IntentionEdit T={T} value={plan?.intention || ''} onCancel={() => setRenewing(false)} onSave={async v => { if (await savePlan({ ...plan, intention: v })) setRenewing(false); }} />
          : <div><small>{T.renewHint}</small>{(plan?.intention) ? <p><b>{T.yourIntention}:</b> «{plan.intention}»</p> : null}</div>}
      </div>
      {!renewing && <button className="ghost-btn" onClick={() => signedIn && plan ? setRenewing(true) : nudge()}>{T.renew}</button>}
    </section>

    <div className="cp-modes" role="group">
      {[['normal', T.modeNormal, Leaf], ['busy', T.modeBusy, RefreshCw], ['excuse', T.modeExcuse, Moon]].map(([m, l, Icon]) =>
        <button key={m} className={mode === m ? 'active' : ''} onClick={() => m === 'normal' ? saveDay({ mode: 'normal' }) : setMode(m)}><Icon size={14} />{l}</button>)}
    </div>
    {mode === 'busy' && <p className="cp-note">{T.busyNote}</p>}
    {mode === 'excuse' && <p className="cp-note">{T.excuseNote}</p>}
    {mode === 'normal' && !isWirdDay && <p className="cp-note">{T.restDay}</p>}

    {growDue && <section className="panel cp-grow">
      <div><b>{T.growTitle}</b><p>{T.growText(T.size[SIZE_ORDER[SIZE_ORDER.indexOf(plan.size) + 1]])}</p></div>
      <div className="cp-return-actions">
        <button className="secondary-btn" onClick={() => { const s = SIZE_ORDER[SIZE_ORDER.indexOf(plan.size) + 1]; setDraft({ ...plan, size: s, components: Array.from(new Set([...plan.components, ...SIZES[s].components])), recitation_pages: Math.max(plan.recitation_pages, SIZES[s].pages), editing: true }); }}>{T.growYes}</button>
        <button className="ghost-btn" onClick={() => savePlan({ ...plan, growth_dismissed_at: new Date().toISOString() }, true)}>{T.growNo}</button>
      </div>
    </section>}

    {items.length === 0 && <div className="panel cp-empty">{T.noContent}</div>}

    <div className="cp-cards">
      {comps.map(c => {
        const done = (todayRow.done || []).includes(c);
        const common = { key: c, T, ar, title: T.comp[c] || '', done, onDone: () => toggleDone(c), onReport: ref => signedIn ? setReport(ref) : nudge() };
        if (c === 'tadabbur') return <TadabburCard {...common} item={picks.tadabbur} rows={picks.tadabbur && verses[picks.tadabbur.id]} surahs={surahs} row={todayRow} saveText={saveText} />;
        if (c === 'tilawa') return <TilawaCard {...common} sb={sb} basmala={basmala} plan={effectivePlan} surahs={surahs} verses={verses} fetchPages={fetchPages}
          onRead={async () => { if (!signedIn) return nudge(); const n = Math.max(1, plan.recitation_pages || 1); let next = plan.next_page + n; if (next > 604) { next = 1; notify?.(T.restarted); } await savePlan({ ...plan, next_page: next }, true); if (!done) toggleDone('tilawa'); }}
          onStart={async p => { if (!signedIn) return nudge(); await savePlan({ ...plan, next_page: p }, true); }} />;
        if (c === 'sunnah' || c === 'dhikr') return <HadithItemCard {...common} item={picks[c]} />;
        if (c === 'dua') return <DuaCard {...common} item={picks.dua} rows={picks.dua && verses[picks.dua.id]} surahs={surahs} />;
        if (c === 'hadith') return <NawawiCard {...common} hadith={hadith} no={nawawiNo} signedIn={signedIn} onOpen={() => openPath(`P02-M02-L${String(nawawiNo).padStart(2, '0')}`)} />;
        if (c === 'lesson' || c === 'seerah' || c === 'names') return <LinkCard {...common} text={T[c + 'Text']} onOpen={() => openPath({ lesson: 'P02-M01', seerah: 'P02-M04', names: 'P02-M03' }[c])} />;
        if (c === 'muhasaba') return <MuhasabaCard {...common} row={todayRow} saveText={saveText} />;
        if (c === 'listen') return <ListenCard {...common} title={T.listenTitle} page={effectivePlan?.next_page || 1} />;
        if (c === 'fiqh') return <section key={c} className="panel cp-card cp-fiqh"><Badge kind="fiqh">{T.fiqhBadge}</Badge><p>{T.fiqhText}</p></section>;
        return null;
      })}
    </div>

    {reviewDue && <WeeklyReview T={T} plan={plan} days={days.filter(d => d.day >= ws || daysBetween(d.day, today) < 7)} ws={ws}
      onSkip={() => { writeJson(LS_REVIEW_SKIP, ws); setReviewSkipped(true); }}
      onSave={async (touched, sizeAfter) => {
        const { error } = await sb.from('companionship_weekly_reviews').upsert({ user_id: uid, week_start: ws, touched: touched || null, size_after: sizeAfter || plan.size }, { onConflict: 'user_id,week_start' });
        if (error) return notify?.(error.message);
        if (sizeAfter && sizeAfter !== plan.size) await savePlan({ ...plan, size: sizeAfter, components: Array.from(new Set([...(sizeAfter === 'minimal' ? [] : plan.components), ...SIZES[sizeAfter].components])), recitation_pages: SIZES[sizeAfter].pages || plan.recitation_pages }, true);
        setLastReview({ week_start: ws }); notify?.(T.reviewSaved);
      }} />}

    <p className="cp-footer">{T.footer}<br /><small>{T.reviewStatus}</small></p>

    {report && <ReportModal T={T} item={report} onClose={() => setReport(null)} onSend={async note => {
      const { error } = await sb.from('companionship_reports').insert({ user_id: uid, item_ref: report, note });
      if (error) return notify?.(error.message);
      setReport(null); notify?.(T.reportThanks);
    }} />}
  </div>;
}

function Head({ T, action }) {
  return <div className="page-head"><div><div className="section-kicker">{T.kicker}</div><h1>{T.title}</h1><p>{T.desc}</p></div>{action}</div>;
}

function IntentionEdit({ T, value, onSave, onCancel }) {
  const [v, setV] = useState(value);
  return <form className="cp-intention-edit" onSubmit={e => { e.preventDefault(); onSave(v); }}>
    <textarea value={v} maxLength={600} placeholder={T.intentionPh} onChange={e => setV(e.target.value)} autoFocus rows={2} />
    <div><button className="primary-btn">{T.save}</button><button type="button" className="ghost-btn" onClick={onCancel}>{T.cancel}</button></div>
  </form>;
}

function Setup({ T, ar, draft, setDraft, onSave, onCancel, signedIn }) {
  const set = patch => setDraft(d => ({ ...d, ...patch }));
  const toggle = c => set({ components: draft.components.includes(c) ? draft.components.filter(x => x !== c) : [...draft.components, c] });
  const toggleDay = d => set({ days: draft.days.includes(d) ? draft.days.filter(x => x !== d) : [...draft.days, d].sort() });
  return <section className="panel cp-setup">
    <h2>{T.setupTitle}</h2><p className="cp-muted">{T.setupDesc}</p>
    <h3>{T.q1}</h3>
    <div className="cp-sizes">{SIZE_ORDER.map(s => <button key={s} type="button" className={draft.size === s ? 'active' : ''} onClick={() => set({ size: s, components: SIZES[s].components, recitation_pages: SIZES[s].pages })}>
      <b>{T.size[s]}</b><small>{T.sizeTime[s]}</small></button>)}</div>
    <h3>{T.q2}</h3>
    <div className="cp-components">{COMPONENTS.map(c => <label key={c} className={draft.components.includes(c) ? 'on' : ''}>
      <input type="checkbox" checked={draft.components.includes(c)} onChange={() => toggle(c)} />
      <span><b>{T.comp[c]}</b><small>{T.compHint[c]}</small></span></label>)}</div>
    {draft.components.includes('tilawa') && <label className="cp-inline">{T.pages}
      <input type="number" min="1" max="40" value={draft.recitation_pages || 1} onChange={e => set({ recitation_pages: e.target.value })} /></label>}
    <h3>{T.q3}</h3>
    <div className="cp-days">{[6, 0, 1, 2, 3, 4, 5].map(d => <button key={d} type="button" className={draft.days.includes(d) ? 'active' : ''} onClick={() => toggleDay(d)}>{T.days[d]}</button>)}</div>
    <label className="cp-check"><input type="checkbox" checked={draft.reminder_enabled} onChange={e => set({ reminder_enabled: e.target.checked })} />{T.reminder}
      {draft.reminder_enabled && <span className="cp-inline">{T.reminderAt}<input type="time" value={draft.reminder_time || '20:00'} onChange={e => set({ reminder_time: e.target.value })} /></span>}</label>
    <label className="cp-block">{T.intention}<textarea rows={2} maxLength={600} placeholder={T.intentionPh} value={draft.intention || ''} onChange={e => set({ intention: e.target.value })} /></label>
    {!signedIn && <p className="cp-note">{T.signin}</p>}
    <div className="cp-setup-actions">
      <button className="primary-btn" disabled={draft.components.length === 0 || draft.days.length === 0} onClick={onSave}>{onCancel ? T.save : T.start}</button>
      {onCancel && <button className="ghost-btn" onClick={onCancel}>{T.cancel}</button>}
    </div>
  </section>;
}

function CardHead({ T, title, done, onDone, onReport, reportRef, extra }) {
  return <div className="cp-card-head">
    <h3>{title}</h3>
    <div className="cp-card-actions">{extra}
      {reportRef && <button className="cp-link" onClick={() => onReport(reportRef)} title={T.report}><Flag size={13} /><span>{T.report}</span></button>}
      <button className={'cp-done' + (done ? ' on' : '')} onClick={onDone} aria-pressed={done}><Check size={14} />{T.done}</button>
    </div>
  </div>;
}

function TadabburCard({ T, ar, title, done, onDone, onReport, item, rows, surahs, row, saveText }) {
  const [open, setOpen] = useState(false);
  if (!item) return null;
  return <section className={'panel cp-card' + (done ? ' is-done' : '')}>
    <CardHead T={T} title={title} done={done} onDone={onDone} onReport={onReport} reportRef={item.id} />
    <Badge kind="quran">{T.badgeQuran}</Badge> <span className="cp-ref">{refLabel(surahs, item.surah, item.ayah_from, item.ayah_to, T, ar)}</span>
    {rows ? <AyahText rows={rows} /> : <div className="loading">{T.loading}</div>}
    <button className="cp-toggle" onClick={() => setOpen(o => !o)}><ChevronDown size={14} className={open ? 'rot' : ''} />{open ? T.hideTafsir : T.showTafsir}</button>
    {open && rows && <div className="cp-tafsir"><Badge kind="tafsir">{T.badgeTafsir}</Badge> <small>{T.tafsirSrc}</small>
      {rows.map(r => <p key={r.ayah}><b>﴿{arNum(r.ayah)}﴾</b> {r.tafsir_muyassar}</p>)}<small className="cp-muted">{T.tafsirNote}</small></div>}
    {item.reflection?.ar && <div className="cp-prompt"><Badge kind="prompt">{T.badgePrompt}</Badge><p>{item.reflection.ar}</p>{item.scholar_review && <small className="cp-muted">{ar ? item.scholar_review : T.reviewedEn}</small>}</div>}
    <div className="cp-personal"><Badge kind="personal">{T.badgePersonal}</Badge>
      <textarea rows={2} maxLength={4000} placeholder={T.reflectPh} value={row.reflection || ''} onChange={e => saveText('reflection', e.target.value)} /></div>
    {item.action?.ar && <div className="cp-action"><Badge kind="action">{T.badgeAction}</Badge><p>{item.action.ar}</p>
      <input maxLength={1000} placeholder={T.actionPh} value={row.action_note || ''} onChange={e => saveText('action_note', e.target.value)} /></div>}
  </section>;
}

function TilawaCard({ T, ar, sb, basmala, title, done, onDone, onReport, plan, surahs, verses, fetchPages, onRead, onStart }) {
  const n = Math.max(1, plan?.recitation_pages || 1);
  const p1 = plan?.next_page || 1, p2 = Math.min(604, p1 + n - 1);
  const key = `p${p1}-${p2}`;
  const [show, setShow] = useState(false);
  const [openAyah, setOpenAyah] = useState(null);
  const [choosing, setChoosing] = useState(false);
  useEffect(() => { if (show) fetchPages(p1, p2); }, [show, p1, p2, fetchPages]);
  const rows = verses[key];
  const groups = useMemo(() => { const g = []; (rows || []).forEach(r => { if (!g.length || g[g.length - 1].surah !== r.surah) g.push({ surah: r.surah, rows: [] }); g[g.length - 1].rows.push(r); }); return g; }, [rows]);
  const first = rows?.[0];
  return <section className={'panel cp-card' + (done ? ' is-done' : '')}>
    <CardHead T={T} title={title} done={done} onDone={onDone} onReport={onReport} reportRef={`page:${p1}`} />
    <p className="cp-ref"><Badge kind="quran">{T.badgeQuran}</Badge> {T.pagesRange(p1, p2)}{first && surahs[first.surah] ? ` · ${T.surah} ${surahs[first.surah][ar ? 'name_ar' : 'name_en']}` : ''}</p>
    <div className="cp-row">
      <button className="secondary-btn" onClick={() => setShow(s => !s)}><BookOpen size={14} />{show ? T.hidePages : T.readHere}</button>
      <a className="secondary-btn" href={`https://quran.com/page/${p1}`} target="_blank" rel="noreferrer"><ExternalLink size={14} />{T.listen}</a>
      <button className="primary-btn" onClick={onRead}><Check size={14} />{T.readDone}</button>
    </div>
    {show && <>
      <small className="cp-muted">{T.tapAyah}</small>
      {!rows ? <div className="loading">{T.loading}</div> : groups.map(g => <div key={g.surah} className="cp-page-group">
        {g.rows[0].ayah === 1 && <div className="cp-surah-title">{T.surah} {surahs[g.surah]?.name_ar}</div>}
        {/* The basmala heads every surah except al-Fatiha (where it is ayah 1) and at-Tawbah; it is not an ayah there. */}
        {g.rows[0].ayah === 1 && g.surah !== 1 && g.surah !== 9 && basmala && <div className="cp-quran cp-basmala" lang="ar">{basmala}</div>}
        <AyahText rows={g.rows} onTap={r => setOpenAyah(openAyah === r.surah + ':' + r.ayah ? null : r.surah + ':' + r.ayah)} openKey={openAyah} />
        {g.rows.filter(r => openAyah === r.surah + ':' + r.ayah).map(r => <div className="cp-tafsir" key="t"><Badge kind="tafsir">{T.badgeTafsir}</Badge> <small>{T.tafsirSrc}</small><p><b>﴿{arNum(r.ayah)}﴾</b> {r.tafsir_muyassar}</p></div>)}
      </div>)}
    </>}
    <button className="cp-toggle" onClick={() => setChoosing(c => !c)}><ChevronDown size={14} className={choosing ? 'rot' : ''} />{T.changeStart}</button>
    {choosing && <StartPicker T={T} ar={ar} sb={sb} surahs={surahs} onPick={async s => { setChoosing(false); setShow(false); await onStart(s); }} />}
  </section>;
}

function StartPicker({ T, ar, sb, surahs, onPick }) {
  const [mode, setMode] = useState('surah');
  const [val, setVal] = useState('1');
  const [busy, setBusy] = useState(false);
  return <form className="cp-start" onSubmit={async e => {
    e.preventDefault(); setBusy(true);
    let page = Number(val);
    if (mode === 'surah') { const r = await sb.from('quran_ayahs').select('page').eq('surah', Number(val)).eq('ayah', 1).maybeSingle(); page = r.data?.page; }
    setBusy(false); if (page >= 1 && page <= 604) onPick(page);
  }}>
    <select value={mode} onChange={e => { setMode(e.target.value); setVal('1'); }}><option value="surah">{T.surah}</option><option value="page">{ar ? 'صفحة' : 'Page'}</option></select>
    {mode === 'surah' ? <select value={val} onChange={e => setVal(e.target.value)}>{Object.values(surahs).map(s => <option key={s.number} value={s.number}>{s.number}. {ar ? s.name_ar : s.name_en}</option>)}</select>
      : <input type="number" min="1" max="604" value={val} onChange={e => setVal(e.target.value)} />}
    <button className="primary-btn" disabled={busy}>{T.save}</button>
  </form>;
}

function HadithItemCard({ T, title, done, onDone, onReport, item }) {
  const [full, setFull] = useState(false);
  if (!item) return null;
  return <section className={'panel cp-card' + (done ? ' is-done' : '')}>
    <CardHead T={T} title={`${title}: ${item.title?.ar || ''}`} done={done} onDone={onDone} onReport={onReport} reportRef={item.id} />
    <Badge kind="hadith">{T.badgeHadith}</Badge>
    <blockquote className="cp-hadith" lang="ar" dir="rtl"><small>{T.fromHadith}:</small> «{item.hadith_excerpt}»</blockquote>
    <p className="cp-takhrij">{T.narrated} {item.hadith_collection} ({item.hadith_number}) · {T.grading}: {item.grading}
      {item.source_url && <> · <a href={item.source_url} target="_blank" rel="noreferrer">{T.source} <ExternalLink size={11} /></a></>}</p>
    {item.hadith_full && <button className="cp-toggle" onClick={() => setFull(f => !f)}><ChevronDown size={14} className={full ? 'rot' : ''} />{full ? T.hideFull : T.fullText}</button>}
    {full && item.hadith_full && <p className="cp-hadith-full" lang="ar" dir="rtl">{item.hadith_full}</p>}
    {item.action?.ar && <div className="cp-action"><Badge kind="action">{T.badgeAction}</Badge><p>{item.action.ar}</p></div>}
  </section>;
}

function DuaCard({ T, ar, title, done, onDone, onReport, item, rows, surahs }) {
  if (!item) return null;
  return <section className={'panel cp-card' + (done ? ' is-done' : '')}>
    <CardHead T={T} title={`${title}: ${item.title?.ar || ''}`} done={done} onDone={onDone} onReport={onReport} reportRef={item.id} />
    <Badge kind="quran">{T.badgeQuran}</Badge> <span className="cp-ref">{refLabel(surahs, item.surah, item.ayah_from, item.ayah_to, T, ar)}</span>
    {rows ? <AyahText rows={rows} /> : <div className="loading">{T.loading}</div>}
  </section>;
}

function NawawiCard({ T, title, done, onDone, onReport, hadith, no, signedIn, onOpen }) {
  const [full, setFull] = useState(false);
  return <section className={'panel cp-card' + (done ? ' is-done' : '')}>
    <CardHead T={T} title={`${title} · ${arNum(no)}`} done={done} onDone={onDone} onReport={onReport} reportRef={signedIn ? 'nawawi40:' + no : null} />
    {!signedIn ? <p className="cp-muted">{T.hadithSignin}</p> : !hadith ? <div className="loading">{T.loading}</div> : <>
      <Badge kind="hadith">{T.badgeHadith}</Badge>
      <p className={'cp-hadith-full' + (full ? '' : ' clamp')} lang="ar" dir="rtl">{hadith.text_ar}</p>
      <button className="cp-toggle" onClick={() => setFull(f => !f)}><ChevronDown size={14} className={full ? 'rot' : ''} />{full ? T.hideFull : T.fullText}</button>
      <p className="cp-takhrij">{T.grading}: {hadith.hadith_grading}</p>
      {hadith.scholarly_disagreement?.ar && <p className="cp-takhrij"><b>{T.disagreement}:</b> {hadith.scholarly_disagreement.ar}</p>}
    </>}
    <button className="secondary-btn cp-go" onClick={() => onOpen()}><BookOpen size={14} />{T.openLesson}</button>
  </section>;
}

function LinkCard({ T, title, done, onDone, text, onOpen }) {
  return <section className={'panel cp-card' + (done ? ' is-done' : '')}>
    <CardHead T={T} title={title} done={done} onDone={onDone} />
    <p className="cp-muted">{text}</p>
    <button className="secondary-btn cp-go" onClick={() => onOpen()}><BookOpen size={14} />{T.openLesson}</button>
  </section>;
}

function ListenCard({ T, title, done, onDone, page }) {
  return <section className={'panel cp-card' + (done ? ' is-done' : '')}>
    <CardHead T={T} title={title} done={done} onDone={onDone} />
    <p className="cp-muted">{T.listenText}</p>
    <a className="secondary-btn cp-go" href={`https://quran.com/page/${page}`} target="_blank" rel="noreferrer"><ExternalLink size={14} />{T.listen}</a>
  </section>;
}

function MuhasabaCard({ T, title, done, onDone, row, saveText }) {
  const text = `${row.helped || ''} ${row.to_fix || ''}`.toLowerCase();
  const distress = DISTRESS.some(w => text.includes(w.toLowerCase()));
  return <section className={'panel cp-card' + (done ? ' is-done' : '')}>
    <CardHead T={T} title={title} done={done} onDone={onDone} />
    <Badge kind="personal">{T.badgePersonal}</Badge>
    <label className="cp-block">{T.mq1}<textarea rows={2} maxLength={2000} value={row.helped || ''} onChange={e => saveText('helped', e.target.value)} /></label>
    <label className="cp-block">{T.mq2}<textarea rows={2} maxLength={2000} value={row.to_fix || ''} onChange={e => saveText('to_fix', e.target.value)} /></label>
    <small className="cp-muted">{T.muhasabaNote}</small>
    {distress && <div className="cp-distress" role="note">{T.distress}</div>}
  </section>;
}

function WeeklyReview({ T, plan, days, onSave, onSkip }) {
  const [touched, setTouched] = useState('');
  const [size, setSize] = useState(plan.size);
  const memories = days.filter(d => d.reflection || d.helped).slice(0, 7);
  return <section className="panel cp-review">
    <h2>{T.reviewTitle}</h2><p className="cp-muted">{T.reviewDesc}</p>
    <h3>{T.memories}</h3>
    {memories.length ? <ul className="cp-memories">{memories.map(d => <li key={d.day}><small>{d.day}</small>{d.reflection && <p>{d.reflection}</p>}{d.helped && <p>{d.helped}</p>}</li>)}</ul> : <p className="cp-muted">{T.noMemories}</p>}
    <label className="cp-block">{T.touched}<textarea rows={2} maxLength={4000} value={touched} onChange={e => setTouched(e.target.value)} /></label>
    <label className="cp-block">{T.changeSize}<select value={size} onChange={e => setSize(e.target.value)}>{SIZE_ORDER.map(s => <option key={s} value={s}>{s === plan.size ? `${T.size[s]} (${T.keep})` : T.size[s]}</option>)}</select></label>
    <div className="cp-setup-actions"><button className="primary-btn" onClick={() => onSave(touched, size)}>{T.save}</button><button className="ghost-btn" onClick={onSkip}>{T.later}</button></div>
  </section>;
}

function ReportModal({ T, item, onClose, onSend }) {
  const [note, setNote] = useState('');
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <section className="modal"><div className="modal-head"><h2>{T.reportTitle}</h2><button className="icon-btn" onClick={onClose}><X size={18} /></button></div>
      <form className="stack-form" onSubmit={e => { e.preventDefault(); if (note.trim()) onSend(note.trim()); }}>
        <small className="cp-muted">{item}</small>
        <textarea required rows={4} maxLength={2000} placeholder={T.reportPh} value={note} onChange={e => setNote(e.target.value)} />
        <div className="modal-actions equal-actions"><button type="button" className="secondary-btn" onClick={onClose}>{T.cancel}</button><button className="primary-btn">{T.send}</button></div>
      </form></section></div>;
}

// One gentle daily reminder, mounted once at app level. Reads only localStorage, so it works on
// every page. After more than 3 days without activity it reminds at most once, then stays silent
// until the user comes back (design: no repeated nudges, no guilt).
export function CompanionshipReminder({ lang }) {
  useEffect(() => {
    const tick = () => {
      const plan = readJson(LS_PLAN, null);
      if (!plan?.reminder_enabled || !plan.reminder_time || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      const now = new Date(), d = ymd(now);
      if (!plan.days?.includes(now.getDay())) return;
      const [h, m] = plan.reminder_time.split(':').map(Number);
      if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return;
      const last = readJson(LS_ACTIVE, null);
      if (last === d) return;
      const reminded = readJson(LS_REMINDED, { day: null, since: null });
      if (reminded.day === d) return;
      if (last && daysBetween(last, d) > 3 && reminded.since === last) return; // already sent the one reminder for this absence
      writeJson(LS_REMINDED, { day: d, since: last });
      try { new Notification(lang === 'en' ? 'Your wird is ready' : 'وردك اليوم جاهز', { body: lang === 'en' ? 'A little or a lot — take what fits your day.' : 'قليلًا كان أو كثيرًا، خذ ما يناسب يومك.', tag: 'adult-self-companionship' }); } catch { /* ignore */ }
    };
    tick();
    const id = setInterval(tick, 60000);
    return () => clearInterval(id);
  }, [lang]);
  return null;
}
