// ============================================================
// index.js — منطق الصفحة الرئيسية: بطاقات الأدوار والتوجيه
// ============================================================
import { getSession, getProfile, homeForRole } from '../auth.js';
import { isConfigured } from '../supabase-client.js';
import { initTheme, mountThemeToggle } from '../ui/theme.js';
import { mountDateHeader } from '../ui/date-header.js';
import { toast } from '../ui/toast.js';

initTheme();

window.addEventListener('DOMContentLoaded', async () => {
  mountThemeToggle();
  mountDateHeader('#dateHeader');

  if (!isConfigured()) {
    toast('لم يُضبط اتصال Supabase بعد. عدّل js/config.js بالرابط والمفتاح.', 'warn', 6000);
    return;
  }

  // توجيه تلقائي إن وُجدت جلسة نشطة
  const session = await getSession();
  if (session) {
    const profile = await getProfile();
    if (profile) {
      const dest = homeForRole(profile.role);
      const banner = document.querySelector('#sessionBanner');
      if (banner) {
        banner.classList.remove('hidden');
        banner.querySelector('[data-name]').textContent = profile.name;
        banner.querySelector('[data-go]').href = dest;
      }
    }
  }
});
