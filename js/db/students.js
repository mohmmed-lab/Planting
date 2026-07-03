// ============================================================
// students.js — عمليات الطلاب عبر Supabase (CRUD + استيراد)
// ============================================================
import { sb } from '../supabase-client.js';

export async function listStudents({ circleId = null, activeOnly = true } = {}) {
  let q = sb.from('profiles').select('*').eq('role', 'student');
  if (circleId) q = q.eq('circle_id', circleId);
  if (activeOnly) q = q.eq('is_active', true);
  const { data, error } = await q.order('total_points', { ascending: false });
  if (error) throw error;
  return data;
}

export async function getStudent(id) {
  const { data, error } = await sb.from('profiles').select('*').eq('id', id).single();
  if (error) throw error;
  return data;
}

// تحديث حقول ملف الطالب (المشرف فقط عبر RLS)
export async function updateStudent(id, patch) {
  const { error } = await sb.from('profiles').update(patch).eq('id', id);
  if (error) throw error;
}

// تعطيل/تفعيل طالب بدل الحذف الصلب
export async function setStudentActive(id, active) {
  return updateStudent(id, { is_active: active });
}

export async function deleteStudent(id) {
  const { error } = await sb.from('profiles').delete().eq('id', id);
  if (error) throw error;
}

// نقل جماعي بين الحلقات
export async function transferStudents(ids, circleId) {
  const { error } = await sb.from('profiles').update({ circle_id: circleId }).in('id', ids);
  if (error) throw error;
}
