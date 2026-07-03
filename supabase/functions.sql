-- ============================================================
-- برنامج التحفيز (Tahfeez App) — دوال قاعدة البيانات (RPC)
-- functions.sql : نفّذ بعد schema.sql وقبل policies.sql
-- ============================================================

-- ------------------------------------------------------------
-- get_rank(points) : تُرجع اسم الرتبة حسب جدول ranks
-- ------------------------------------------------------------
create or replace function public.get_rank(p_points int)
returns text
language sql
stable
as $$
  select name
  from public.ranks
  where min_points <= p_points
  order by min_points desc
  limit 1;
$$;

-- ------------------------------------------------------------
-- is_admin() / is_teacher_or_admin() : دوال مساعدة للصلاحيات
-- ------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_teacher_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('teacher','admin')
  );
$$;

-- ------------------------------------------------------------
-- login_by_barcode(token) : دخول الطالب عبر توكين البطاقة
-- تُرجع بيانات الطالب المختصرة إن كان التوكين نشطاً
-- ------------------------------------------------------------
create or replace function public.login_by_barcode(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v jsonb;
begin
  select jsonb_build_object(
           'id', id, 'name', name, 'circle_id', circle_id,
           'total_points', total_points, 'current_rank_name', current_rank_name
         )
    into v
  from public.profiles
  where barcode_token = p_token
    and barcode_active = true
    and role = 'student'
    and is_active = true;

  if v is null then
    raise exception 'بطاقة غير صالحة أو غير مفعّلة';
  end if;

  return v;
end;
$$;

-- ------------------------------------------------------------
-- submit_grading(date, gradings) : اعتماد التقييم اليومي
-- يحسب النقاط والجزاءات والاستمرارية والرتبة داخل معاملة واحدة
-- ------------------------------------------------------------
create or replace function public.submit_grading(p_date date, p_gradings jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  g          jsonb;
  v_student  uuid;
  v_task     uuid;
  v_status   text;
  v_points   int;
  v_delta    int;
  v_all_core int;
  v_done_core int;
  v_new_streak int;
  v_last     date;
  v_count    int := 0;
begin
  -- التأكد أن المستدعي معلم أو مشرف
  if not public.is_teacher_or_admin() then
    raise exception 'غير مصرّح';
  end if;

  for g in select * from jsonb_array_elements(p_gradings) loop
    v_student := (g->>'student_id')::uuid;
    v_delta   := 0;

    -- حذف سجلات اليوم القديمة للطالب (إعادة اعتماد آمنة)
    delete from public.task_logs
    where student_id = v_student and date = p_date;

    -- إدراج السجلات وحساب فرق النقاط
    for v_task, v_status in
      select key::uuid, value::text
      from jsonb_each_text(g->'tasks')
    loop
      select points_value into v_points from public.tasks where id = v_task;

      insert into public.task_logs(student_id, teacher_id, task_id, status, date)
      values (v_student, auth.uid(), v_task, v_status, p_date);

      if v_status = 'completed' then
        v_delta := v_delta + coalesce(v_points, 0);
      elsif v_status = 'skipped'
            and exists (
              select 1 from public.tasks t
              where t.id = v_task and t.is_negative = true
            ) then
        v_delta := v_delta - 5;
      end if;
    end loop;

    -- إضافة الجوائز الفردية لليوم (إن وُجدت) ضمن payload
    if g ? 'award' and (g->'award') is not null and (g->>'award') <> '' then
      insert into public.custom_awards(student_id, teacher_id, title, points)
      values (
        v_student, auth.uid(),
        coalesce(g->'award'->>'title', 'جائزة'),
        coalesce((g->'award'->>'points')::int, 0)
      );
      v_delta := v_delta + coalesce((g->'award'->>'points')::int, 0);
    end if;

    -- حساب الاستمرارية: هل أُكملت كل المهام الأساسية الإيجابية؟
    select count(*) into v_all_core
    from public.tasks where type = 'core' and is_negative = false;

    select count(*) into v_done_core
    from public.task_logs tl
    join public.tasks t on t.id = tl.task_id
    where tl.student_id = v_student and tl.date = p_date
      and tl.status = 'completed'
      and t.type = 'core' and t.is_negative = false;

    select current_streak, last_active_date
      into v_new_streak, v_last
    from public.profiles where id = v_student;

    if v_all_core > 0 and v_done_core = v_all_core then
      if v_last = p_date - 1 then
        v_new_streak := v_new_streak + 1;
      elsif v_last is distinct from p_date then
        v_new_streak := 1;
      end if;
    else
      v_new_streak := 0;
    end if;

    -- تحديث ملف الطالب (نقاط، عملات، رتبة، استمرارية)
    update public.profiles set
      total_points      = greatest(0, total_points + v_delta),
      coins             = greatest(0, coins + greatest(0, v_delta)),
      current_rank_name = public.get_rank(greatest(0, total_points + v_delta)),
      current_streak    = v_new_streak,
      max_streak        = greatest(max_streak, v_new_streak),
      last_active_date  = p_date
    where id = v_student;

    v_count := v_count + 1;
  end loop;

  return jsonb_build_object('ok', true, 'graded', v_count);
end;
$$;

-- ------------------------------------------------------------
-- purchase_item(item_id) : شراء عنصر من المتجر بالعملات
-- ------------------------------------------------------------
create or replace function public.purchase_item(p_item uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cost  int;
  v_stock int;
  v_coins int;
  v_uid   uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'يجب تسجيل الدخول';
  end if;

  select cost, stock into v_cost, v_stock
  from public.store_items
  where id = p_item and is_active = true;

  if v_cost is null then
    raise exception 'العنصر غير متاح';
  end if;

  if v_stock = 0 then
    raise exception 'نفدت الكمية';
  end if;

  select coins into v_coins from public.profiles where id = v_uid;

  if v_coins < v_cost then
    raise exception 'رصيد العملات غير كافٍ';
  end if;

  -- خصم العملات فقط دون المساس بنقاط الخبرة أو الرتبة
  update public.profiles set coins = coins - v_cost where id = v_uid;

  if v_stock > 0 then
    update public.store_items set stock = stock - 1 where id = p_item;
  end if;

  insert into public.purchase_logs(student_id, item_id, cost, status)
  values (v_uid, p_item, v_cost, 'pending');

  return jsonb_build_object('ok', true, 'remaining_coins', v_coins - v_cost);
end;
$$;

-- ------------------------------------------------------------
-- create_managed_user(...) : إنشاء ملف عضو بعد إنشاء حساب Auth
-- تُستدعى من واجهة المشرف بعد signUp. المشرف فقط.
-- ------------------------------------------------------------
create or replace function public.create_profile_row(
  p_id uuid, p_email text, p_name text, p_role text,
  p_phone text default null, p_parent_phone text default null,
  p_circle_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'غير مصرّح — المشرف فقط';
  end if;

  insert into public.profiles(id, email, name, role, phone, parent_phone, circle_id)
  values (p_id, p_email, p_name, p_role, p_phone, p_parent_phone, p_circle_id)
  on conflict (id) do update
    set name = excluded.name, role = excluded.role,
        phone = excluded.phone, parent_phone = excluded.parent_phone,
        circle_id = excluded.circle_id;

  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================
-- نهاية functions.sql
-- ============================================================
