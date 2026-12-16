-- ============================================================================
-- FilmFolio — مهاجرت نسخهٔ ۶٫۲-alpha (فاز ۳ بازسازی)
-- نقش «ناظر محتوا» (moderator) + اجازهٔ مدیریت نقش‌ها برای ادمین
-- اجرای دوباره بی‌خطر است (drop policy if exists / if not exists).
-- پیش‌نیاز: اجرای supabase-migration-v6.0.sql (فاز ۱ و ۲)
-- ============================================================================

-- ۱) نقش‌های مجاز در پروفایل: user / moderator / admin
--    (محدودیت جدید؛ مقادیر فعلی همه user یا admin هستند و رد نمی‌شوند)
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('user', 'moderator', 'admin'));

-- ۲) تغییر نقش دیگران فقط با ادمین — خود کاربر همچنان فقط پروفایل خودش را ویرایش می‌کند
drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update" on public.profiles for update
  using (
    auth.uid() = id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  )
  with check (
    auth.uid() = id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

-- ۳) گزارش‌ها: خواندن و رسیدگی = ادمین یا ناظر محتوا (ثبت گزارش مثل قبل برای همهٔ اعضا)
drop policy if exists "reports_read" on public.reports;
create policy "reports_read" on public.reports for select using (
  auth.uid() = reporter
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('admin', 'moderator')
  )
);

drop policy if exists "reports_update" on public.reports;
create policy "reports_update" on public.reports for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('admin', 'moderator')
    )
  );

-- پایان — نقش اولین کاربرِ سایت همچنان admin است (تریگر ثبت‌نام + ensureProfile)
