// ============================================================
// tv.js — شاشة عرض التلفاز التفاعلية (عامة بلا دخول)
// تعرض المتصدرين + الساعة والتاريخ الهجري + مواقيت الصلاة + توزيع الرتب
// مع تدوير تلقائي بين الحلقات.
// ============================================================
import { sb, isConfigured } from '../supabase-client.js';
import { initTheme } from '../ui/theme.js';
import { $, el, fmtNum } from '../lib/helpers.js';
import { hijriString, gregorianString, weekdayName } from '../lib/hijri.js';
import { prayerTimes, nextPrayer } from '../lib/prayer-times.js';
import { leaderboard, rankDistribution } from '../db/reports.js';
import { listCircles } from '../db/circles.js';

initTheme();

let circles = [];
let rotateIndex = -1; // -1 = الكل، ثم كل حلقة
let rotateSeconds = 12;
let prayerCfg = { latitude: 21.3891, longitude: 39.8579, timezone: 3 };

window.addEventListener('DOMContentLoaded', async () => {
  if (!isConfigured()) {
    $('#tvTitle').textContent = 'اضبط اتصال Supabase في js/config.js';
    return;
  }
  startClock();
  try {
    const { data: settings } = await sb.from('settings').select('*');
    const map = new Map((settings || []).map((r) => [r.key, r.value]));
    const tvCfg = map.get('tv') || {};
    prayerCfg = { ...prayerCfg, ...(map.get('prayer') || {}) };
    rotateSeconds = tvCfg.rotate_seconds || 12;
    const g = map.get('general') || {};
    $('#tvCenter').textContent = g.center_name || 'برنامج التحفيز';

    circles = await listCircles();
    renderPrayer();
    setInterval(renderPrayer, 60 * 1000);

    await rotate();
    setInterval(rotate, rotateSeconds * 1000);
  } catch (e) {
    console.error(e);
    $('#tvTitle').textContent = 'تعذّر تحميل البيانات';
  }
});

function startClock() {
  const tick = () => {
    const now = new Date();
    $('#tvClock').textContent = now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    $('#tvHijri').textContent = `${weekdayName(now)} • ${hijriString(now)}`;
    $('#tvGreg').textContent = gregorianString(now);
  };
  tick();
  setInterval(tick, 1000);
}

async function rotate() {
  rotateIndex = (rotateIndex + 1) % (circles.length + 1);
  const circle = rotateIndex === 0 ? null : circles[rotateIndex - 1];
  $('#tvCircleTag').textContent = circle ? `حلقة: ${circle.name}` : 'كل الحلقات';
  await Promise.all([renderLeaderboard(circle?.id || null), renderRanks()]);
}

async function renderLeaderboard(circleId) {
  const host = $('#tvLeaders');
  try {
    const top = await leaderboard({ circleId, limit: 8 });
    host.innerHTML = '';
    if (!top.length) {
      host.append(el('div', { class: 'empty', text: 'لا يوجد متصدرون في هذه الحلقة بعد.' }));
      return;
    }
    top.forEach((s, i) => {
      host.append(el('div', { class: `tv-leader ${i === 0 ? 'top1' : ''}`, style: `animation-delay:${i * 0.08}s` }, [
        el('div', { class: 'num' }, i === 0 ? '👑' : String(i + 1)),
        el('div', {}, [
          el('div', { class: 'name', text: s.name }),
          el('div', { class: 'sub', text: `${s.current_rank_name}${s.current_streak ? ` • 🔥 ${s.current_streak}` : ''}` }),
        ]),
        el('div', { class: 'pts', text: fmtNum(s.total_points) }),
      ]));
    });
  } catch (e) {
    console.error(e);
    host.innerHTML = '<div class="empty">تعذّر تحميل المتصدرين</div>';
  }
}

async function renderRanks() {
  const host = $('#tvRanks');
  try {
    const dist = await rankDistribution();
    const total = Math.max(1, Object.values(dist).reduce((a, b) => a + b, 0));
    const { data: ranks } = await sb.from('ranks').select('name').order('min_points');
    const order = (ranks || []).map((r) => r.name);
    host.innerHTML = '';
    order.forEach((name) => {
      const n = dist[name] || 0;
      host.append(el('div', { class: 'rank-bar-row' }, [
        el('div', { class: 'r-name', text: name }),
        el('div', { class: 'rank-bar-track' }, el('div', { class: 'rank-bar-fill', style: `width:${Math.round((n / total) * 100)}%` })),
        el('div', { class: 'mono', text: fmtNum(n) }),
      ]));
    });
  } catch (e) { console.error(e); }
}

function renderPrayer() {
  const host = $('#tvPrayer');
  const times = prayerTimes({ latitude: prayerCfg.latitude, longitude: prayerCfg.longitude, timezone: prayerCfg.timezone || 3 });
  const next = nextPrayer(times);
  host.innerHTML = '';
  const names = ['الفجر', 'الشروق', 'الظهر', 'العصر', 'المغرب', 'العشاء'];
  names.forEach((name) => {
    host.append(el('div', { class: `prayer-row ${name === next ? 'next' : ''}` }, [
      el('span', { class: 'p-name', text: name }),
      el('span', { class: 'mono', text: times[name] }),
    ]));
  });
}
