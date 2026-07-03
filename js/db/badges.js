// ============================================================
// badges.js — الشارات والأوسمة
// ============================================================
import { sb } from '../supabase-client.js';

export async function allBadges() {
  const { data, error } = await sb.from('badges').select('*').order('points_req');
  if (error) throw error;
  return data;
}

export async function studentBadges(studentId) {
  const { data, error } = await sb
    .from('student_badges')
    .select('badge_id, earned_at, badges(*)')
    .eq('student_id', studentId);
  if (error) throw error;
  return data;
}

// منح شارة (المعلم/المشرف)
export async function grantBadge(studentId, badgeId) {
  const { error } = await sb.from('student_badges').insert({ student_id: studentId, badge_id: badgeId });
  if (error && error.code !== '23505') throw error; // تجاهل التكرار
}

export async function createBadge(b) { const { error } = await sb.from('badges').insert(b); if (error) throw error; }
export async function deleteBadge(id) { const { error } = await sb.from('badges').delete().eq('id', id); if (error) throw error; }
