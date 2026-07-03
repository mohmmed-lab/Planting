// ============================================================
// helpers.js — دوال مساعدة عامة (تنسيق، تحقق، DOM)
// ============================================================

// اختيار عنصر / عناصر
export const $  = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// إنشاء عنصر DOM سريع
export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== null && v !== undefined) node.setAttribute(k, v);
  }
  (Array.isArray(children) ? children : [children]).forEach((c) => {
    if (c == null) return;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  });
  return node;
}

// تنسيق الأرقام بالفواصل العربية
export const fmtNum = (n) => new Intl.NumberFormat('ar-EG').format(Number(n) || 0);

// معرّف الرابط (?id=)
export const getParam = (key) => new URLSearchParams(location.search).get(key);

// تحقق من البريد
export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s || '');

// أحرف أولى للصورة الرمزية
export const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('');

// تاريخ اليوم بصيغة YYYY-MM-DD (توقيت محلي)
export function today() {
  const d = new Date();
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// تأخير بسيط
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// رابط واتساب مع نص مُرمّز
export function whatsappLink(phone, text) {
  const clean = String(phone || '').replace(/[^\d]/g, '');
  return `https://wa.me/${clean}?text=${encodeURIComponent(text || '')}`;
}

// توكين عشوائي للباركود
export function randomToken(len = 12) {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = '';
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  for (let i = 0; i < len; i++) out += chars[arr[i] % chars.length];
  return out;
}

// عرض رسالة خطأ داخل حاوية بدل بيانات وهمية
export function renderError(container, message) {
  container.innerHTML = '';
  container.append(el('div', { class: 'error-box' }, [
    el('div', { class: 'icon' }, '⚠️'),
    el('p', { text: message || 'تعذّر تحميل البيانات. تحقّق من الاتصال بقاعدة البيانات.' }),
  ]));
}

// عرض حالة فارغة
export function renderEmpty(container, message, icon = '📭') {
  container.innerHTML = '';
  container.append(el('div', { class: 'empty' }, [
    el('div', { class: 'icon' }, icon),
    el('p', { text: message || 'لا توجد بيانات بعد.' }),
  ]));
}
