// ============================================================
// auth.js — تسجيل الدخول/الخروج والتحقق من الجلسة والصلاحيات
// كل المصادقة عبر Supabase Auth. الدور يُقرأ من جدول profiles.
// ============================================================

import { sb } from './supabase-client.js';

// تسجيل دخول بالبريد وكلمة المرور
export async function signIn(email, password) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

// تسجيل الخروج
export async function signOut() {
  await sb.auth.signOut();
}

// الجلسة الحالية
export async function getSession() {
  const { data } = await sb.auth.getSession();
  return data.session || null;
}

// الملف الشخصي الكامل للمستخدم الحالي (يتضمن الدور)
let _profileCache = null;
export async function getProfile(force = false) {
  if (_profileCache && !force) return _profileCache;
  const session = await getSession();
  if (!session) return null;
  const { data, error } = await sb
    .from('profiles')
    .select('*')
    .eq('id', session.user.id)
    .single();
  if (error) { console.error(error); return null; }
  _profileCache = data;
  return data;
}

export function clearProfileCache() { _profileCache = null; }

// المسار الافتراضي لكل دور
export function homeForRole(role) {
  switch (role) {
    case 'admin':   return 'admin.html';
    case 'teacher': return 'teacher.html';
    case 'student': return 'student-select.html';
    default:        return 'index.html';
  }
}

// دخول الطالب بالباركود عبر RPC
export async function loginByBarcode(token) {
  const { data, error } = await sb.rpc('login_by_barcode', { p_token: token });
  if (error) throw error;
  return data; // { id, name, circle_id, ... }
}
