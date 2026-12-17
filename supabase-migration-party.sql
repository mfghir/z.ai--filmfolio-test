-- ============================================================================
-- FilmFolio — راه‌اندازی یکپارچهٔ «تماشای گروهی» (ترکیب مهاجرت‌های v6.3 + v6.4)
-- اتاق‌ها + چت + تایمر همگام + ری‌اکشن + Realtime — در یک اجرا
-- اجرای دوباره بی‌خطر است (idempotent). پیش‌نیاز: مهاجرت‌های v6.0 تا v6.2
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

-- ۳) تایمر همگام تماشا — وضعیت روی ردیف اتاق؛ همه از started_at مشترک می‌شمارند
alter table public.watch_rooms add column if not exists watch_state text not null default 'idle';       -- idle | running | paused | scheduled
alter table public.watch_rooms add column if not exists watch_started_at timestamptz;                   -- مبنای شمارش
alter table public.watch_rooms add column if not exists watch_elapsed_sec int not null default 0;       -- ثانیهٔ انباشته (مکث‌ها)

-- ۴) ری‌اکشن روی پیام‌ها — هر (پیام، عضو، ایموجی) فقط یک‌بار
create table if not exists public.watch_reactions (
  id         bigint generated always as identity primary key,
  message_id bigint not null references public.watch_messages(id) on delete cascade,
  room_id    uuid not null references public.watch_rooms(id) on delete cascade,
  uid        uuid not null references auth.users(id) on delete cascade,
  emoji      text not null,
  created_at timestamptz not null default now()
);

alter table public.watch_reactions enable row level security;
-- برای اینکه رویداد DELETE واقعتایم ستون‌های message_id/emoji/uid را هم بیاورد
alter table public.watch_reactions replica identity full;
create index if not exists watch_reactions_msg_idx  on public.watch_reactions (message_id);
create unique index if not exists watch_reactions_uniq on public.watch_reactions (message_id, uid, emoji);

drop policy if exists "reactions_read"  on public.watch_reactions;
drop policy if exists "reactions_write" on public.watch_reactions;
create policy "reactions_read" on public.watch_reactions for select using (auth.uid() is not null);
create policy "reactions_write" on public.watch_reactions for all
  using (auth.uid() = uid) with check (auth.uid() = uid);

-- ۵) Realtime — پیام، تغییر اتاق و ری‌اکشن زنده می‌رسند
-- (اگر جدول قبلاً عضو publication باشد duplicate_object و اگر publication نباشد undefined_object — هر دو بی‌اهمیت)
do $$
begin
  alter publication supabase_realtime add table public.watch_messages;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$
begin
  alter publication supabase_realtime add table public.watch_rooms;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$
begin
  alter publication supabase_realtime add table public.watch_reactions;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- ۶) تأیید پایان — این SELECT باید یک ردیف برگرداند
select 'party-setup OK ✓' as result,
       (to_regclass('public.watch_rooms')    is not null) as watch_rooms,
       (to_regclass('public.watch_messages') is not null) as watch_messages,
       (to_regclass('public.watch_reactions') is not null) as watch_reactions;
