-- ============================================================================
-- FilmFolio — مهاجرت نسخهٔ ۶٫۴-alpha (فاز ۵ بازسازی)
-- اتاق‌های «تماشای گروهی» (watch_rooms + watch_messages) + Realtime برای آن‌ها
-- اجرای دوباره بی‌خطر است. پیش‌نیاز: supabase-migration-v6.0.sql تا v6.2.sql
-- ============================================================================

-- ۱) اتاق تماشا — صاحب اتاق (host) با کد دعوت؛ فیلم جاری اتاق روی ردیف ذخیره می‌شود
create table if not exists public.watch_rooms (
  id           uuid primary key default gen_random_uuid(),
  code         text unique not null,
  host         uuid not null references auth.users(id) on delete cascade,
  host_name    text not null default '',
  movie_id     text not null default '',
  movie_title  text not null default '',
  movie_poster text,
  movie_year   int,
  open         boolean not null default true,
  created_at   timestamptz not null default now()
);

-- ۲) پیام‌های چت اتاق — هر عضو لاگین‌شده می‌تواند بنویسد
create table if not exists public.watch_messages (
  id         bigint generated always as identity primary key,
  room_id    uuid not null references public.watch_rooms(id) on delete cascade,
  uid        uuid not null references auth.users(id) on delete cascade,
  name       text not null default '',
  text       text not null check (char_length(text) between 1 and 300),
  created_at timestamptz not null default now()
);

alter table public.watch_rooms    enable row level security;
alter table public.watch_messages enable row level security;
create index if not exists watch_messages_room_idx on public.watch_messages (room_id, created_at);
create index if not exists watch_rooms_host_idx    on public.watch_rooms (host);

-- اتاق‌ها: خواندن برای هر کاربر لاگین‌شده (کد دعوت خودش کلید ورود است)؛
-- نوشتن فقط صاحب اتاق — تعویض فیلم و بستن اتاق
drop policy if exists "rooms_read"  on public.watch_rooms;
drop policy if exists "rooms_write" on public.watch_rooms;
create policy "rooms_read" on public.watch_rooms for select using (auth.uid() is not null);
create policy "rooms_write" on public.watch_rooms for all
  using (auth.uid() = host) with check (auth.uid() = host);

-- پیام‌ها: خواندن برای همهٔ اعضای لاگین‌شده؛ ثبت فقط با هویت خود فرستنده
drop policy if exists "messages_read"  on public.watch_messages;
drop policy if exists "messages_write" on public.watch_messages;
create policy "messages_read" on public.watch_messages for select using (auth.uid() is not null);
create policy "messages_write" on public.watch_messages for all
  using (auth.uid() = uid) with check (auth.uid() = uid);

-- ۳) Realtime برای اتاق‌ها — INSERT پیام و UPDATE اتاق (تعویض فیلم/بستن) زنده می‌رسد
do $$
begin
  alter publication supabase_realtime add table public.watch_messages;
exception when duplicate_object then null; end $$;
do $$
begin
  alter publication supabase_realtime add table public.watch_rooms;
exception when duplicate_object then null; end $$;

-- پایان مهاجرت v6.3
