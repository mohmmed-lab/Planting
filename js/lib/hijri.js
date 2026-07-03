// ============================================================
// hijri.js — تحويل التاريخ الميلادي إلى هجري
// يعتمد على Intl.DateTimeFormat بتقويم أم القرى (islamic-umalqura)
// المدعوم في المتصفحات الحديثة، دون اتصال خارجي.
// ============================================================

const AR_MONTHS = [
  'محرم','صفر','ربيع الأول','ربيع الآخر','جمادى الأولى','جمادى الآخرة',
  'رجب','شعبان','رمضان','شوال','ذو القعدة','ذو الحجة',
];

const AR_WEEKDAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];

// يُرجع كائناً بمكونات التاريخ الهجري
export function toHijri(date = new Date()) {
  try {
    const fmt = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      day: 'numeric', month: 'numeric', year: 'numeric',
    });
    const parts = fmt.formatToParts(date);
    const get = (t) => parts.find((p) => p.type === t)?.value;
    // بعض المتصفحات تُرجع أرقاماً عربية-هندية؛ نطبّعها
    const toEn = (s) => (s || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    const day = parseInt(toEn(get('day')), 10);
    const month = parseInt(toEn(get('month')), 10);
    const year = parseInt(toEn(get('year')), 10);
    return { day, month, year, monthName: AR_MONTHS[month - 1] || '' };
  } catch (e) {
    return { day: 0, month: 0, year: 0, monthName: '' };
  }
}

// نص هجري كامل: "١٥ رمضان ١٤٤٧هـ"
export function hijriString(date = new Date()) {
  const h = toHijri(date);
  if (!h.day) return '';
  return `${h.day} ${h.monthName} ${h.year}هـ`;
}

// نص ميلادي عربي كامل
export function gregorianString(date = new Date()) {
  return new Intl.DateTimeFormat('ar-EG', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(date);
}

export function weekdayName(date = new Date()) {
  return AR_WEEKDAYS[date.getDay()];
}
