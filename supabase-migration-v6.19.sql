-- ============================================================================
-- FilmFolio — مهاجرت v6.19 (تکمیل پنل‌های کاربر و ادمین + سخت‌سازی RBAC)
-- اجرا: Supabase Dashboard → SQL Editor → Paste کامل → Run
-- اجرای دوباره بی‌خطر است (همهٔ دستورها idempotent).
--
-- چه چیزی اضافه می‌شود:
-- ۱) سخت‌سازی امنیتی: trigger جلوگیری از تغییر نقش/وضعیت توسط غیرادمین
--    (تا حالا UI جلویش را می‌گرفت ولی API باز بود!) + قفل «آخرین ادمین»
-- ۲) ستون‌های پروفایل: bio · location · fav_genres · fav_movies · notif_prefs · status
-- ۳) جدول catalog_edits — ویرایش‌های ادمین روی کاتالوگ استاتیک (overlay دیتابیسی)
-- ۴) جدول site_settings — تنظیمات سایت (برگزیدهٔ صفحهٔ اصلی و…)
-- ۵) ستون hidden روی lists + سیاست‌های ادمین برای مدیریت نقد‌ها و لیست‌ها
-- ۶) دسترسی ناظر محتوا به گزارش‌ها در سطح RLS (تا حالا فقط ادمین)
-- ۷) وضعیت تازهٔ گزارش: reviewing («در حال بررسی»)
-- ============================================================================

-- ---------- ۱) توابع کمکی نقش (security definer — برای سیاست‌های RLS) ----------
create or replace function public.fn_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

create or replace function public.fn_is_moderator() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin', 'moderator'));
$$;

-- ---------- ۲) ستون‌های تازهٔ پروفایل ----------
alter table public.profiles
  add column if not exists bio         text,
  add column if not exists location    text,
  add column if not exists fav_genres  jsonb not null default '[]'::jsonb,
  add column if not exists fav_movies  jsonb not null default '[]'::jsonb,
  add column if not exists notif_prefs jsonb not null default '{}'::jsonb,
  add column if not exists status      text not null default 'active';

-- ---------- ۳) قفل نقش/وضعیت در سطح دیتابیس ----------
-- فقط ادمین می‌تواند role یا status را تغییر دهد؛ هر کاربرِ دیگری حتی روی ردیف
-- خودش هم نمی‌تواند (تا حالا سیاست profiles_update این را نمی‌بست).
-- آخرین ادمین فعال هم نمی‌تواند تنزل کند و ادمین تعلیق‌شدنی نیست.
create or replace function public.guard_profile_role() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  changer_role text;
  admin_count  int;
begin
  if new.role is distinct from old.role or new.status is distinct from old.status then
    select p.role into changer_role from public.profiles p where p.id = auth.uid();
    if changer_role is null or changer_role <> 'admin' then
      raise exception 'فقط ادمین سایت می‌تواند نقش یا وضعیت کاربر را تغییر دهد';
    end if;
    -- ادمین نمی‌تواند خودش را تعلیق یا تنزل دهد (از پنل یا API)
    if auth.uid() = old.id and (new.role <> old.role or new.status <> old.status) then
      raise exception 'ادمین نمی‌تواند نقش/وضعیت خودش را از این مسیر تغییر دهد';
    end if;
    if old.role = 'admin' and (new.role <> 'admin' or new.status = 'suspended') then
      select count(*) into admin_count from public.profiles p where p.role = 'admin' and (p.status = 'active' or p.id = old.id);
      if admin_count <= 1 then
        raise exception 'حداقل یک ادمین فعال باید باقی بماند';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.guard_profile_role();

-- ---------- ۴) گزارش تخلف: وضعیت «در حال بررسی» + دسترسی ناظر ----------
alter table public.reports drop constraint if exists reports_status_check;
alter table public.reports
  add constraint reports_status_check
  check (status in ('open', 'reviewing', 'resolved', 'dismissed'));

-- ناظر محتوا هم گزارش‌ها را می‌بیند و رسیدگی می‌کند (spec §۴٫۶)
drop policy if exists "reports_read"   on public.reports;
drop policy if exists "reports_insert" on public.reports;
drop policy if exists "reports_update" on public.reports;
create policy "reports_read"   on public.reports for select using (
  auth.uid() = reporter or public.fn_is_moderator()
);
create policy "reports_insert" on public.reports for insert
  with check (auth.uid() = reporter);
create policy "reports_update" on public.reports for update
  using (public.fn_is_moderator());

-- ---------- ۵) مدیریت نقد و بازخوردها: ادمین/ناظر مخفی یا بازگردانی می‌کند ----------
-- متن نقد هرگز ویرایش نمی‌شود — فقط approved (انتشار) تغییر می‌کند
drop policy if exists "feedback_admin_update" on public.feedback;
create policy "feedback_admin_update" on public.feedback
  for update using (public.fn_is_moderator());

-- ---------- ۶) مدیریت لیست‌ها: ستون hidden + سیاست‌های ادمین ----------
alter table public.lists add column if not exists hidden boolean not null default false;

-- ادمین همهٔ لیست‌ها را برای رسیدگی می‌بیند (spec §۴٫۵ — گردش‌کار مجاز رسیدگی)؛
-- رابط کاربریِ ادمین محتوای لیست خصوصی را ماسک می‌کند
drop policy if exists "lists_admin_read"   on public.lists;
drop policy if exists "lists_admin_update" on public.lists;
create policy "lists_admin_read"   on public.lists for select using (public.fn_is_admin());
create policy "lists_admin_update" on public.lists for update using (public.fn_is_admin());

drop policy if exists "list_items_admin_read" on public.list_items;
create policy "list_items_admin_read" on public.list_items for select using (
  public.fn_is_admin()
  or exists (
    select 1 from public.lists l
    where l.id = list_id and (l.visibility in ('public', 'link') or l.owner = auth.uid())
  )
);

-- ---------- ۷) کاتالوگ: overlay ویرایش‌های ادمین ----------
-- کاتالوگ پایه (۵۷۳ عنوان) در build اپ است؛ ویرایش/افزودن/آرشیو ادمین این‌جا ذخیره
-- می‌شود و در boot روی کاتالوگ اعمال می‌شود (بدون تغییر اسکیمای اصلی)
create table if not exists public.catalog_edits (
  id         text primary key,                     -- همان id عنوان (مثل ko-123) یا admin-xxxx برای جدید
  data       jsonb,                                -- وصلهٔ تغییرها (Partial<Item>) یا آیتم کامل برای جدیدها
  deleted    boolean not null default false,       -- آرشیو: از کاتالوگ نمایشی حذف می‌شود
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.catalog_edits enable row level security;
drop policy if exists "catalog_edits_read"   on public.catalog_edits;
drop policy if exists "catalog_edits_write"  on public.catalog_edits;
create policy "catalog_edits_read"  on public.catalog_edits for select using (true);
create policy "catalog_edits_write" on public.catalog_edits for all
  using (public.fn_is_admin()) with check (public.fn_is_admin());

-- ---------- ۸) تنظیمات سایت (برگزیدهٔ صفحهٔ اصلی و…) ----------
create table if not exists public.site_settings (
  key        text primary key,
  value      jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;
drop policy if exists "site_settings_read"  on public.site_settings;
drop policy if exists "site_settings_write" on public.site_settings;
create policy "site_settings_read"  on public.site_settings for select using (true);
create policy "site_settings_write" on public.site_settings for all
  using (public.fn_is_admin()) with check (public.fn_is_admin());

-- ---------- ۹) نشان خوانده‌نشدهٔ اعلان‌ها: کلید تندتر ----------
create index if not exists notifications_unread_idx on public.notifications (user_id, read, created_at desc);
