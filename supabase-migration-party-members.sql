-- ============================================================================
-- FilmFolio — مهاجرت v6.20: عضویت ماندگار اتاق‌های تماشای گروهی
-- پیش‌نیاز: supabase-migration-party.sql (و v6.3/v6.4). اجرای دوباره بی‌خطر است.
-- چرا: تا حالا عضو اتاق فقط presence لحظه‌ای بود؛ با این جدول «پیوستن» ثبت می‌ماند،
-- تعداد اعضا/وضعیت «پُر» و فهرست اعضا قابل نمایش است و «خروج از اتاق» معنا دارد.
-- ============================================================================

create table if not exists public.watch_members (
  id         bigint generated always as identity primary key,
  room_id    uuid not null references public.watch_rooms(id) on delete cascade,
  uid        uuid not null references auth.users(id) on delete cascade,
  name       text not null default '',
  joined_at  timestamptz not null default now()
);

alter table public.watch_members enable row level security;
create index if not exists watch_members_room_idx on public.watch_members (room_id, joined_at);
-- یک عضو در هر اتاق فقط یک‌بار (پیوستن مجدد = upsert)
create unique index if not exists watch_members_uniq on public.watch_members (room_id, uid);

-- خواندن اعضا برای همهٔ کاربران لاگین‌شده (کد دعوت کلید ورود است)
drop policy if exists "members_read"  on public.watch_members;
create policy "members_read" on public.watch_members for select using (auth.uid() is not null);

-- پیوستن فقط با هویت خود عضو؛ خروج خود عضو یا میزبان اتاق (مدیریت اتاق)
drop policy if exists "members_insert" on public.watch_members;
create policy "members_insert" on public.watch_members for insert
  with check (
    auth.uid() = uid
    and exists (select 1 from public.watch_rooms r where r.id = room_id and r.open = true)
  );
drop policy if exists "members_delete" on public.watch_members;
create policy "members_delete" on public.watch_members for delete
  using (
    auth.uid() = uid
    or exists (select 1 from public.watch_rooms r where r.id = room_id and r.host = auth.uid())
  );

-- Realtime: تغییر عضوها زنده به اتاق می‌رسد (فهرست اعضا بدون رفرش)
do $$
begin
  alter publication supabase_realtime add table public.watch_members;
exception when duplicate_object then null; end $$;

-- پایان مهاجرت v6.20
