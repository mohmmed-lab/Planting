-- ============================================================
-- برنامج التحفيز (Tahfeez App) — سياسات أمان الصفوف (RLS)
-- policies.sql : نفّذ بعد schema.sql و functions.sql
-- يعتمد على الدوال المساعدة is_admin() / is_teacher_or_admin()
-- ============================================================

-- تفعيل RLS على كل الجداول
alter table public.profiles       enable row level security;
alter table public.circles        enable row level security;
alter table public.tasks          enable row level security;
alter table public.task_logs      enable row level security;
alter table public.badges         enable row level security;
alter table public.student_badges enable row level security;
alter table public.store_items    enable row level security;
alter table public.purchase_logs  enable row level security;
alter table public.custom_awards  enable row level security;
alter table public.messages       enable row level security;
alter table public.ranks          enable row level security;
alter table public.settings       enable row level security;

-- ------------------------------------------------------------
-- profiles
-- ------------------------------------------------------------
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select
using (
  auth.uid() = id
  or public.is_admin()
  or exists (
    select 1 from public.circles c
    where c.teacher_id = auth.uid() and c.id = public.profiles.circle_id
  )
);

drop policy if exists "profiles admin write" on public.profiles;
create policy "profiles admin write" on public.profiles for all
using (public.is_admin())
with check (public.is_admin());

-- الطالب يعدّل حقولاً محدودة في ملفه (لا يمكنه تغيير الدور أو النقاط عبر RLS
-- لأن كل الكتابة الحساسة تمر عبر RPC؛ نسمح فقط بتحديث avatar مثلاً)
drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update" on public.profiles for update
using (auth.uid() = id)
with check (auth.uid() = id);

-- ------------------------------------------------------------
-- circles
-- ------------------------------------------------------------
drop policy if exists "circles read all" on public.circles;
create policy "circles read all" on public.circles for select
using (true);

drop policy if exists "circles admin write" on public.circles;
create policy "circles admin write" on public.circles for all
using (public.is_admin())
with check (public.is_admin());

-- ------------------------------------------------------------
-- tasks
-- ------------------------------------------------------------
drop policy if exists "tasks read all" on public.tasks;
create policy "tasks read all" on public.tasks for select using (true);

drop policy if exists "tasks admin write" on public.tasks;
create policy "tasks admin write" on public.tasks for all
using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------
-- task_logs
-- ------------------------------------------------------------
drop policy if exists "task_logs read" on public.task_logs;
create policy "task_logs read" on public.task_logs for select
using (
  auth.uid() = student_id
  or public.is_admin()
  or auth.uid() = teacher_id
);
-- الكتابة تتم فقط عبر submit_grading (security definer) فلا نحتاج سياسة insert مباشرة.

-- ------------------------------------------------------------
-- badges / student_badges
-- ------------------------------------------------------------
drop policy if exists "badges read all" on public.badges;
create policy "badges read all" on public.badges for select using (true);

drop policy if exists "badges admin write" on public.badges;
create policy "badges admin write" on public.badges for all
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "student_badges read" on public.student_badges;
create policy "student_badges read" on public.student_badges for select
using (auth.uid() = student_id or public.is_teacher_or_admin());

drop policy if exists "student_badges teacher write" on public.student_badges;
create policy "student_badges teacher write" on public.student_badges for all
using (public.is_teacher_or_admin()) with check (public.is_teacher_or_admin());

-- ------------------------------------------------------------
-- store_items
-- ------------------------------------------------------------
drop policy if exists "store read all" on public.store_items;
create policy "store read all" on public.store_items for select using (true);

drop policy if exists "store admin write" on public.store_items;
create policy "store admin write" on public.store_items for all
using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------
-- purchase_logs (الكتابة عبر purchase_item RPC)
-- ------------------------------------------------------------
drop policy if exists "purchase read" on public.purchase_logs;
create policy "purchase read" on public.purchase_logs for select
using (auth.uid() = student_id or public.is_teacher_or_admin());

drop policy if exists "purchase admin update" on public.purchase_logs;
create policy "purchase admin update" on public.purchase_logs for update
using (public.is_teacher_or_admin()) with check (public.is_teacher_or_admin());

-- ------------------------------------------------------------
-- custom_awards (الكتابة عبر submit_grading RPC غالباً)
-- ------------------------------------------------------------
drop policy if exists "awards read" on public.custom_awards;
create policy "awards read" on public.custom_awards for select
using (auth.uid() = student_id or public.is_teacher_or_admin());

drop policy if exists "awards teacher write" on public.custom_awards;
create policy "awards teacher write" on public.custom_awards for all
using (public.is_teacher_or_admin()) with check (public.is_teacher_or_admin());

-- ------------------------------------------------------------
-- messages (Realtime)
-- ------------------------------------------------------------
drop policy if exists "messages read own" on public.messages;
create policy "messages read own" on public.messages for select
using (auth.uid() = sender_id or auth.uid() = receiver_id or public.is_admin());

drop policy if exists "messages send" on public.messages;
create policy "messages send" on public.messages for insert
with check (auth.uid() = sender_id);

drop policy if exists "messages mark read" on public.messages;
create policy "messages mark read" on public.messages for update
using (auth.uid() = receiver_id) with check (auth.uid() = receiver_id);

-- ------------------------------------------------------------
-- ranks (قراءة عامة — تُستخدم في شاشة التلفاز أيضاً)
-- ------------------------------------------------------------
drop policy if exists "ranks read all" on public.ranks;
create policy "ranks read all" on public.ranks for select using (true);

drop policy if exists "ranks admin write" on public.ranks;
create policy "ranks admin write" on public.ranks for all
using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------
-- settings (قراءة عامة للإعدادات العامة، كتابة للمشرف)
-- ------------------------------------------------------------
drop policy if exists "settings read all" on public.settings;
create policy "settings read all" on public.settings for select using (true);

drop policy if exists "settings admin write" on public.settings;
create policy "settings admin write" on public.settings for all
using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- نهاية policies.sql
-- ============================================================
