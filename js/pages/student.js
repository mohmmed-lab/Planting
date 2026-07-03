// ============================================================
// student.js — منطق لوحة الطالب
// يقرأ المعرّف من ?id= ويجلب بيانات الطالب الحقيقية من Supabase.
// ============================================================
import { requireRole } from '../guard.js';
import { getProfile } from '../auth.js';
import { initTheme, mountThemeToggle } from '../ui/theme.js';
import { mountDateHeader } from '../ui/date-header.js';
import { toast, toastError } from '../ui/toast.js';
import { $, el, fmtNum, getParam, initials, renderError, renderEmpty, whatsappLink } from '../lib/helpers.js';
import { rankProgress } from '../lib/game-utils.js';
import { getStudent } from '../db/students.js';
import { listTasks } from '../db/tasks.js';
import { logsForDate } from '../db/grading.js';
import { allBadges, studentBadges } from '../db/badges.js';
import { listItems, purchase, myPurchases } from '../db/store.js';
import { leaderboard } from '../db/reports.js';
import { thread, sendMessage, subscribeInbox, markRead } from '../db/messages.js';
import { sb } from '../supabase-client.js';
import { today } from '../lib/helpers.js';

initTheme();

let me = null;         // ملف المستخدم الحالي (قد يكون الطالب أو المشرف)
let student = null;    // الطالب المعروض
let ranks = [];

window.addEventListener('DOMContentLoaded', async () => {
  mountThemeToggle();
  mountDateHeader('#dateHeader');

  me = await requireRole(['student', 'admin', 'teacher']);
  const studentId = getParam('id') || (me.role === 'student' ? me.id : null);
  if (!studentId) { location.replace('student-select.html'); return; }

  try {
    student = await getStudent(studentId);
    const { data: rankRows } = await sb.from('ranks').select('*').order('min_points');
    ranks = rankRows || [];
    renderHero();
    await Promise.all([renderTasks(), renderBadges(), renderStore(), renderLeaderboard(), renderMessages()]);
  } catch (e) {
    console.error(e);
    renderError($('#studentRoot'), 'تعذّر تحميل بيانات الطالب. تحقّق من الصلاحيات والاتصال.');
  }
});

function renderHero() {
  const prog = rankProgress(student.total_points, ranks);
  $('#heroName').textContent = student.name;
  $('#heroAvatar').textContent = initials(student.name);
  $('#heroRank').textContent = student.current_rank_name;
  $('#heroPoints').textContent = fmtNum(student.total_points);
  $('#heroCoins').textContent = fmtNum(student.coins);
  $('#heroStreak').textContent = fmtNum(student.current_streak);
  $('#progressBar').style.width = prog.percent + '%';
  $('#progressLabel').textContent = prog.next
    ? `${fmtNum(prog.remaining)} نقطة للوصول إلى «${prog.next.name}»`
    : 'بلغت أعلى رتبة 🎉';
}

async function renderTasks() {
  const root = $('#tasksList');
  const [tasks, logs] = await Promise.all([listTasks(), logsForDate(today(), [student.id])]);
  const status = new Map(logs.map((l) => [l.task_id, l.status]));
  root.innerHTML = '';
  if (!tasks.length) return renderEmpty(root, 'لم تُضف مهام بعد.');
  tasks.forEach((t) => {
    const st = status.get(t.id);
    const done = st === 'completed';
    root.append(el('div', { class: `task-item ${done ? 'done' : ''}` }, [
      el('div', { class: 'row', style: 'gap:10px' }, [
        el('div', { class: 't-ico' }, done ? '✅' : (t.type === 'extra' ? '⭐' : '⬜')),
        el('div', {}, [
          el('div', { style: 'font-weight:700', text: t.title }),
          el('div', { class: 'text-muted', style: 'font-size:.8rem',
            text: `${t.type === 'extra' ? 'مهمة إضافية' : 'مهمة أساسية'} • ${t.points_value}+ نقطة` }),
        ]),
      ]),
      el('span', { class: `badge ${done ? 'badge-success' : ''}`,
        text: st === 'completed' ? 'مكتملة' : st === 'skipped' ? 'متخطاة' : 'لم تُقيّم' }),
    ]));
  });
}

async function renderBadges() {
  const root = $('#badgesGrid');
  const [all, mine] = await Promise.all([allBadges(), studentBadges(student.id)]);
  const earned = new Set(mine.map((m) => m.badge_id));
  root.innerHTML = '';
  if (!all.length) return renderEmpty(root, 'لا توجد شارات معرّفة.');
  all.forEach((b) => {
    const has = earned.has(b.id);
    const secretHidden = b.is_secret && !has;
    root.append(el('div', { class: `badge-tile ${has ? '' : 'locked'}` }, [
      el('div', { class: 'b-ico' }, secretHidden ? '❓' : '🏅'),
      el('div', { style: 'font-weight:700', text: secretHidden ? 'شارة سرية' : b.name }),
      el('div', { class: 'text-muted', style: 'font-size:.75rem',
        text: secretHidden ? 'تُكشف لاحقاً' : (b.description || '') }),
    ]));
  });
}

async function renderStore() {
  const root = $('#storeGrid');
  const items = await listItems();
  root.innerHTML = '';
  if (!items.length) return renderEmpty(root, 'المتجر فارغ حالياً.');
  const isOwner = me.role === 'student' && me.id === student.id;
  items.forEach((it) => {
    const btn = el('button', {
      class: 'btn btn-gold btn-sm',
      disabled: !isOwner || student.coins < it.cost ? '' : null,
    }, `شراء (${fmtNum(it.cost)} 🪙)`);
    if (isOwner) btn.addEventListener('click', () => buy(it, btn));
    root.append(el('div', { class: 'glass card store-item glass-hover' }, [
      el('div', { style: 'font-size:1.6rem' }, '🎁'),
      el('div', { style: 'font-weight:800', text: it.title }),
      el('div', { class: 'text-muted', style: 'font-size:.8rem', text: it.description || '' }),
      el('div', { class: 'spread' }, [ el('span', { class: 'cost', text: `${fmtNum(it.cost)} 🪙` }), btn ]),
    ]));
  });
}

async function buy(item, btn) {
  try {
    btn.disabled = true;
    const res = await purchase(item.id);
    student.coins = res.remaining_coins;
    $('#heroCoins').textContent = fmtNum(student.coins);
    toast(`تم شراء «${item.title}». سيُسلّم في الحلقة.`, 'success');
    renderStore();
  } catch (e) {
    toastError(e.message || 'تعذّر إتمام الشراء.');
    btn.disabled = false;
  }
}

async function renderLeaderboard() {
  const root = $('#leaderList');
  const top = await leaderboard({ circleId: student.circle_id, limit: 10 });
  root.innerHTML = '';
  if (!top.length) return renderEmpty(root, 'لا يوجد متصدرون بعد.');
  top.forEach((s, i) => {
    root.append(el('div', { class: `leader-row ${s.id === student.id ? 'me' : ''}` }, [
      el('div', { class: `rank-num ${i === 0 ? 'top1' : ''}` }, String(i + 1)),
      el('div', { style: 'flex:1' }, [
        el('div', { style: 'font-weight:700', text: s.name }),
        el('div', { class: 'text-muted', style: 'font-size:.75rem', text: s.current_rank_name }),
      ]),
      el('div', { class: 'text-gold', style: 'font-weight:900', text: fmtNum(s.total_points) }),
    ]));
  });
}

// -------- المراسلة مع المعلم --------
let teacherId = null;
async function renderMessages() {
  const box = $('#msgThread');
  // إيجاد معلم الحلقة
  if (student.circle_id) {
    const { data: circle } = await sb.from('circles').select('teacher_id').eq('id', student.circle_id).single();
    teacherId = circle?.teacher_id || null;
  }
  if (!teacherId) { renderEmpty(box, 'لا يوجد معلم مرتبط بحلقتك بعد.'); $('#msgForm').classList.add('hidden'); return; }

  await loadThread();

  const isOwner = me.role === 'student' && me.id === student.id;
  if (!isOwner) { $('#msgForm').classList.add('hidden'); return; }

  $('#msgForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $('#msgInput');
    const text = input.value.trim();
    if (!text) return;
    try { await sendMessage(me.id, teacherId, text); input.value = ''; await loadThread(); }
    catch (err) { toastError('تعذّر إرسال الرسالة.'); }
  });

  subscribeInbox(student.id, () => loadThread());
}

async function loadThread() {
  const box = $('#msgThread');
  const msgs = await thread(student.id, teacherId);
  box.innerHTML = '';
  if (!msgs.length) { renderEmpty(box, 'ابدأ محادثة مع معلمك.'); return; }
  msgs.forEach((m) => {
    box.append(el('div', { class: `msg ${m.sender_id === student.id ? 'out' : 'in'}` }, [
      el('span', { text: m.body }),
      el('span', { class: 'time', text: new Date(m.created_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) }),
    ]));
  });
  box.scrollTop = box.scrollHeight;
  // وضع علامة مقروء على الوارد
  const unread = msgs.filter((m) => m.receiver_id === student.id && !m.is_read).map((m) => m.id);
  markRead(unread).catch(() => {});
}
