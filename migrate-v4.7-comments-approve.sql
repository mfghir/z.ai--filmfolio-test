-- ============================================================================
-- FilmFolio — مهاجرت v4.7: تأیید کامنت‌ها توسط صاحب لیست
-- اگر دیتابیس را قبلاً با supabase-setup.sql ساخته‌ای، فقط همین فایل را در
-- SQL Editor پنل Supabase اجرا کن (فقط یک‌بار؛ روی داده‌های فعلی بی‌خطر است).
-- ============================================================================

-- ۱) وضعیت انتشار کامنت:
--    false = در انتظار تأیید صاحب لیست · true = منتشرشده زیر فیلم
alter table public.feedback add column if not exists approved boolean not null default false;

-- ۲) کامنت‌هایی که تا الان ثبت شده‌اند، منتشرشده در نظر گرفته شوند تا چیزی ناپدید نشود
update public.feedback set approved = true where approved = false;

-- ۳) صاحب لیست اجازهٔ تأیید (update) کامنت‌های روی فیلم‌های خودش را دارد
drop policy if exists "feedback_owner_update" on public.feedback;
create policy "feedback_owner_update" on public.feedback
  for update using (auth.uid() = movie_uid);

-- ۴) صاحب لیست اجازهٔ حذف کامل بازخورد آزاردهنده روی فیلم‌های خودش را دارد
drop policy if exists "feedback_owner_delete" on public.feedback;
create policy "feedback_owner_delete" on public.feedback
  for delete using (auth.uid() = movie_uid);
