// ============================================================
// toast.js — تنبيهات منبثقة
// ============================================================
import { el } from '../lib/helpers.js';

function container() {
  let c = document.querySelector('.toast-container');
  if (!c) {
    c = el('div', { class: 'toast-container' });
    Object.assign(c.style, {
      position: 'fixed', top: '16px', left: '50%', transform: 'translateX(-50%)',
      zIndex: 'var(--z-toast)', display: 'flex', flexDirection: 'column',
      gap: '10px', alignItems: 'center', pointerEvents: 'none', width: 'min(420px, 92vw)',
    });
    document.body.appendChild(c);
  }
  return c;
}

const ICONS = { success: '✅', error: '⚠️', info: 'ℹ️', warn: '🔔' };

export function toast(message, type = 'info', ms = 3200) {
  const t = el('div', { class: `glass card toast toast-${type}` }, [
    el('span', {}, ICONS[type] || 'ℹ️'),
    el('span', { text: message }),
  ]);
  Object.assign(t.style, {
    display: 'flex', gap: '10px', alignItems: 'center', padding: '0.8em 1.1em',
    fontWeight: '700', pointerEvents: 'auto', animation: 'fadeInUp .3s var(--ease) both',
    color: 'var(--text-strong)',
  });
  container().appendChild(t);
  setTimeout(() => {
    t.style.animation = 'fadeIn .3s reverse both';
    setTimeout(() => t.remove(), 300);
  }, ms);
}

export const toastSuccess = (m) => toast(m, 'success');
export const toastError   = (m) => toast(m, 'error');
