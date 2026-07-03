// ============================================================
// admin.js — منطق لوحة المشرف: التبويبات، CRUD، الاستيراد، الباركود، التقارير، الإعدادات
// إنشاء المستخدمين يتم عبر واجهة المشرف (signUp + create_profile_row RPC).
// ============================================================
import { requireRole } from '../guard.js';
import { signOut } from '../auth.js';
import { sb } from '../supabase-client.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';
import { initTheme, mountThemeToggle } from '../ui/theme.js';
import { mountDateHeader } from '../ui/date-header.js';
import { toast, toastError, toastSuccess } from '../ui/toast.js';
import { openModal, confirmModal } from '../ui/modal.js';
import { statCard } from '../ui/glass-card.js';
import { buildBarcodeCard, printCards } from '../ui/barcode-card.js';
import { importExcel, exportExcel } from '../ui/excel.js';
import { $, $$, el, fmtNum, initials, isEmail, renderError, renderEmpty } from '../lib/helpers.js';
import { listStudents, updateStudent, deleteStudent, setStudentActive, transferStudents } from '../db/students.js';
import { listCircles, createCircle, updateCircle, deleteCircle, listTeachers } from '../db/circles.js';
import { listTasks, createTask, updateTask, deleteTask } from '../db/tasks.js';
import { generateBarcode } from '../db/barcodes.js';
import { overviewCounts, circleStats, rankDistribution, leaderboard } from '../db/reports.js';
import { listItems, createItem, updateItem, deleteItem } from '../db/store.js';

initTheme();

let me = null;
let cacheCircles = [];
let cacheTeachers = [];

window.addEventListener('DOMContentLoaded', async () => {
  mountThemeToggle();
  mountDateHeader('#dateHeader');
  me = await requireRole(['admin']);
  $('#adminName').textContent = me.name;
  $('#logoutBtn').addEventListener('click', async () => { await signOut(); location.replace('index.html'); });

  // ربط التبويبات
  $$('.tab[data-tab]').forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));

  try {
    [cacheCircles, cacheTeachers] = await Promise.all([listCircles(), listTeachers()]);
  } catch (e) { console.error(e); }

  switchTab('overview');
});

function switchTab(name) {
  $$('.tab[data-tab]').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
  $$('.tab-panel').forEach((p) => (p.hidden = p.dataset.panel !== name));
  const loaders = {
    overview: loadOverview, students: loadStudents, circles: loadCircles,
    tasks: loadTasks, store: loadStore, barcodes: loadBarcodes,
    reports: loadReports, settings: loadSettings,
  };
  loaders[name]?.();
}

// ============================================================
// 1) نظرة عامة
// ============================================================
async function loadOverview() {
  const root = $('#panel-overview');
  root.innerHTML = '<div class="center" style="padding:40px"><div class="spinner"></div></div>';
  try {
    const [counts, dist, top] = await Promise.all([overviewCounts(), rankDistribution(), leaderboard({ limit: 5 })]);
    root.innerHTML = '';
    const kpis = el('div', { class: 'kpi-grid stagger' }, [
      statCard({ num: fmtNum(counts.students), label: 'الطلاب', icon: '👥' }),
      statCard({ num: fmtNum(counts.teachers), label: 'المعلمون', icon: '🧑‍🏫' }),
      statCard({ num: fmtNum(counts.circles), label: 'الحلقات', icon: '🕌' }),
      statCard({ num: fmtNum(Object.values(dist).reduce((a, b) => a + b, 0)), label: 'إجمالي المُقيّمين', icon: '📊', gold: true }),
    ]);
    root.append(kpis);

    // رسم توزيع الرتب
    const max = Math.max(1, ...Object.values(dist));
    const bars = el('div', { class: 'chart-bars' },
      Object.entries(dist).map(([name, n]) =>
        el('div', { class: 'bar', style: `height:${Math.round((n / max) * 100)}%` }, [
          el('b', { text: fmtNum(n) }), el('span', { text: name }),
        ])));
    root.append(el('section', { class: 'glass card', style: 'margin-top:24px' }, [
      el('h3', { text: 'توزيع الطلاب على الرتب' }), bars,
      el('div', { style: 'height:24px' }),
    ]));

    // أعلى 5
    const list = el('div', { class: 'stack', style: 'margin-top:16px' },
      top.length ? top.map((s, i) => el('div', { class: 'leader-row' }, [
        el('div', { class: `rank-num ${i === 0 ? 'top1' : ''}` }, String(i + 1)),
        el('div', { style: 'flex:1;font-weight:700', text: s.name }),
        el('span', { class: 'text-gold', style: 'font-weight:900', text: fmtNum(s.total_points) }),
      ])) : [el('p', { class: 'text-muted', text: 'لا يوجد طلاب بعد.' })]);
    root.append(el('section', { class: 'glass card', style: 'margin-top:24px' }, [
      el('h3', { text: 'المتصدرون' }), list,
    ]));
  } catch (e) {
    console.error(e);
    renderError(root, 'تعذّر تحميل النظرة العامة.');
  }
}

// ============================================================
// 2) إدارة الطلاب (CRUD + استيراد Excel + إنشاء مستخدم)
// ============================================================
async function loadStudents() {
  const root = $('#panel-students');
  root.innerHTML = `
    <div class="admin-toolbar">
      <div class="search-box"><input class="input" id="stSearch" placeholder="ابحث عن طالب…"><span class="ico">🔍</span></div>
      <div class="row">
        <button class="btn" id="addStudentBtn">＋ طالب جديد</button>
        <button class="btn btn-ghost" id="importBtn">⬆️ استيراد Excel</button>
        <button class="btn btn-ghost" id="exportBtn">⬇️ تصدير</button>
        <input type="file" id="excelFile" accept=".xlsx,.xls" class="hidden">
      </div>
    </div>
    <div class="table-wrap glass card" style="padding:0"><div id="stTable"></div></div>`;

  $('#addStudentBtn').addEventListener('click', () => openUserModal('student'));
  $('#importBtn').addEventListener('click', () => $('#excelFile').click());
  $('#excelFile').addEventListener('change', onImportExcel);

  await renderStudentsTable();

  $('#stSearch').addEventListener('input', (e) => renderStudentsTable(e.target.value.trim()));
  $('#exportBtn').addEventListener('click', async () => {
    const rows = await listStudents({ activeOnly: false });
    exportExcel(rows.map((s) => ({
      الاسم: s.name, البريد: s.email, الجوال: s.phone, 'جوال ولي الأمر': s.parent_phone,
      النقاط: s.total_points, الرتبة: s.current_rank_name,
    })), 'الطلاب.xlsx');
  });
}

async function renderStudentsTable(query = '') {
  const host = $('#stTable');
  host.innerHTML = '<div class="center" style="padding:30px"><div class="spinner"></div></div>';
  try {
    let rows = await listStudents({ activeOnly: false });
    const circleName = new Map(cacheCircles.map((c) => [c.id, c.name]));
    if (query) rows = rows.filter((s) => s.name.includes(query));
    if (!rows.length) return renderEmpty(host, 'لا يوجد طلاب. أضف طالباً جديداً.');

    const table = el('table', { class: 'table' }, [
      el('thead', {}, el('tr', {}, [
        el('th', {}, 'الطالب'), el('th', {}, 'الحلقة'), el('th', {}, 'النقاط'),
        el('th', {}, 'الرتبة'), el('th', {}, 'الحالة'), el('th', {}, 'إجراءات'),
      ])),
      el('tbody', {}, rows.map((s) => el('tr', {}, [
        el('td', {}, el('div', { class: 'grade-student' }, [
          el('div', { class: 'avatar', style: 'width:30px;height:30px;font-size:.7rem' }, initials(s.name)),
          el('span', { text: s.name }),
        ])),
        el('td', { text: circleName.get(s.circle_id) || 'بدون' }),
        el('td', { class: 'mono text-gold', text: fmtNum(s.total_points) }),
        el('td', {}, el('span', { class: 'badge', text: s.current_rank_name })),
        el('td', {}, el('span', { class: `badge ${s.is_active ? 'badge-success' : 'badge-danger'}`, text: s.is_active ? 'نشط' : 'معطّل' })),
        el('td', {}, el('div', { class: 'row', style: 'gap:6px' }, [
          actionBtn('✏️', 'تعديل', () => openUserModal('student', s)),
          actionBtn('🔀', 'نقل', () => openTransferModal([s.id])),
          actionBtn(s.is_active ? '⏸️' : '▶️', 'الحالة', async () => { await setStudentActive(s.id, !s.is_active); renderStudentsTable(query); }),
          actionBtn('🗑️', 'حذف', async () => {
            if (await confirmModal(`حذف الطالب «${s.name}» نهائياً؟`, { danger: true, confirmLabel: 'حذف' })) {
              await deleteStudent(s.id); toast('تم الحذف.'); renderStudentsTable(query);
            }
          }),
        ])),
      ]))),
    ]);
    host.innerHTML = '';
    host.append(table);
  } catch (e) {
    console.error(e);
    renderError(host, 'تعذّر تحميل الطلاب.');
  }
}

function actionBtn(icon, title, onClick) {
  const b = el('button', { class: 'btn btn-ghost btn-icon', title }, icon);
  b.addEventListener('click', onClick);
  return b;
}

// ---- نموذج إنشاء/تعديل مستخدم (طالب أو معلم) ----
function openUserModal(role, existing = null) {
  const isEdit = !!existing;
  const circleOptions = [el('option', { value: '' }, 'بدون حلقة'),
    ...cacheCircles.map((c) => el('option', { value: c.id, ...(existing?.circle_id === c.id ? { selected: '' } : {}) }, c.name))];

  const content = el('div', { class: 'stack' }, [
    field('الاسم الكامل', el('input', { class: 'input', id: 'uName', value: existing?.name || '' })),
    field('البريد الإلكتروني', el('input', { class: 'input', id: 'uEmail', type: 'email', value: existing?.email || '', ...(isEdit ? { disabled: '' } : {}) })),
    isEdit ? null : field('كلمة المرور المؤقتة', el('input', { class: 'input', id: 'uPass', type: 'text', value: suggestPass() })),
    field('الجوال', el('input', { class: 'input', id: 'uPhone', value: existing?.phone || '' })),
    role === 'student' ? field('جوال ولي الأمر', el('input', { class: 'input', id: 'uParent', value: existing?.parent_phone || '' })) : null,
    field('الحلقة', el('select', { class: 'select', id: 'uCircle' }, circleOptions)),
    isEdit ? null : el('p', { class: 'text-muted', style: 'font-size:.8rem',
      text: 'تُنشأ بيانات الدخول هنا وتُشارك مع المستخدم في المحادثة فقط — ولا تظهر في الواجهة لاحقاً.' }),
  ]);

  openModal({
    title: isEdit ? `تعديل ${existing.name}` : (role === 'student' ? 'طالب جديد' : 'معلم جديد'),
    content,
    actions: [
      { label: 'إلغاء', class: 'btn-ghost', onClick: ({ close }) => close() },
      { label: isEdit ? 'حفظ' : 'إنشاء الحساب', onClick: ({ close }) => submitUser(role, existing, close) },
    ],
  });
}

function field(label, input) {
  return el('div', { class: 'field' }, [el('label', { class: 'label', text: label }), input]);
}
function suggestPass() {
  return 'Th' + Math.random().toString(36).slice(2, 8) + Math.floor(Math.random() * 90 + 10);
}

async function submitUser(role, existing, close) {
  const name = $('#uName').value.trim();
  const circle_id = $('#uCircle').value || null;
  const phone = $('#uPhone').value.trim() || null;
  const parent_phone = role === 'student' ? ($('#uParent')?.value.trim() || null) : null;
  if (!name) return toastError('الاسم مطلوب.');

  try {
    if (existing) {
      await updateStudent(existing.id, { name, phone, parent_phone, circle_id });
      toastSuccess('تم حفظ التعديلات.');
      close(); renderStudentsTable();
      return;
    }
    const email = $('#uEmail').value.trim();
    const password = $('#uPass').value.trim();
    if (!isEmail(email)) return toastError('بريد غير صالح.');
    if (password.length < 6) return toastError('كلمة المرور قصيرة.');

    // إنشاء حساب Auth عبر عميل ثانوي لئلا يُبدّل جلسة المشرف
    const secondary = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: signUpData, error: signErr } = await secondary.auth.signUp({ email, password });
    if (signErr) throw signErr;
    const newId = signUpData.user?.id;
    if (!newId) throw new Error('تعذّر إنشاء الحساب.');

    // إنشاء صف الملف الشخصي عبر RPC (المشرف فقط)
    const { error: rpcErr } = await sb.rpc('create_profile_row', {
      p_id: newId, p_email: email, p_name: name, p_role: role,
      p_phone: phone, p_parent_phone: parent_phone, p_circle_id: circle_id,
    });
    if (rpcErr) throw rpcErr;

    // عرض بيانات الدخول لمشاركتها في المحادثة (مرة واحدة)
    close();
    showCredentials(name, email, password);
    renderStudentsTable();
    if (role === 'teacher') cacheTeachers = await listTeachers();
  } catch (e) {
    console.error(e);
    toastError(e.message || 'تعذّر إنشاء الحساب.');
  }
}

function showCredentials(name, email, password) {
  openModal({
    title: 'تم إنشاء الحساب ✅',
    content: `
      <p>شارك بيانات الدخول التالية مع <b>${name}</b> عبر المحادثة الخاصة فقط. لن تظهر مرة أخرى.</p>
      <div class="glass card" style="margin-top:12px">
        <div class="spread"><span class="text-muted">البريد</span><b class="mono">${email}</b></div>
        <div class="divider"></div>
        <div class="spread"><span class="text-muted">كلمة المرور</span><b class="mono">${password}</b></div>
      </div>
      <p class="text-muted" style="font-size:.8rem;margin-top:10px">قد يتطلّب Supabase تأكيد البريد حسب إعداداتك — يمكنك تعطيل التأكيد من Authentication ➔ Providers.</p>`,
    actions: [{ label: 'نسخ وإغلاق', onClick: ({ close }) => {
      navigator.clipboard?.writeText(`البريد: ${email}\nكلمة المرور: ${password}`).catch(() => {});
      toast('نُسخت البيانات.'); close();
    } }],
  });
}

async function onImportExcel(e) {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const rows = await importExcel(file);
    toast(`قُرئ ${rows.length} صفاً. المعالجة…`);
    let ok = 0, fail = 0;
    const secondary = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    for (const r of rows) {
      const name = r['الاسم'] || r.name || r.Name;
      const email = r['البريد'] || r.email || r.Email;
      if (!name || !isEmail(email)) { fail++; continue; }
      const password = suggestPass();
      try {
        const { data, error } = await secondary.auth.signUp({ email, password });
        if (error) throw error;
        await sb.rpc('create_profile_row', {
          p_id: data.user.id, p_email: email, p_name: name, p_role: 'student',
          p_phone: r['الجوال'] || null, p_parent_phone: r['جوال ولي الأمر'] || null, p_circle_id: null,
        });
        ok++;
      } catch { fail++; }
    }
    toastSuccess(`اكتمل الاستيراد: ${ok} ناجح، ${fail} متجاوز.`);
    renderStudentsTable();
  } catch (err) {
    console.error(err);
    toastError('تعذّر قراءة الملف.');
  } finally {
    e.target.value = '';
  }
}

function openTransferModal(ids) {
  const content = field('انقل إلى الحلقة',
    el('select', { class: 'select', id: 'transferCircle' },
      [el('option', { value: '' }, 'بدون حلقة'), ...cacheCircles.map((c) => el('option', { value: c.id }, c.name))]));
  openModal({
    title: `نقل ${ids.length} طالب`,
    content,
    actions: [
      { label: 'إلغاء', class: 'btn-ghost', onClick: ({ close }) => close() },
      { label: 'نقل', onClick: async ({ close }) => {
        await transferStudents(ids, $('#transferCircle').value || null);
        toastSuccess('تم النقل.'); close(); renderStudentsTable();
      } },
    ],
  });
}

// ============================================================
// 3) الحلقات والمعلمون
// ============================================================
async function loadCircles() {
  const root = $('#panel-circles');
  root.innerHTML = `
    <div class="admin-toolbar">
      <h3>الحلقات والمعلمون</h3>
      <div class="row">
        <button class="btn" id="addCircleBtn">＋ حلقة</button>
        <button class="btn btn-ghost" id="addTeacherBtn">＋ معلم</button>
      </div>
    </div>
    <div id="circlesGrid" class="grid" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))"></div>`;
  $('#addCircleBtn').addEventListener('click', openCircleModal);
  $('#addTeacherBtn').addEventListener('click', () => openUserModal('teacher'));
  await renderCircles();
}

async function renderCircles() {
  const host = $('#circlesGrid');
  try {
    [cacheCircles, cacheTeachers] = await Promise.all([listCircles(), listTeachers()]);
    const teacherName = new Map(cacheTeachers.map((t) => [t.id, t.name]));
    host.innerHTML = '';
    if (!cacheCircles.length) return renderEmpty(host, 'لا توجد حلقات بعد.');
    cacheCircles.forEach((c) => {
      host.append(el('div', { class: 'glass card glass-hover' }, [
        el('div', { class: 'spread' }, [
          el('h3', { text: c.name }),
          el('div', { class: 'row', style: 'gap:6px' }, [
            actionBtn('✏️', 'تعديل', () => openCircleModal(c)),
            actionBtn('🗑️', 'حذف', async () => {
              if (await confirmModal(`حذف حلقة «${c.name}»؟`, { danger: true, confirmLabel: 'حذف' })) {
                await deleteCircle(c.id); toast('حُذفت.'); renderCircles();
              }
            }),
          ]),
        ]),
        el('div', { class: 'text-muted', style: 'margin-top:8px',
          text: 'المعلم: ' + (teacherName.get(c.teacher_id) || 'غير معيّن') }),
      ]));
    });
  } catch (e) {
    console.error(e);
    renderError(host, 'تعذّر تحميل الحلقات.');
  }
}

function openCircleModal(existing = null) {
  const content = el('div', { class: 'stack' }, [
    field('اسم الحلقة', el('input', { class: 'input', id: 'cName', value: existing?.name || '' })),
    field('المعلم المسؤول', el('select', { class: 'select', id: 'cTeacher' },
      [el('option', { value: '' }, 'بدون معلم'),
       ...cacheTeachers.map((t) => el('option', { value: t.id, ...(existing?.teacher_id === t.id ? { selected: '' } : {}) }, t.name))])),
  ]);
  openModal({
    title: existing ? 'تعديل حلقة' : 'حلقة جديدة',
    content,
    actions: [
      { label: 'إلغاء', class: 'btn-ghost', onClick: ({ close }) => close() },
      { label: 'حفظ', onClick: async ({ close }) => {
        const name = $('#cName').value.trim();
        const teacher_id = $('#cTeacher').value || null;
        if (!name) return toastError('اسم الحلقة مطلوب.');
        try {
          if (existing) await updateCircle(existing.id, { name, teacher_id });
          else await createCircle(name, teacher_id);
          toastSuccess('تم الحفظ.'); close(); renderCircles();
        } catch (e) { toastError(e.message || 'تعذّر الحفظ (قد يكون المعلم مرتبطاً بحلقة أخرى).'); }
      } },
    ],
  });
}

// ============================================================
// 4) المهام والنقاط والرتب
// ============================================================
async function loadTasks() {
  const root = $('#panel-tasks');
  root.innerHTML = `
    <div class="admin-toolbar"><h3>بنك المهام</h3><button class="btn" id="addTaskBtn">＋ مهمة</button></div>
    <div id="tasksHost" class="table-wrap glass card" style="padding:0"></div>
    <div class="admin-toolbar" style="margin-top:24px"><h3>جدول الرتب</h3></div>
    <div id="ranksHost" class="table-wrap glass card" style="padding:0"></div>`;
  $('#addTaskBtn').addEventListener('click', () => openTaskModal());
  await renderTasksTable();
  await renderRanksTable();
}

async function renderTasksTable() {
  const host = $('#tasksHost');
  try {
    const rows = await listTasks();
    host.innerHTML = '';
    host.append(el('table', { class: 'table' }, [
      el('thead', {}, el('tr', {}, ['المهمة', 'النوع', 'النقاط', 'جزائية', ''].map((h) => el('th', {}, h)))),
      el('tbody', {}, rows.map((t) => el('tr', {}, [
        el('td', { text: t.title }),
        el('td', {}, el('span', { class: 'badge', text: t.type === 'core' ? 'أساسية' : 'إضافية' })),
        el('td', { class: 'mono text-gold', text: `+${t.points_value}` }),
        el('td', { text: t.is_negative ? 'نعم' : 'لا' }),
        el('td', {}, el('div', { class: 'row', style: 'gap:6px' }, [
          actionBtn('✏️', 'تعديل', () => openTaskModal(t)),
          actionBtn('🗑️', 'حذف', async () => { await deleteTask(t.id); renderTasksTable(); }),
        ])),
      ]))),
    ]));
  } catch (e) { renderError(host, 'تعذّر تحميل المهام.'); }
}

async function renderRanksTable() {
  const host = $('#ranksHost');
  try {
    const { data: rows } = await sb.from('ranks').select('*').order('min_points');
    host.innerHTML = '';
    host.append(el('table', { class: 'table' }, [
      el('thead', {}, el('tr', {}, ['الرتبة', 'حد النقاط'].map((h) => el('th', {}, h)))),
      el('tbody', {}, (rows || []).map((r) => el('tr', {}, [
        el('td', {}, el('span', { class: 'badge badge-gold', text: r.name })),
        el('td', { class: 'mono', text: fmtNum(r.min_points) }),
      ]))),
    ]));
  } catch (e) { renderError(host, 'تعذّر تحميل الرتب.'); }
}

function openTaskModal(existing = null) {
  const content = el('div', { class: 'stack' }, [
    field('عنوان المهمة', el('input', { class: 'input', id: 'tTitle', value: existing?.title || '' })),
    field('النوع', el('select', { class: 'select', id: 'tType' }, [
      el('option', { value: 'core', ...(existing?.type === 'core' ? { selected: '' } : {}) }, 'أساسية'),
      el('option', { value: 'extra', ...(existing?.type === 'extra' ? { selected: '' } : {}) }, 'إضافية'),
    ])),
    field('قيمة النقاط', el('input', { class: 'input mono', id: 'tPoints', type: 'number', value: existing?.points_value ?? 10 })),
    field('جزائية عند التخطي', el('select', { class: 'select', id: 'tNeg' }, [
      el('option', { value: 'false', ...(!existing?.is_negative ? { selected: '' } : {}) }, 'لا'),
      el('option', { value: 'true', ...(existing?.is_negative ? { selected: '' } : {}) }, 'نعم'),
    ])),
  ]);
  openModal({
    title: existing ? 'تعديل مهمة' : 'مهمة جديدة',
    content,
    actions: [
      { label: 'إلغاء', class: 'btn-ghost', onClick: ({ close }) => close() },
      { label: 'حفظ', onClick: async ({ close }) => {
        const payload = {
          title: $('#tTitle').value.trim(),
          type: $('#tType').value,
          points_value: parseInt($('#tPoints').value, 10) || 0,
          is_negative: $('#tNeg').value === 'true',
        };
        if (!payload.title) return toastError('العنوان مطلوب.');
        try {
          if (existing) await updateTask(existing.id, payload);
          else await createTask(payload);
          toastSuccess('تم الحفظ.'); close(); renderTasksTable();
        } catch (e) { toastError(e.message || 'تعذّر الحفظ.'); }
      } },
    ],
  });
}

// ============================================================
// 5) المتجر
// ============================================================
async function loadStore() {
  const root = $('#panel-store');
  root.innerHTML = `
    <div class="admin-toolbar"><h3>عناصر المتجر</h3><button class="btn" id="addItemBtn">＋ عنصر</button></div>
    <div id="storeHost" class="grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))"></div>`;
  $('#addItemBtn').addEventListener('click', () => openItemModal());
  await renderStoreItems();
}

async function renderStoreItems() {
  const host = $('#storeHost');
  try {
    const items = await listItems({ activeOnly: false });
    host.innerHTML = '';
    if (!items.length) return renderEmpty(host, 'لا توجد عناصر.');
    items.forEach((it) => host.append(el('div', { class: 'glass card' }, [
      el('div', { class: 'spread' }, [
        el('div', { style: 'font-weight:800', text: it.title }),
        el('span', { class: 'text-gold mono', text: `${fmtNum(it.cost)} 🪙` }),
      ]),
      el('div', { class: 'text-muted', style: 'font-size:.8rem;margin:8px 0', text: it.description || '' }),
      el('div', { class: 'row', style: 'gap:6px' }, [
        actionBtn('✏️', 'تعديل', () => openItemModal(it)),
        actionBtn('🗑️', 'حذف', async () => { await deleteItem(it.id); renderStoreItems(); }),
      ]),
    ])));
  } catch (e) { renderError(host, 'تعذّر تحميل المتجر.'); }
}

function openItemModal(existing = null) {
  const content = el('div', { class: 'stack' }, [
    field('اسم العنصر', el('input', { class: 'input', id: 'iTitle', value: existing?.title || '' })),
    field('الوصف', el('textarea', { class: 'textarea', id: 'iDesc' }, existing?.description || '')),
    field('التكلفة بالعملات', el('input', { class: 'input mono', id: 'iCost', type: 'number', value: existing?.cost ?? 100 })),
  ]);
  openModal({
    title: existing ? 'تعديل عنصر' : 'عنصر جديد',
    content,
    actions: [
      { label: 'إلغاء', class: 'btn-ghost', onClick: ({ close }) => close() },
      { label: 'حفظ', onClick: async ({ close }) => {
        const payload = { title: $('#iTitle').value.trim(), description: $('#iDesc').value.trim(),
          cost: parseInt($('#iCost').value, 10) || 0 };
        if (!payload.title) return toastError('الاسم مطلوب.');
        try {
          if (existing) await updateItem(existing.id, payload); else await createItem(payload);
          toastSuccess('تم الحفظ.'); close(); renderStoreItems();
        } catch (e) { toastError(e.message || 'تعذّر الحفظ.'); }
      } },
    ],
  });
}

// ============================================================
// 6) الباركود والبطاقات
// ============================================================
async function loadBarcodes() {
  const root = $('#panel-barcodes');
  root.innerHTML = `
    <div class="admin-toolbar">
      <h3>بطاقات الباركود</h3>
      <button class="btn btn-gold" id="printAllBtn">🖨️ طباعة المحدد</button>
    </div>
    <p class="text-muted" style="margin-bottom:12px">ولّد توكين دخول لكل طالب واطبع بطاقته. يمسحها الطالب للدخول السريع.</p>
    <div id="bcHost" class="table-wrap glass card" style="padding:0"></div>`;
  $('#printAllBtn').addEventListener('click', printSelected);
  await renderBarcodeTable();
}

async function renderBarcodeTable() {
  const host = $('#bcHost');
  try {
    const rows = await listStudents({ activeOnly: true });
    host.innerHTML = '';
    if (!rows.length) return renderEmpty(host, 'لا يوجد طلاب.');
    host.append(el('table', { class: 'table' }, [
      el('thead', {}, el('tr', {}, ['', 'الطالب', 'التوكين', 'الحالة', 'إجراءات'].map((h) => el('th', {}, h)))),
      el('tbody', {}, rows.map((s) => el('tr', {}, [
        el('td', {}, el('input', { type: 'checkbox', class: 'bc-check', 'data-id': s.id, 'data-name': s.name, 'data-token': s.barcode_token || '' })),
        el('td', { text: s.name }),
        el('td', { class: 'mono', text: s.barcode_token || '—' }),
        el('td', {}, el('span', { class: `badge ${s.barcode_active ? 'badge-success' : ''}`, text: s.barcode_active ? 'مفعّل' : 'غير مفعّل' })),
        el('td', {}, el('div', { class: 'row', style: 'gap:6px' }, [
          actionBtn('🔄', 'توليد', async () => { await generateBarcode(s.id); toast('وُلّد التوكين.'); renderBarcodeTable(); }),
          actionBtn('🖨️', 'طباعة', () => printOne(s)),
        ])),
      ]))),
    ]));
  } catch (e) { renderError(host, 'تعذّر تحميل البيانات.'); }
}

async function printOne(s) {
  if (!s.barcode_token) { await generateBarcode(s.id); s.barcode_token = (await listStudents({ activeOnly: true })).find((x) => x.id === s.id)?.barcode_token; }
  const circleName = cacheCircles.find((c) => c.id === s.circle_id)?.name || '';
  const card = await buildBarcodeCard({ name: s.name, circle: circleName, token: s.barcode_token });
  printCards([card]);
}

async function printSelected() {
  const checks = $$('.bc-check:checked');
  if (!checks.length) return toast('حدّد طلاباً أولاً.');
  const cards = [];
  for (const c of checks) {
    let token = c.dataset.token;
    if (!token) { token = await generateBarcode(c.dataset.id); }
    cards.push(await buildBarcodeCard({ name: c.dataset.name, token }));
  }
  printCards(cards);
}

// ============================================================
// 7) التقارير المتقدمة
// ============================================================
async function loadReports() {
  const root = $('#panel-reports');
  root.innerHTML = '<div class="center" style="padding:40px"><div class="spinner"></div></div>';
  try {
    const [stats, teachers] = await Promise.all([circleStats(), listTeachers()]);
    const circleName = new Map(cacheCircles.map((c) => [c.id, c.name]));
    root.innerHTML = '';

    // مقارنة الحلقات
    const rows = [...stats.entries()].map(([cid, m]) => ({
      الحلقة: circleName.get(cid) || 'بدون حلقة',
      'عدد الطلاب': m.count,
      'متوسط النقاط': Math.round(m.sum / Math.max(1, m.count)),
    }));
    const table = el('table', { class: 'table' }, [
      el('thead', {}, el('tr', {}, ['الحلقة', 'عدد الطلاب', 'متوسط النقاط'].map((h) => el('th', {}, h)))),
      el('tbody', {}, rows.map((r) => el('tr', {}, [
        el('td', { text: r['الحلقة'] }), el('td', { class: 'mono', text: fmtNum(r['عدد الطلاب']) }),
        el('td', { class: 'mono text-gold', text: fmtNum(r['متوسط النقاط']) }),
      ]))),
    ]);
    root.append(el('section', { class: 'glass card' }, [
      el('div', { class: 'spread', style: 'margin-bottom:12px' }, [
        el('h3', { text: 'مقارنة الحلقات' }),
        (() => { const b = el('button', { class: 'btn btn-ghost btn-sm' }, '⬇️ تصدير'); b.addEventListener('click', () => exportExcel(rows, 'مقارنة-الحلقات.xlsx')); return b; })(),
      ]),
      el('div', { class: 'table-wrap' }, table),
    ]));

    // نشاط المعلمين
    const { teacherActivity } = await import('../db/reports.js');
    const actRows = await Promise.all(teachers.map(async (t) => ({
      المعلم: t.name, 'تقييمات آخر ٧ أيام': await teacherActivity(t.id, 7),
    })));
    root.append(el('section', { class: 'glass card', style: 'margin-top:24px' }, [
      el('h3', { text: 'نشاط المعلمين' }),
      el('div', { class: 'table-wrap', style: 'margin-top:12px' }, el('table', { class: 'table' }, [
        el('thead', {}, el('tr', {}, ['المعلم', 'تقييمات آخر ٧ أيام'].map((h) => el('th', {}, h)))),
        el('tbody', {}, actRows.length ? actRows.map((r) => el('tr', {}, [
          el('td', { text: r['المعلم'] }), el('td', { class: 'mono', text: fmtNum(r['تقييمات آخر ٧ أيام']) }),
        ])) : [el('tr', {}, el('td', { colspan: 2, class: 'text-muted', text: 'لا يوجد معلمون.' }))]),
      ])),
    ]));
  } catch (e) {
    console.error(e);
    renderError(root, 'تعذّر تحميل التقارير.');
  }
}

// ============================================================
// 8) الإعدادات العامة والتقويم
// ============================================================
async function loadSettings() {
  const root = $('#panel-settings');
  root.innerHTML = '<div class="center" style="padding:40px"><div class="spinner"></div></div>';
  try {
    const { data } = await sb.from('settings').select('*');
    const map = new Map((data || []).map((r) => [r.key, r.value]));
    const g = map.get('general') || {};
    const p = map.get('prayer') || {};
    const tv = map.get('tv') || {};
    root.innerHTML = '';
    root.append(el('section', { class: 'glass card stack' }, [
      el('h3', { text: 'الإعدادات العامة' }),
      field('اسم المركز', el('input', { class: 'input', id: 'setCenter', value: g.center_name || '' })),
      field('خط العرض (مواقيت الصلاة)', el('input', { class: 'input mono', id: 'setLat', type: 'number', step: '0.0001', value: p.latitude ?? 21.3891 })),
      field('خط الطول', el('input', { class: 'input mono', id: 'setLng', type: 'number', step: '0.0001', value: p.longitude ?? 39.8579 })),
      field('مدة تدوير شاشة التلفاز (ثانية)', el('input', { class: 'input mono', id: 'setRotate', type: 'number', value: tv.rotate_seconds ?? 12 })),
      (() => { const b = el('button', { class: 'btn' }, '💾 حفظ الإعدادات');
        b.addEventListener('click', saveSettings); return b; })(),
    ]));
  } catch (e) {
    console.error(e);
    renderError(root, 'تعذّر تحميل الإعدادات.');
  }
}

async function saveSettings() {
  try {
    const general = { center_name: $('#setCenter').value.trim() };
    const prayer = { latitude: parseFloat($('#setLat').value), longitude: parseFloat($('#setLng').value), timezone: 3, method: 'UmmAlQura' };
    const tv = { rotate_seconds: parseInt($('#setRotate').value, 10) || 12, show_prayer: true, top_limit: 10 };
    await sb.from('settings').upsert([
      { key: 'general', value: general }, { key: 'prayer', value: prayer }, { key: 'tv', value: tv },
    ]);
    toastSuccess('حُفظت الإعدادات.');
  } catch (e) {
    toastError(e.message || 'تعذّر الحفظ.');
  }
}
