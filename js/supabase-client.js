// ============================================================
// supabase-client.js — تهيئة عميل Supabase الموحّد
// يعتمد على تضمين مكتبة supabase-js عبر <script> UMD في صفحة HTML:
// <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
// ============================================================

import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

if (!window.supabase || !window.supabase.createClient) {
  console.error('لم يتم تحميل مكتبة supabase-js. تأكد من إضافة وسم <script> قبل ملفات الوحدات.');
}

export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

// تحقق سريع من صحة الإعداد (يُستخدم لعرض تنبيه واضح بدل بيانات وهمية)
export function isConfigured() {
  return !SUPABASE_URL.includes('YOUR-PROJECT') && !SUPABASE_ANON_KEY.includes('YOUR-');
}
