// ============================================================
// prayer-times.js — حساب مواقيت الصلاة فلكياً على العميل
// خوارزمية مبسّطة تعتمد معادلات الموقع الشمسي (بدون اتصال خارجي).
// المعاملات الافتراضية لمكة المكرمة (أم القرى).
// ============================================================

const DEG = Math.PI / 180;
const sin = (d) => Math.sin(d * DEG);
const cos = (d) => Math.cos(d * DEG);
const tan = (d) => Math.tan(d * DEG);
const asin = (x) => Math.asin(x) / DEG;
const acos = (x) => Math.acos(x) / DEG;
const atan2 = (y, x) => Math.atan2(y, x) / DEG;
const fixHour = (h) => ((h % 24) + 24) % 24;

// اليوم اليولياني
function julian(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}

// موضع الشمس: الميل (declination) ومعادلة الزمن
function sunPosition(jd) {
  const D = jd - 2451545.0;
  const g = fixHour360(357.529 + 0.98560028 * D);
  const q = fixHour360(280.459 + 0.98564736 * D);
  const L = fixHour360(q + 1.915 * sin(g) + 0.020 * sin(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const decl = asin(sin(e) * sin(L));
  const RA = atan2(cos(e) * sin(L), cos(L)) / 15;
  const eqt = q / 15 - fixHour(RA);
  return { decl, eqt };
}
function fixHour360(a) { return ((a % 360) + 360) % 360; }

// زاوية الساعة لارتفاع شمسي معيّن
function hourAngle(lat, decl, angle) {
  const c = (-sin(angle) - sin(lat) * sin(decl)) / (cos(lat) * cos(decl));
  if (c > 1 || c < -1) return null; // لا شروق/غروب (مناطق قطبية)
  return acos(c) / 15;
}

/**
 * يحسب المواقيت الخمس (بالإضافة للشروق) لموقع وتاريخ.
 * @returns {Object} أسماء الصلوات وقيمها بصيغة "HH:MM"
 */
export function prayerTimes(opts = {}) {
  const lat = opts.latitude ?? 21.3891;
  const lng = opts.longitude ?? 39.8579;
  const tz  = opts.timezone ?? 3;
  const date = opts.date || new Date();
  // زوايا الحساب (أم القرى: الفجر 18.5°، العشاء 90 دقيقة بعد المغرب)
  const fajrAngle = opts.fajrAngle ?? 18.5;
  const ishaMinutes = 90;

  const jd = julian(date.getFullYear(), date.getMonth() + 1, date.getDate());
  const { decl, eqt } = sunPosition(jd);

  const dhuhr = fixHour(12 + tz - lng / 15 - eqt);
  const mkTime = (angle, dir) => {
    const ha = hourAngle(lat, decl, angle);
    if (ha == null) return null;
    return dir === 'ccw' ? dhuhr - ha : dhuhr + ha;
  };

  const fajr    = mkTime(fajrAngle, 'ccw');
  const sunrise = mkTime(0.833, 'ccw');
  const sunset  = mkTime(0.833, 'cw');
  const maghrib = sunset;
  // العصر: مذهب الجمهور (الظل = طول الجسم)
  const asrAngle = -atan2(1, 1 + tan(Math.abs(lat - decl)));
  const asr = dhuhr + hourAngle(lat, decl, asrAngle) ;
  const isha = maghrib != null ? maghrib + ishaMinutes / 60 : null;

  const toHM = (h) => {
    if (h == null) return '--:--';
    h = fixHour(h + 0.5 / 60); // تقريب للدقيقة
    const hh = Math.floor(h);
    const mm = Math.floor((h - hh) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  };

  return {
    الفجر:    toHM(fajr),
    الشروق:   toHM(sunrise),
    الظهر:    toHM(dhuhr),
    العصر:    toHM(asr),
    المغرب:   toHM(maghrib),
    العشاء:   toHM(isha),
  };
}

// يحدد الصلاة القادمة بناءً على الوقت الحالي
export function nextPrayer(times) {
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  const order = ['الفجر','الشروق','الظهر','العصر','المغرب','العشاء'];
  for (const name of order) {
    const [h, m] = (times[name] || '00:00').split(':').map(Number);
    if (h * 60 + m > cur) return name;
  }
  return 'الفجر'; // الغد
}
