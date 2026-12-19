-- ============================================================================
-- FilmFolio — مهاجرت v6.14 (فاز ۱۵): باکت پوسترها + سیاست‌های Storage
-- یک‌بار در داشبورد Supabase → SQL Editor → Run شود.
--
-- معماری ذخیرهٔ پوسترها:
--   · کاتالوگ اصلی (۲۳۸ پوستر + بندانگشتی‌ها) با tools/upload-posters.mjs
--     زیر  media/posters/  می‌رود (کلید service_role → سیاست‌ها را دور می‌زند).
--   · پوسترِ هر کاربر (آپلود/پیست در «افزودن عنوان») زیر  media/user-posters/<uid>/
--     ذخیره می‌شود و فقط URL عمومی‌اش در user_data آن کاربر می‌ماند.
--   · در دیتابیس هیچ فایل تصویری ذخیره نمی‌شود — فقط متنِ نشانی.
-- ============================================================================

-- ۱) باکت public «media» — اگر اسکریپت آپلود ساخته باشد، تنظیماتش تضمین می‌شود
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

-- ۲) خواندن عمومی — پوسترها با URL عمومی (object/public/…) سرو می‌شوند
drop policy if exists "media public read" on storage.objects;
create policy "media public read" on storage.objects
  for select using (bucket_id = 'media');

-- ۳) آپلود: هر عضوِ لاگین‌شده فقط زیر پوشهٔ خودش در user-posters/<uid>/
drop policy if exists "auth upload own poster" on storage.objects;
create policy "auth upload own poster" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = 'user-posters'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

-- ۴) ویرایش/حذف هم فقط فایل‌های خودش
drop policy if exists "owner update poster" on storage.objects;
create policy "owner update poster" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = 'user-posters'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

drop policy if exists "owner delete poster" on storage.objects;
create policy "owner delete poster" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = 'user-posters'
    and (storage.foldername(name))[2] = auth.uid()::text
  );
