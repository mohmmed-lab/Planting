-- ============================================================
-- برنامج التحفيز (Tahfeez App) — بيانات تشغيلية أولية حقيقية فقط
-- seed.sql : نفّذ أخيراً. لا يحتوي أي بيانات طلاب/معلمين وهمية.
-- يُنشئ فقط: جدول الرتب، بنك المهام، عناصر المتجر، الشارات، الإعدادات.
-- حساب المشرف الأول يُنشأ من لوحة Authentication (انظر README).
-- ============================================================

-- ------------------------------------------------------------
-- الرتب الستة (حدود النقاط قابلة للتعديل من لوحة المشرف)
-- ------------------------------------------------------------
insert into public.ranks (name, min_points, icon_name, color, sort_order) values
  ('مبتدئ',       0,    'seedling',  '#7c8794', 1),
  ('مجتهد',       200,  'sparkles',  '#2dd4bf', 2),
  ('فارس',        600,  'shield',    '#38bdf8', 3),
  ('فارس ذهبي',   1200, 'award',     '#f6c453', 4),
  ('فخر الحلقة',  2200, 'crown',     '#c084fc', 5),
  ('أسطورة الحلقة',3600,'flame',     '#fb7185', 6)
on conflict (name) do nothing;

-- ------------------------------------------------------------
-- بنك المهام الأساسية والإضافية
-- ------------------------------------------------------------
insert into public.tasks (title, type, points_value, icon_name, is_negative, sort_order) values
  ('الحفظ',       'core',  10, 'book-open',    false, 1),
  ('المراجعة',    'core',  10, 'rotate-ccw',   false, 2),
  ('الحضور',      'core',  5,  'user-check',   true,  3),
  ('الانضباط',    'core',  5,  'shield-check', true,  4),
  ('إحضار المصحف','core',  5,  'book',         false, 5),
  ('مشاركة متميزة','extra', 15, 'star',         false, 6),
  ('مساعدة زميل', 'extra', 10, 'users',        false, 7),
  ('تلاوة أمام الحلقة','extra',20,'mic',        false, 8)
on conflict do nothing;

-- ------------------------------------------------------------
-- عناصر المتجر (تُدفع بالعملات فقط)
-- ------------------------------------------------------------
insert into public.store_items (title, description, cost, icon_name, stock, is_active) values
  ('تجميد الاستمرارية','يحمي عدّاد الاستمرارية ليوم غياب واحد', 150, 'snowflake', -1, true),
  ('جائزة عينية صغيرة','قلم أو دفتر مميز يُسلّم في الحلقة',      300, 'gift',      -1, true),
  ('شهادة تقدير مطبوعة','شهادة باسم الطالب موقّعة من المشرف',    500, 'scroll',    -1, true),
  ('اختيار نشيد الحلقة','يختار الطالب نشيد بداية الحصة',         200, 'music',     -1, true),
  ('مقعد الصدارة','الجلوس في المقعد الأمامي لأسبوع',            250, 'armchair',  -1, true)
on conflict do nothing;

-- ------------------------------------------------------------
-- الشارات (Badges)
-- ------------------------------------------------------------
insert into public.badges (name, description, category, icon_name, points_req, is_secret) values
  ('أول خطوة','أكملت أول يوم تقييم كامل',           'academic', 'footprints', 10,   false),
  ('حافظ مثابر','بلغت 500 نقطة خبرة',               'academic', 'book-open',  500,  false),
  ('نجم المراجعة','بلغت 1000 نقطة خبرة',            'academic', 'star',       1000, false),
  ('ملتزم الحضور','حضور متواصل 7 أيام',             'behavior', 'calendar',   0,    false),
  ('أسبوع ذهبي','استمرارية 7 أيام كاملة',           'behavior', 'flame',      0,    false),
  ('كنز خفيّ','شارة سرية تُكشف بمفاجأة من المعلم',   'secret',   'sparkles',   0,    true)
on conflict do nothing;

-- ------------------------------------------------------------
-- الإعدادات العامة
-- ------------------------------------------------------------
insert into public.settings (key, value) values
  ('general', jsonb_build_object(
      'app_name', 'برنامج التحفيز',
      'center_name', 'مركز تحفيظ القرآن الكريم',
      'coin_per_point', 1
  )),
  ('calendar', jsonb_build_object(
      'holidays', '[]'::jsonb,
      'weekend', jsonb_build_array(5,6)   -- الجمعة والسبت
  )),
  ('prayer', jsonb_build_object(
      'latitude', 21.3891, 'longitude', 39.8579,   -- مكة المكرمة (افتراضي)
      'method', 'UmmAlQura', 'timezone', 3
  )),
  ('tv', jsonb_build_object(
      'rotate_seconds', 12, 'show_prayer', true, 'top_limit', 10
  ))
on conflict (key) do nothing;

-- ============================================================
-- نهاية seed.sql — لا مستخدمين وهميين. أنشئ المشرف من لوحة Auth.
-- ============================================================
