import { Coordinates, CalculationMethod, PrayerTimes, Madhab, HighLatitudeRule } from 'adhan';

export const PRAYERS = [
  { key: 'fajr', ar: 'الفجر', en: 'Fajr' },
  { key: 'dhuhr', ar: 'الظهر', en: 'Dhuhr' },
  { key: 'asr', ar: 'العصر', en: 'Asr' },
  { key: 'maghrib', ar: 'المغرب', en: 'Maghrib' },
  { key: 'isha', ar: 'العشاء', en: 'Isha' },
];

// Calculation methods supported by the adhan library (MIT, github.com/batoulapps/adhan-js).
export const METHODS = [
  { key: 'Egyptian', ar: 'الهيئة المصرية العامة للمساحة', en: 'Egyptian General Authority of Survey' },
  { key: 'UmmAlQura', ar: 'أم القرى (مكة المكرمة)', en: 'Umm al-Qura (Makkah)' },
  { key: 'MuslimWorldLeague', ar: 'رابطة العالم الإسلامي', en: 'Muslim World League' },
  { key: 'Dubai', ar: 'دبي', en: 'Dubai' },
  { key: 'Kuwait', ar: 'الكويت', en: 'Kuwait' },
  { key: 'Qatar', ar: 'قطر', en: 'Qatar' },
  { key: 'Karachi', ar: 'جامعة العلوم الإسلامية، كراتشي', en: 'University of Islamic Sciences, Karachi' },
  { key: 'Turkey', ar: 'رئاسة الشؤون الدينية التركية', en: 'Diyanet (Turkey)' },
  { key: 'Singapore', ar: 'سنغافورة / ماليزيا / إندونيسيا', en: 'Singapore / Malaysia / Indonesia' },
  { key: 'NorthAmerica', ar: 'الجمعية الإسلامية لأمريكا الشمالية (ISNA)', en: 'ISNA (North America)' },
  { key: 'MoonsightingCommittee', ar: 'لجنة رؤية الهلال', en: 'Moonsighting Committee' },
  { key: 'Tehran', ar: 'معهد الجيوفيزياء، طهران', en: 'Institute of Geophysics, Tehran' },
];

// Manual city list. Coordinates are city centres (rounded); timezone is the IANA zone.
// method = usual local authority; the user can always change it.
export const CITIES = [
  ['cairo', 'القاهرة', 'Cairo', 30.0444, 31.2357, 'Africa/Cairo', 'Egyptian'],
  ['giza', 'الجيزة', 'Giza', 30.0131, 31.2089, 'Africa/Cairo', 'Egyptian'],
  ['alexandria', 'الإسكندرية', 'Alexandria', 31.2001, 29.9187, 'Africa/Cairo', 'Egyptian'],
  ['mansoura', 'المنصورة', 'Mansoura', 31.0409, 31.3785, 'Africa/Cairo', 'Egyptian'],
  ['tanta', 'طنطا', 'Tanta', 30.7865, 31.0004, 'Africa/Cairo', 'Egyptian'],
  ['port_said', 'بورسعيد', 'Port Said', 31.2653, 32.3019, 'Africa/Cairo', 'Egyptian'],
  ['suez', 'السويس', 'Suez', 29.9668, 32.5498, 'Africa/Cairo', 'Egyptian'],
  ['asyut', 'أسيوط', 'Asyut', 27.1809, 31.1837, 'Africa/Cairo', 'Egyptian'],
  ['luxor', 'الأقصر', 'Luxor', 25.6872, 32.6396, 'Africa/Cairo', 'Egyptian'],
  ['aswan', 'أسوان', 'Aswan', 24.0889, 32.8998, 'Africa/Cairo', 'Egyptian'],
  ['makkah', 'مكة المكرمة', 'Makkah', 21.3891, 39.8579, 'Asia/Riyadh', 'UmmAlQura'],
  ['madinah', 'المدينة المنورة', 'Madinah', 24.5247, 39.5692, 'Asia/Riyadh', 'UmmAlQura'],
  ['riyadh', 'الرياض', 'Riyadh', 24.7136, 46.6753, 'Asia/Riyadh', 'UmmAlQura'],
  ['jeddah', 'جدة', 'Jeddah', 21.4858, 39.1925, 'Asia/Riyadh', 'UmmAlQura'],
  ['dubai', 'دبي', 'Dubai', 25.2048, 55.2708, 'Asia/Dubai', 'Dubai'],
  ['abu_dhabi', 'أبوظبي', 'Abu Dhabi', 24.4539, 54.3773, 'Asia/Dubai', 'Dubai'],
  ['doha', 'الدوحة', 'Doha', 25.2854, 51.531, 'Asia/Qatar', 'Qatar'],
  ['kuwait', 'الكويت', 'Kuwait City', 29.3759, 47.9774, 'Asia/Kuwait', 'Kuwait'],
  ['manama', 'المنامة', 'Manama', 26.2285, 50.586, 'Asia/Bahrain', 'UmmAlQura'],
  ['muscat', 'مسقط', 'Muscat', 23.588, 58.3829, 'Asia/Muscat', 'MuslimWorldLeague'],
  ['amman', 'عمّان', 'Amman', 31.9454, 35.9284, 'Asia/Amman', 'MuslimWorldLeague'],
  ['jerusalem', 'القدس', 'Jerusalem', 31.7683, 35.2137, 'Asia/Jerusalem', 'MuslimWorldLeague'],
  ['gaza', 'غزة', 'Gaza', 31.5017, 34.4668, 'Asia/Gaza', 'MuslimWorldLeague'],
  ['beirut', 'بيروت', 'Beirut', 33.8938, 35.5018, 'Asia/Beirut', 'MuslimWorldLeague'],
  ['damascus', 'دمشق', 'Damascus', 33.5138, 36.2765, 'Asia/Damascus', 'MuslimWorldLeague'],
  ['baghdad', 'بغداد', 'Baghdad', 33.3152, 44.3661, 'Asia/Baghdad', 'MuslimWorldLeague'],
  ['khartoum', 'الخرطوم', 'Khartoum', 15.5007, 32.5599, 'Africa/Khartoum', 'Egyptian'],
  ['tripoli', 'طرابلس', 'Tripoli', 32.8872, 13.1913, 'Africa/Tripoli', 'MuslimWorldLeague'],
  ['tunis', 'تونس', 'Tunis', 36.8065, 10.1815, 'Africa/Tunis', 'MuslimWorldLeague'],
  ['algiers', 'الجزائر', 'Algiers', 36.7538, 3.0588, 'Africa/Algiers', 'MuslimWorldLeague'],
  ['casablanca', 'الدار البيضاء', 'Casablanca', 33.5731, -7.5898, 'Africa/Casablanca', 'MuslimWorldLeague'],
  ['istanbul', 'إسطنبول', 'Istanbul', 41.0082, 28.9784, 'Europe/Istanbul', 'Turkey'],
  ['karachi', 'كراتشي', 'Karachi', 24.8607, 67.0011, 'Asia/Karachi', 'Karachi'],
  ['kuala_lumpur', 'كوالالمبور', 'Kuala Lumpur', 3.139, 101.6869, 'Asia/Kuala_Lumpur', 'Singapore'],
  ['jakarta', 'جاكرتا', 'Jakarta', -6.2088, 106.8456, 'Asia/Jakarta', 'Singapore'],
  ['london', 'لندن', 'London', 51.5074, -0.1278, 'Europe/London', 'MoonsightingCommittee'],
  ['paris', 'باريس', 'Paris', 48.8566, 2.3522, 'Europe/Paris', 'MuslimWorldLeague'],
  ['berlin', 'برلين', 'Berlin', 52.52, 13.405, 'Europe/Berlin', 'MuslimWorldLeague'],
  ['new_york', 'نيويورك', 'New York', 40.7128, -74.006, 'America/New_York', 'NorthAmerica'],
  ['toronto', 'تورونتو', 'Toronto', 43.6532, -79.3832, 'America/Toronto', 'NorthAmerica'],
].map(([key, ar, en, lat, lng, tz, method]) => ({ key, ar, en, lat, lng, tz, method }));

export const browserTz = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo'; } catch { return 'Africa/Cairo'; }
};

export const DEFAULT_SETTINGS = {
  location: { mode: 'city', city: 'cairo', lat: 30.0444, lng: 31.2357, tz: 'Africa/Cairo', label: null },
  method: 'Egyptian',
  madhab: 'shafi',
  showPoints: true,
  reminders: {
    enabled: false,
    prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
    minutesBefore: 0,
    adhkarMorning: true,
    adhkarMorningTime: '07:00',
    adhkarEvening: true,
    adhkarEveningTime: '17:30',
  },
};

export function mergeSettings(s) {
  const base = DEFAULT_SETTINGS;
  s = s && typeof s === 'object' ? s : {};
  return {
    ...base, ...s,
    location: { ...base.location, ...(s.location || {}) },
    reminders: { ...base.reminders, ...(s.reminders || {}), prayers: { ...base.reminders.prayers, ...((s.reminders || {}).prayers || {}) } },
  };
}

// Y-M-D of "now" in a given IANA timezone.
export function ymdInTz(tz, date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const get = t => parts.find(p => p.type === t)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

// Offset (ms) of tz relative to UTC at a given instant.
function tzOffsetMs(tz, date) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(date);
  const g = t => +p.find(x => x.type === t).value;
  return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second')) - Math.floor(date.getTime() / 1000) * 1000;
}

// Instant for wall-clock HH:MM on a Y-M-D in tz.
export function instantInTz(ymd, hhmm, tz) {
  const [y, m, d] = ymd.split('-').map(Number);
  const [hh, mm] = (hhmm || '00:00').split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = guess - tzOffsetMs(tz, new Date(guess));
  return new Date(guess - tzOffsetMs(tz, new Date(first)));
}

export function addDays(ymd, n) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

// Prayer times for a calendar day (Y-M-D) at the chosen location. Returns Date instants.
export function computePrayerTimes(settings, ymd) {
  const { lat, lng } = settings.location;
  const coords = new Coordinates(+lat, +lng);
  const params = (CalculationMethod[settings.method] || CalculationMethod.MuslimWorldLeague)();
  params.madhab = settings.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  try { params.highLatitudeRule = HighLatitudeRule.recommended(coords); } catch { /* older adhan */ }
  const [y, m, d] = ymd.split('-').map(Number);
  // adhan reads the calendar day from the Date's local Y/M/D fields.
  const pt = new PrayerTimes(coords, new Date(y, m - 1, d), params);
  return { fajr: pt.fajr, sunrise: pt.sunrise, dhuhr: pt.dhuhr, asr: pt.asr, maghrib: pt.maghrib, isha: pt.isha };
}

export function formatTime(date, tz, lang) {
  if (!date || isNaN(date)) return '—';
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(date);
}

// Which prayer window are we in, and which one is next.
export function currentAndNext(times, now = new Date()) {
  let current = null, next = null;
  for (const p of PRAYERS) {
    if (times[p.key] <= now) current = p.key;
    else if (!next) next = p.key;
  }
  return { current, next };
}
