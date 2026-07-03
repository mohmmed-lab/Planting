// ============================================================
// game-utils.js — ثوابت التلعيب على العميل (للعرض فقط)
// المنطق الفعلي للنقاط والرتب يُنفّذ في قاعدة البيانات (RPC).
// هنا فقط لعرض شريط التقدم واسم الرتبة التالية.
// ============================================================

// تُحمّل الرتب الفعلية من جدول ranks؛ هذه قيم احتياطية للعرض السريع.
export const FALLBACK_RANKS = [
  { name: 'مبتدئ',        min_points: 0,    color: '#7c8794' },
  { name: 'مجتهد',        min_points: 200,  color: '#2dd4bf' },
  { name: 'فارس',         min_points: 600,  color: '#38bdf8' },
  { name: 'فارس ذهبي',    min_points: 1200, color: '#f6c453' },
  { name: 'فخر الحلقة',   min_points: 2200, color: '#c084fc' },
  { name: 'أسطورة الحلقة',min_points: 3600, color: '#fb7185' },
];

// يحسب الرتبة الحالية والتالية ونسبة التقدم نحوها
export function rankProgress(points, ranks = FALLBACK_RANKS) {
  const sorted = [...ranks].sort((a, b) => a.min_points - b.min_points);
  let current = sorted[0];
  let next = null;
  for (let i = 0; i < sorted.length; i++) {
    if (points >= sorted[i].min_points) { current = sorted[i]; next = sorted[i + 1] || null; }
  }
  if (!next) return { current, next: null, percent: 100, remaining: 0 };
  const span = next.min_points - current.min_points;
  const done = points - current.min_points;
  const percent = Math.max(0, Math.min(100, Math.round((done / span) * 100)));
  return { current, next, percent, remaining: next.min_points - points };
}
