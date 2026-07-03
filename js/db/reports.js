// ============================================================
// reports.js — استعلامات التقارير المتقدمة
// ============================================================
import { sb } from '../supabase-client.js';

// المتصدرون عموماً أو ضمن حلقة
export async function leaderboard({ circleId = null, limit = 10 } = {}) {
  let q = sb.from('profiles')
    .select('id, name, total_points, current_rank_name, current_streak, circle_id, coins')
    .eq('role', 'student').eq('is_active', true);
  if (circleId) q = q.eq('circle_id', circleId);
  const { data, error } = await q.order('total_points', { ascending: false }).limit(limit);
  if (error) throw error;
  return data;
}

// عدد الطلاب لكل حلقة + متوسط النقاط
export async function circleStats() {
  const { data, error } = await sb.from('profiles')
    .select('circle_id, total_points')
    .eq('role', 'student').eq('is_active', true);
  if (error) throw error;
  const map = new Map();
  for (const r of data) {
    const k = r.circle_id || 'none';
    if (!map.has(k)) map.set(k, { count: 0, sum: 0 });
    const m = map.get(k); m.count++; m.sum += r.total_points || 0;
  }
  return map;
}

// توزيع الطلاب على الرتب (لرسم شاشة التلفاز والتقارير)
export async function rankDistribution() {
  const { data, error } = await sb.from('profiles')
    .select('current_rank_name')
    .eq('role', 'student').eq('is_active', true);
  if (error) throw error;
  const dist = {};
  for (const r of data) dist[r.current_rank_name] = (dist[r.current_rank_name] || 0) + 1;
  return dist;
}

// إحصائيات عامة للوحة المشرف
export async function overviewCounts() {
  const q = (role) => sb.from('profiles').select('id', { count: 'exact', head: true }).eq('role', role);
  const [students, teachers, circles] = await Promise.all([
    q('student'), q('teacher'),
    sb.from('circles').select('id', { count: 'exact', head: true }),
  ]);
  return {
    students: students.count || 0,
    teachers: teachers.count || 0,
    circles: circles.count || 0,
  };
}

// نشاط معلم: عدد سجلات التقييم التي أنشأها
export async function teacherActivity(teacherId, days = 7) {
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const { count, error } = await sb.from('task_logs')
    .select('id', { count: 'exact', head: true })
    .eq('teacher_id', teacherId).gte('date', since);
  if (error) throw error;
  return count || 0;
}
