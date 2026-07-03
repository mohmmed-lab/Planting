// ============================================================
// glass-card.js — مولّد بطاقات زجاجية قابلة لإعادة الاستخدام
// ============================================================
import { el } from '../lib/helpers.js';

// بطاقة إحصائية
export function statCard({ num, label, icon = '', gold = false }) {
  return el('div', { class: `glass card kpi glass-hover` }, [
    icon ? el('div', { class: 'icon' }, icon) : null,
    el('div', { class: `stat ${gold ? 'gold' : ''}` }, [
      el('div', { class: 'num mono', text: num }),
      el('div', { class: 'cap', text: label }),
    ]),
  ]);
}

// بطاقة عامة بعنوان ومحتوى
export function panel(title, contentNode, extraClass = '') {
  const head = title
    ? el('div', { class: 'spread', style: 'margin-bottom:var(--space-4)' }, [el('h3', { text: title })])
    : null;
  return el('section', { class: `glass card ${extraClass}` }, [head, contentNode]);
}
