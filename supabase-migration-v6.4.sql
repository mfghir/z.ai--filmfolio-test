-- ============================================================================
-- FilmFolio — مهاجرت نسخهٔ ۶٫۵-alpha (فاز ۶ بازسازی)
-- ۱) تایمر همگام تماشا روی اتاق  ۲) جدول ری‌اکشن پیام‌های چت + Realtime آن
-- اجرای دوباره بی‌خطر است. پیش‌نیاز: supabase-migration-v6.3.sql
-- ============================================================================

-- ۱) تایمر همگام تماشا — وضعیت روی ردیف اتاق ذخیره می‌شود؛ همه از started_at مشترک می‌شمارند
alter table public.watch_rooms add column if not exists watch_state text not null default 'idle';       -- idle | running | paused
alter table public.watch_rooms add column if not exists watch_started_at timestamptz;                   -- مبنای شمارش
alter table public.watch_rooms add column if not exists watch_elapsed_sec int not null default 0;       -- ثانیهٔ انباشته (مکث‌ها)

-- ۲) ری‌اکشن روی پیام‌ها — هر (پیام، عضو، ایموجی) فقط یک‌بار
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

-- ۳) Realtime برای ری‌اکشن‌ها — INSERT و DELETE زنده می‌رسند
do $$
begin
  alter publication supabase_realtime add table public.watch_reactions;
exception when duplicate_object then null; end $$;

-- پایان مهاجرت v6.4
