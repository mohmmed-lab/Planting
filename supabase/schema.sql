-- ============================================================
-- برنامج التحفيز (Tahfeez App) — مخطط قاعدة البيانات
-- schema.sql : الجداول والعلاقات والفهارس
-- نفّذ هذا الملف أولاً في Supabase SQL Editor.
-- ============================================================

-- امتدادات مطلوبة
create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- 1) الحلقات (circles) — تُنشأ قبل profiles لتفادي دورة المراجع
-- ------------------------------------------------------------
create table if not exists public.circles (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  teacher_id  uuid,                       -- يُربط لاحقاً بمرجع profiles
  created_at  timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 2) الملفات الشخصية (profiles) — تمتد من auth.users
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id                 uuid primary key references auth.users(id) on delete cascade,
  email              text unique,
  name               text not null,
  role               text not null check (role in ('admin','teacher','student')),
  phone              text,
  parent_phone       text,
  id_number          text,
  birth_date         date,
  nationality        text,
  avatar             text,
  total_points       int  not null default 0,
  coins              int  not null default 0,
  honor_badges       int  not null default 0,
  current_rank_name  text not null default 'مبتدئ',
  current_streak     int  not null default 0,
  max_streak         int  not null default 0,
  last_active_date   date,
  circle_id          uuid references public.circles(id) on delete set null,
  is_active          boolean not null default true,
  barcode_token      text unique,
  barcode_active     boolean not null default false,
  barcode_updated_at timestamptz,
  created_at         timestamptz not null default now()
);

-- ربط المعلم بالحلقة (علاقة فريدة: معلم واحد لكل حلقة)
alter table public.circles
  drop constraint if exists circles_teacher_fk;
alter table public.circles
  add constraint circles_teacher_fk
  foreign key (teacher_id) references public.profiles(id) on delete set null;

create unique index if not exists circles_teacher_unique
  on public.circles(teacher_id) where teacher_id is not null;

-- ------------------------------------------------------------
-- 3) بنك المهام (tasks)
-- ------------------------------------------------------------
create table if not exists public.tasks (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  type          text not null check (type in ('core','extra')),
  points_value  int  not null default 0,
  icon_name     text,
  is_negative   boolean not null default false,
  sort_order    int  not null default 0
);

-- ------------------------------------------------------------
-- 4) سجل التقييم اليومي (task_logs)
-- ------------------------------------------------------------
create table if not exists public.task_logs (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.profiles(id) on delete cascade,
  teacher_id  uuid not null references public.profiles(id) on delete cascade,
  task_id     uuid not null references public.tasks(id) on delete cascade,
  status      text not null check (status in ('completed','skipped')),
  date        date not null,
  created_at  timestamptz not null default now()
);
create index if not exists task_logs_student_date on public.task_logs(student_id, date);
create index if not exists task_logs_date on public.task_logs(date);

-- ------------------------------------------------------------
-- 5) الشارات (badges) والشارات المكتسبة (student_badges)
-- ------------------------------------------------------------
create table if not exists public.badges (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  description  text,
  category     text not null default 'general'
               check (category in ('academic','behavior','secret','general')),
  icon_name    text,
  points_req   int  not null default 0,
  is_secret    boolean not null default false
);

create table if not exists public.student_badges (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  badge_id   uuid not null references public.badges(id)  on delete cascade,
  earned_at  timestamptz not null default now(),
  unique (student_id, badge_id)
);

-- ------------------------------------------------------------
-- 6) المتجر (store_items) وسجل الشراء (purchase_logs)
-- ------------------------------------------------------------
create table if not exists public.store_items (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  cost        int  not null default 0,
  icon_name   text,
  stock       int  not null default -1,   -- -1 يعني غير محدود
  is_active   boolean not null default true
);

create table if not exists public.purchase_logs (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.profiles(id)    on delete cascade,
  item_id     uuid not null references public.store_items(id) on delete cascade,
  cost        int  not null,
  status      text not null default 'pending'
              check (status in ('pending','delivered','cancelled')),
  created_at  timestamptz not null default now()
);
create index if not exists purchase_logs_student on public.purchase_logs(student_id);

-- ------------------------------------------------------------
-- 7) الجوائز الفردية (custom_awards)
-- ------------------------------------------------------------
create table if not exists public.custom_awards (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.profiles(id) on delete cascade,
  teacher_id  uuid not null references public.profiles(id) on delete cascade,
  title       text not null,
  points      int  not null default 0,
  created_at  timestamptz not null default now()
);



-- ---- ------------------------------------------------------------
-- 8) الرسائل الداخلية (messages)
-- ------------------------------------------------------------
create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  sender_id   uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  body        text not null,
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists messages_pair on public.messages(sender_id, receiver_id);
create index if not exists messages_receiver on public.messages(receiver_id, is_read);
-- ------------------------------------------------------------
-- 9) جدول الرتب (ranks)----------------------------------------------------------
create table if not exists public.ranks (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  min_points int  not null,
  icon_name  text,
  color      text,
  sort_order int  not null default 0
);

-- ------------------------------------------------------------
-- 10) الإعدادات العامة (settings) — سجل واحد بمفتاح/قيمة JSON
-- ------------------------------------------------------------
create table if not exists public.settings (
  key        text primary key,
  value      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- إتاحة Realtime على الرسائل (تُفعّل أيضاً من لوحة Supabase)
-- ------------------------------------------------------------
alter publication supabase_realtime add table public.messages;

-- ============================================================
-- نهاية schema.sql
-- ============================================================
