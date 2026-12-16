-- ============================================================================
-- FilmFolio — مهاجرت نسخهٔ ۶٫۳-alpha (فاز ۴ بازسازی)
-- سبد تماشای مشترک (list_collaborators) + Realtime برای اعلان‌ها
-- اجرای دوباره بی‌خطر است. پیش‌نیاز: supabase-migration-v6.0.sql و v6.1.sql
-- ============================================================================

-- ۱) جدول هم‌سفرهای لیست — «سبد تماشای مشترک»: صاحب لیست، اعضا را دعوت می‌کند
--    تا مثل خودش عنوان اضافه/حذف و ترتیب را عوض کنند
create table if not exists public.list_collaborators (
  list_id  uuid not null references public.lists(id) on delete cascade,
  uid      uuid not null references auth.users(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (list_id, uid)
);
alter table public.list_collaborators enable row level security;
create index if not exists list_collab_uid_idx  on public.list_collaborators (uid);
create index if not exists list_collab_list_idx on public.list_collaborators (list_id);

-- خواندن: صاحبِ لیست، خودِ هم‌سفر، یا هرکسی که لیستِ عمومی را می‌بیند (برای نمایش کارت‌ها)
drop policy if exists "list_collab_read" on public.list_collaborators;
create policy "list_collab_read" on public.list_collaborators for select using (
  uid = auth.uid()
  or exists (
    select 1 from public.lists l
    where l.id = list_id and (l.owner = auth.uid() or l.visibility = 'public')
  )
);

-- افزودن/حذف هم‌سفر: فقط صاحب لیست
drop policy if exists "list_collab_write" on public.list_collaborators;
create policy "list_collab_write" on public.list_collaborators for all
  using (
    exists (select 1 from public.lists l where l.id = list_id and l.owner = auth.uid())
  )
  with check (
    exists (select 1 from public.lists l where l.id = list_id and l.owner = auth.uid())
  );

-- ۲) لیست خصوصیِ مشترک: هم‌سفرها باید لیستِ والد را هم ببینند
drop policy if exists "lists_read" on public.lists;
create policy "lists_read" on public.lists for select using (
  visibility = 'public'
  or auth.uid() = owner
  or exists (
    select 1 from public.list_collaborators c
    where c.list_id = id and c.uid = auth.uid()
  )
);

-- ۳) عنوان‌های لیست: خواندن و نوشتن برای صاحب «یا هم‌سفرها»
drop policy if exists "list_items_read" on public.list_items;
create policy "list_items_read" on public.list_items for select using (
  exists (
    select 1 from public.lists l
    where l.id = list_id
      and (
        l.visibility = 'public'
        or l.owner = auth.uid()
        or exists (select 1 from public.list_collaborators c where c.list_id = l.id and c.uid = auth.uid())
      )
  )
);
drop policy if exists "list_items_write" on public.list_items;
create policy "list_items_write" on public.list_items for all
  using (
    exists (
      select 1 from public.lists l
      where l.id = list_id
        and (
          l.owner = auth.uid()
          or exists (select 1 from public.list_collaborators c where c.list_id = l.id and c.uid = auth.uid())
        )
    )
  )
  with check (
    exists (
      select 1 from public.lists l
      where l.id = list_id
        and (
          l.owner = auth.uid()
          or exists (select 1 from public.list_collaborators c where c.list_id = l.id and c.uid = auth.uid())
        )
    )
  );

-- ۴) Realtime اعلان‌ها — جدول notifications به پابلیکیشن realtime اضافه می‌شود
--    تا INSERTهای اعلان بلافاصله به مرورگر کاربر برسند (توست زنده)
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object then null; -- از قبل اضافه شده
end $$;

-- تنظیمات پروژهٔ Supabase → Database → Replication → «notifications» باید فعال باشد؛
-- این دستور همان کار را انجام می‌دهد. پایان مهاجرت v6.2
