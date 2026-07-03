// ============================================================
// theme.js — التبديل بين الوضع الداكن والفاتح
// ============================================================
const KEY = 'tahfeez-theme';

export function initTheme() {
  const saved = localStorage.getItem(KEY) || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
  return saved;
}

export function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', cur);
  localStorage.setItem(KEY, cur);
  return cur;
}

// يربط زر التبديل تلقائياً إن وُجد بالمعرّف themeToggle
export function mountThemeToggle(sel = '#themeToggle') {
  const btn = document.querySelector(sel);
  if (!btn) return;
  const setIcon = () =>
    (btn.textContent = document.documentElement.getAttribute('data-theme') === 'light' ? '🌙' : '☀️');
  setIcon();
  btn.addEventListener('click', () => { toggleTheme(); setIcon(); });
}
