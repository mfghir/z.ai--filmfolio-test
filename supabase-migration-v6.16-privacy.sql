-- ============================================================================
-- FilmFolio مهاجرت v6.16 — قفل لیست و حریم خصوصی
-- اجرا: Supabase Dashboard → SQL Editor → Paste کامل → Run
-- (اجرای دوباره هم بی‌خطر است — همهٔ دستورها idempotent)
--
-- چه چیزی اضافه می‌شود:
-- ۱) ستون list_privacy روی profiles — حالت قفل «لیست شخصی» هر کاربر:
--    public (پیش‌فرض) | followers | link | private
-- ۲) سیاست‌های RLS لیست‌های موضوعی برای دو حالت تازه:
--    · link     — مثل public با لینک مستقیم باز است (برای مهمان‌ها هم) ولی
--                 از دایرکتوری‌های عمومی (fetchPublicLists) کنار گذاشته می‌شود
--    · followers— فقط فالوکننده‌ها یا فالوشده‌های صاحب لیست می‌بینند
-- ============================================================================

-- ---------- ۱) حالت قفل لیست شخصی ----------
alter table public.profiles
  add column if not exists list_privacy text not null default 'public';

-- ---------- ۲) خواندن لیست‌های موضوعی: public + link + مالک + هم‌سفر + فالوهای دوطرفه ----------
drop policy if exists "lists_read" on public.lists;
create policy "lists_read" on public.lists for select using (
  visibility in ('public', 'link')
  or auth.uid() = owner
  or exists (
    select 1 from public.list_collaborators c
    where c.list_id = id and c.uid = auth.uid()
  )
  or (
    visibility = 'followers'
    and exists (
      select 1 from public.follows f
      where (f.follower = auth.uid() and f.followee = owner)
         or (f.follower = owner and f.followee = auth.uid())
    )
  )
);

-- عنوان‌های هر لیست هم با همان قاعده دیده می‌شوند
drop policy if exists "list_items_read" on public.list_items;
create policy "list_items_read" on public.list_items for select using (
  exists (
    select 1 from public.lists l
    where l.id = list_id
      and (
        l.visibility in ('public', 'link')
        or l.owner = auth.uid()
        or exists (
          select 1 from public.list_collaborators c
          where c.list_id = l.id and c.uid = auth.uid()
        )
        or (
          l.visibility = 'followers'
          and exists (
            select 1 from public.follows f
            where (f.follower = auth.uid() and f.followee = l.owner)
               or (f.follower = l.owner and f.followee = auth.uid())
          )
        )
      )
  )
);
