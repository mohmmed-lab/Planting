// ============================================================
// circles.js — الحلقات وربط المعلمين
// ============================================================
import { sb } from '../supabase-client.js';

export async function listCircles() {
  const { data, error } = await sb.from('circles').select('*').order('name');
  if (error) throw error;
  return data;
}

// الحلقات المسندة لمعلم
export async function circlesForTeacher(teacherId) {
  const { data, error } = await sb.from('circles').select('*').eq('teacher_id', teacherId).order('name');
  if (error) throw error;
  return data;
}

export async function createCircle(name, teacherId = null) {
  const { data, error } = await sb.from('circles').insert({ name, teacher_id: teacherId }).select().single();
  if (error) throw error;
  return data;
}

export async function updateCircle(id, patch) {
  const { error } = await sb.from('circles').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deleteCircle(id) {
  const { error } = await sb.from('circles').delete().eq('id', id);
  if (error) throw error;
}

export async function listTeachers() {
  const { data, error } = await sb.from('profiles').select('*').eq('role', 'teacher').order('name');
  if (error) throw error;
  return data;
}
