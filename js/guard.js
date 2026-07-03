// ============================================================
// guard.js — حارس الصفحات المحمية
// يُستدعى في أعلى منطق كل صفحة تتطلب دوراً معيّناً.
// ============================================================

import { getSession, getProfile } from './auth.js';

// يعرض شاشة تحميل بسيطة أثناء التحقق
function showLoader() {
  if (document.querySelector('.page-loader')) return;
  const el = document.createElement('div');
  el.className = 'page-loader';
  el.innerHTML = '<div class="spinner" aria-label="جارٍ التحقق"></div>';
  document.body.appendChild(el);
}
function hideLoader() {
  document.querySelector('.page-loader')?.remove();
}

/**
 * يتحقق من وجود جلسة ودور مسموح. عند الفشل يعيد التوجيه.
 * @param {string[]} roles الأدوار المسموحة (مثال ['admin'])
 * @returns {Promise<object>} الملف الشخصي
 */
export async function requireRole(roles) {
  showLoader();
  const session = await getSession();
  if (!session) {
    location.replace('index.html');
    return new Promise(() => {}); // إيقاف بقية المنطق
  }
  const profile = await getProfile();
  if (!profile || !roles.includes(profile.role)) {
    location.replace('index.html');
    return new Promise(() => {});
  }
  hideLoader();
  return profile;
}
