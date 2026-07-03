// ============================================================
// student-select.js — اختيار الطالب لعرض لوحته
// ============================================================
import { requireRole } from '../guard.js';
import { initTheme, mountThemeToggle } from '../ui/theme.js';
import { mountDateHeader } from '../ui/date-header.js';
import { $, el, fmtNum, initials, renderError, renderEmpty } from '../lib/helpers.js';
import { listStudents } from '../db/students.js';
import { listCircles } from '../db/circles.js';

initTheme();

let all = [];

window.addEventListener('DOMContentLoaded', async () => {
  mountThemeToggle();
  mountDateHeader('#dateHeader');
  const me = await requireRole(['student', 'teacher', 'admin']);

  try {
    const circles = await listCircles();
    const circleName = new Map(circles.map((c) => [c.id, c.name]));
    // الطالب يرى نفسه فقط (تفرض RLS ذلك)، المعلم/المشرف يرى الأكثر
    all = await listStudents({ activeOnly: true });
    all = all.map((s) => ({ ...s, circle_name: circleName.get(s.circle_id) || 'بدون حلقة' }));
    render(all);

    $('#searchInput').addEventListener('input', (e) => {
      const q = e.target.value.trim();
      render(all.filter((s) => s.name.includes(q) || (s.circle_name || '').includes(q)));
    });
  } catch (e) {
    console.error(e);
    renderError($('#selectGrid'), 'تعذّر تحميل قائمة الطلاب.');
  }
});

function render(list) {
  const root = $('#selectGrid');
  root.innerHTML = '';
  if (!list.length) return renderEmpty(root, 'لا يوجد طلاب مطابقون.');
  list.forEach((s) => {
    const card = el('a', { class: 'glass card glass-hover', href: `student.html?id=${s.id}`,
      style: 'display:flex;align-items:center;gap:14px;text-decoration:none;color:inherit' }, [
      el('div', { class: 'avatar lg' }, initials(s.name)),
      el('div', { style: 'flex:1' }, [
        el('div', { style: 'font-weight:800;color:var(--text-strong)', text: s.name }),
        el('div', { class: 'text-muted', style: 'font-size:.8rem', text: s.circle_name }),
        el('div', { class: 'row', style: 'gap:8px;margin-top:6px' }, [
          el('span', { class: 'badge badge-gold', text: `${fmtNum(s.total_points)} نقطة` }),
          el('span', { class: 'badge', text: s.current_rank_name }),
        ]),
      ]),
      el('div', { style: 'font-size:1.4rem' }, '←'),
    ]);
    root.append(card);
  });
}
