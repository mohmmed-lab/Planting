// ============================================================
// teacher.js — منطق لوحة المعلم: التقييم اليومي بنقرة واحدة
// ============================================================
import { requireRole } from '../guard.js';
import { signOut } from '../auth.js';
import { initTheme, mountThemeToggle } from '../ui/theme.js';
import { mountDateHeader } from '../ui/date-header.js';
import { toast, toastError, toastSuccess } from '../ui/toast.js';
import { confirmModal, openModal } from '../ui/modal.js';
import { $, $$, el, fmtNum, initials, today, renderError, renderEmpty, whatsappLink } from '../lib/helpers.js';
import { circlesForTeacher } from '../db/circles.js';
import { listStudents } from '../db/students.js';
import { coreTasks, extraTasks } from '../db/tasks.js';
import { submitGrading, logsForDate } from '../db/grading.js';
import { generateBarcode } from '../db/barcodes.js';
import { buildBarcodeCard, printCards } from '../ui/barcode-card.js';

initTheme();

let me = null;
let circles = [];
let activeCircle = null;
let students = [];
let core = [];
let extras = [];
// grid[studentId][taskId] = 'completed' | 'skipped'
const grid = {};
const awards = {}; // studentId -> {title, points}

window.addEventListener('DOMContentLoaded', async () => {
  mountThemeToggle();
  mountDateHeader('#dateHeader');
  me = await requireRole(['teacher', 'admin']);
  $('#teacherName').textContent = me.name;
  $('#logoutBtn').addEventListener('click', async () => { await signOut(); location.replace('index.html'); });
  $('#gradeDate').value = today();
  $('#gradeDate').addEventListener('change', loadGrid);
  $('#submitBtn').addEventListener('click', onSubmit);

  try {
    core = await coreTasks();
    extras = await extraTasks();
    circles = me.role === 'admin' ? await (await import('../db/circles.js')).listCircles()
                                  : await circlesForTeacher(me.id);
    renderCirclePicker();
    if (circles.length) selectCircle(circles[0].id);
    else renderEmpty($('#gradeRoot'), 'لا توجد حلقات مسندة إليك بعد. راجع المشرف.');
  } catch (e) {
    console.error(e);
    renderError($('#gradeRoot'), 'تعذّر تحميل الحلقات.');
  }
});

function renderCirclePicker() {
  const root = $('#circlePicker');
  root.innerHTML = '';
  circles.forEach((c) => {
    const b = el('button', { class: `tab ${c.id === activeCircle ? 'active' : ''}`, text: c.name });
    b.addEventListener('click', () => selectCircle(c.id));
    root.append(b);
  });
}

async function selectCircle(id) {
  activeCircle = id;
  renderCirclePicker();
  await loadGrid();
}

async function loadGrid() {
  const root = $('#gradeRoot');
  root.innerHTML = '<div class="center" style="padding:40px"><div class="spinner"></div></div>';
  try {
    students = await listStudents({ circleId: activeCircle, activeOnly: true });
    if (!students.length) return renderEmpty(root, 'لا يوجد طلاب في هذه الحلقة.');

    // القيمة الافتراضية: كل المهام الأساسية مكتملة
    const ids = students.map((s) => s.id);
    const logs = await logsForDate($('#gradeDate').value, ids);
    const existing = {};
    for (const l of logs) { (existing[l.student_id] ||= {})[l.task_id] = l.status; }

    students.forEach((s) => {
      grid[s.id] = {};
      core.forEach((t) => {
        grid[s.id][t.id] = existing[s.id]?.[t.id] || 'completed'; // افتراضي: مكتملة
      });
    });
    renderGrid();
  } catch (e) {
    console.error(e);
    renderError(root, 'تعذّر تحميل شبكة التقييم.');
  }
}

function renderGrid() {
  const root = $('#gradeRoot');
  root.innerHTML = '';

  const head = el('div', { class: 'grade-row grade-head' }, [
    el('div', {}, 'الطالب'),
    ...core.map((t) => el('div', { class: 'text-center', text: t.title.split(' ')[0] })),
    el('div', { class: 'text-center' }, 'إضافي/جائزة'),
  ]);
  const wrap = el('div', { class: 'glass card', style: 'padding:0;overflow:hidden' }, [head]);

  students.forEach((s) => {
    const row = el('div', { class: 'grade-row' });
    row.append(el('div', { class: 'grade-student' }, [
      el('div', { class: 'avatar', style: 'width:34px;height:34px;font-size:.8rem' }, initials(s.name)),
      el('span', { text: s.name }),
    ]));
    core.forEach((t) => {
      const cell = el('button', { class: `toggle-mark on`, title: t.title }, '✓');
      cell.addEventListener('click', () => {
        const cur = grid[s.id][t.id];
        const next = cur === 'completed' ? 'skipped' : 'completed';
        grid[s.id][t.id] = next;
        cell.className = `toggle-mark ${next === 'completed' ? 'on' : 'off'}`;
        cell.textContent = next === 'completed' ? '✓' : '✕';
      });
      row.append(cell);
    });
    // زر الإضافي/الجائزة
    const extraBtn = el('button', { class: 'btn btn-ghost btn-sm grade-extra' }, '＋');
    extraBtn.addEventListener('click', () => openAwardModal(s));
    row.append(el('div', { class: 'text-center' }, extraBtn));
    wrap.append(row);
  });

  root.append(wrap);
}

function openAwardModal(s) {
  const content = el('div', {}, [
    el('div', { class: 'field' }, [
      el('label', { class: 'label', text: 'مهمة إضافية / جائزة' }),
      el('select', { class: 'select', id: 'awardSelect' }, [
        el('option', { value: '' }, 'بدون'),
        ...extras.map((t) => el('option', { value: `${t.title}|${t.points_value}` }, `${t.title} (+${t.points_value})`)),
        el('option', { value: 'custom' }, 'جائزة مخصصة…'),
      ]),
    ]),
    el('div', { class: 'field hidden', id: 'customWrap' }, [
      el('label', { class: 'label', text: 'وصف الجائزة والنقاط' }),
      el('div', { class: 'row', style: 'gap:8px' }, [
        el('input', { class: 'input', id: 'customTitle', placeholder: 'وصف الجائزة', style: 'flex:2' }),
        el('input', { class: 'input mono', id: 'customPoints', type: 'number', value: '10', style: 'flex:1' }),
      ]),
    ]),
  ]);
  const { close, root } = openModal({
    title: `جائزة لـ ${s.name}`,
    content,
    actions: [
      { label: 'إلغاء', class: 'btn-ghost', onClick: ({ close }) => close() },
      { label: 'حفظ', class: 'btn-gold', onClick: ({ close }) => {
        const val = root.querySelector('#awardSelect').value;
        if (!val) { delete awards[s.id]; toast('أُزيلت الجائزة.'); return close(); }
        if (val === 'custom') {
          const title = root.querySelector('#customTitle').value.trim() || 'جائزة';
          const points = parseInt(root.querySelector('#customPoints').value, 10) || 0;
          awards[s.id] = { title, points };
        } else {
          const [title, points] = val.split('|');
          awards[s.id] = { title, points: parseInt(points, 10) || 0 };
        }
        toastSuccess(`أُضيفت جائزة «${awards[s.id].title}».`);
        close();
      } },
    ],
  });
  root.querySelector('#awardSelect').addEventListener('change', (e) => {
    root.querySelector('#customWrap').classList.toggle('hidden', e.target.value !== 'custom');
  });
}

async function onSubmit() {
  if (!students.length) return;
  const ok = await confirmModal('سيتم اعتماد تقييم اليوم لكل طلاب الحلقة وتحديث نقاطهم ورتبهم. متابعة؟', { confirmLabel: 'اعتماد' });
  if (!ok) return;

  const date = $('#gradeDate').value;
  const gradings = students.map((s) => ({
    student_id: s.id,
    tasks: grid[s.id],
    award: awards[s.id] || null,
  }));

  const btn = $('#submitBtn');
  btn.disabled = true;
  try {
    const res = await submitGrading(date, gradings);
    toastSuccess(`تم اعتماد التقييم لـ ${fmtNum(res.graded)} طالباً.`);
    Object.keys(awards).forEach((k) => delete awards[k]);
    await loadGrid();
  } catch (e) {
    console.error(e);
    toastError(e.message || 'تعذّر اعتماد التقييم.');
  } finally {
    btn.disabled = false;
  }
}
