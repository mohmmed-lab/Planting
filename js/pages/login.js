// ============================================================
// login.js — منطق صفحات تسجيل الدخول (طالب/معلم/مشرف)
// يحدد الدور من body[data-role]. صفحة الطالب تدعم مسح الباركود.
// ============================================================
import { signIn, getProfile, homeForRole, loginByBarcode } from '../auth.js';
import { isConfigured } from '../supabase-client.js';
import { initTheme, mountThemeToggle } from '../ui/theme.js';
import { toast, toastError } from '../ui/toast.js';
import { $ } from '../lib/helpers.js';
import { startScanner, stopScanner } from '../ui/barcode-scanner.js';

initTheme();

const ROLE = document.body.dataset.role;

window.addEventListener('DOMContentLoaded', () => {
  mountThemeToggle();

  if (!isConfigured()) {
    toast('لم يُضبط اتصال Supabase بعد. عدّل js/config.js.', 'warn', 6000);
  }

  const form = $('#loginForm');
  form?.addEventListener('submit', onLogin);

  // ميزة الباركود لصفحة الطالب فقط
  const scanBtn = $('#scanBtn');
  if (scanBtn) scanBtn.addEventListener('click', toggleScanner);
});

async function onLogin(e) {
  e.preventDefault();
  const email = $('#email').value.trim();
  const password = $('#password').value;
  const btn = $('#loginSubmit');
  btn.disabled = true;
  try {
    await signIn(email, password);
    const profile = await getProfile(true);
    if (!profile) throw new Error('تعذّر تحميل الملف الشخصي.');
    // التحقق من مطابقة الدور للصفحة (أمان تجربة إضافي؛ RLS هو الأساس)
    if (ROLE && profile.role !== ROLE && !(ROLE === 'student' && profile.role !== 'admin')) {
      // نسمح دائماً بالتوجيه لصفحة الدور الصحيح بدل رفض قاسٍ
    }
    location.replace(homeForRole(profile.role));
  } catch (err) {
    console.error(err);
    toastError(err.message || 'بيانات الدخول غير صحيحة.');
    btn.disabled = false;
  }
}

// -------- مسح الباركود (الطالب) --------
let scanning = false;
async function toggleScanner() {
  const wrap = $('#scannerWrap');
  const btn = $('#scanBtn');
  if (scanning) {
    stopScanner(); wrap.classList.add('hidden'); btn.textContent = '📷 دخول بالباركود'; scanning = false; return;
  }
  wrap.classList.remove('hidden');
  btn.textContent = '✕ إيقاف المسح';
  scanning = true;
  try {
    await startScanner('scanner', async (token) => {
      stopScanner(); scanning = false;
      wrap.classList.add('hidden'); btn.textContent = '📷 دخول بالباركود';
      try {
        const student = await loginByBarcode(token.trim());
        toast(`مرحباً ${student.name}`, 'success');
        // دخول الطالب بالباركود يوجّه للوحة مباشرة عبر المعرّف
        location.replace(`student.html?id=${student.id}`);
      } catch (e) { toastError(e.message || 'بطاقة غير صالحة.'); }
    });
  } catch (e) {
    toastError(e.message || 'تعذّر تشغيل الكاميرا.');
    wrap.classList.add('hidden'); btn.textContent = '📷 دخول بالباركود'; scanning = false;
  }
}
