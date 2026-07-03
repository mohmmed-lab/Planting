// ============================================================
// date-header.js — ترويسة التاريخ الهجري/الميلادي والساعة
// ============================================================
import { el } from '../lib/helpers.js';
import { hijriString, gregorianString, weekdayName } from '../lib/hijri.js';

export function mountDateHeader(target) {
  const node = typeof target === 'string' ? document.querySelector(target) : target;
  if (!node) return;
  const render = () => {
    const now = new Date();
    node.innerHTML = '';
    node.append(
      el('div', { class: 'pill' }, `${weekdayName(now)} • ${hijriString(now)}`),
      el('div', { class: 'pill text-muted' }, gregorianString(now)),
    );
  };
  render();
  setInterval(render, 60 * 1000);
}
