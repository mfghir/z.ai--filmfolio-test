-- ============================================================================
-- FilmFolio — راه‌اندازی دیتابیس Supabase (v4.7)
-- این فایل را کامل کپی کن و در پنل Supabase اجرا کن:
--   Dashboard → SQL Editor → New query → Paste → Run
-- فقط یک‌بار لازم است.
--
-- بعد از اجرا، دو تنظیم اختیاری ولی توصیه‌شده در پنل:
--   ۱) Authentication → Sign In / Providers → Email → گزینهٔ «Confirm email» را خاموش کن
--      (برای دموی سریع — وگرنه بعد از ثبت‌نام باید ایمیل تأیید را باز کنی)
--   ۲) Authentication → URL Configuration → Site URL را روی آدرس سایتت بگذار
--      (برای لینک‌های بازیابی رمز و ورود با گوگل)
-- ============================================================================

-- ---------- ۱) جداول ----------

-- پروفایل‌ها (جای filmfolio-users) — هویت از Supabase Auth می‌آید
create table if not exists public.profiles (
  id         uuid primary key,                -- همان id کاربر در auth.users
  username   text unique not null,
  email      text,
  role       text not null default 'user',    -- 'user' | 'admin'
  provider   text not null default 'email',   -- 'email' | 'google'
  created_at timestamptz not null default now()
);

-- لیست فیلم/سریال هر کاربر — همان ساختار Store اپ به‌صورت JSONB
create table if not exists public.user_data (
  uid        uuid primary key references public.profiles(id) on delete cascade,
  store      jsonb not null default '{"added":[],"edits":{},"removed":[],"origins":[],"types":[]}',
  updated_at timestamptz not null default now()
);

-- تصویر پروفایل (data URL کوچک ۲۵۶px)
create table if not exists public.avatars (
  uid       uuid primary key references public.profiles(id) on delete cascade,
  image_url text
);

-- فالوها
create table if not exists public.follows (
  follower   uuid not null references public.profiles(id) on delete cascade,
  followee   uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee)
);
create index if not exists follows_followee_idx on public.follows (followee);

-- لاگ فعالیت سایت
create table if not exists public.activity (
  id         bigint generated always as identity primary key,
  uid        uuid references public.profiles(id) on delete set null,
  actor_name text,
  action     text not null,
  detail     text,
  created_at timestamptz not null default now()
);
create index if not exists activity_created_idx on public.activity (created_at desc);

-- ---------- ۲) ساخت خودکار پروفایل بعد از هر ثبت‌نام ----------
-- اولین کاربری که ثبت‌نام می‌کند = ادمین سایت (کاتالوگ ۵۷۳تایی به لیستش می‌رود)

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cnt int;
begin
  select count(*) into cnt from public.profiles;
  insert into public.profiles (id, username, email, role, provider)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), split_part(coalesce(new.email, 'user'), '@', 1)),
    new.email,
    case when cnt = 0 then 'admin' else 'user' end,
    case when new.raw_app_meta_data ->> 'provider' ilike 'google%' then 'google' else 'email' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- ۳) امنیت سطح ردیف (RLS) ----------

alter table public.profiles  enable row level security;
alter table public.user_data enable row level security;
alter table public.avatars   enable row level security;
alter table public.follows   enable row level security;
alter table public.activity  enable row level security;

-- پروفایل‌ها: همه می‌خوانند (کارت کاربران و پروفایل عمومی)، مالک ویرایش می‌کند،
-- حذف: خود کاربر یا ادمین
drop policy if exists "profiles_read"    on public.profiles;
drop policy if exists "profiles_insert"  on public.profiles;
drop policy if exists "profiles_update"  on public.profiles;
drop policy if exists "profiles_delete"  on public.profiles;
create policy "profiles_read"   on public.profiles for select using (true);
create policy "profiles_insert" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update" on public.profiles for update using (auth.uid() = id);
create policy "profiles_delete" on public.profiles for delete using (
  auth.uid() = id
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);

-- لیست هر کاربر: همه می‌خوانند (پروفایل عمومی)، فقط مالک می‌نویسد
drop policy if exists "user_data_read"   on public.user_data;
drop policy if exists "user_data_write"  on public.user_data;
create policy "user_data_read"  on public.user_data for select using (true);
create policy "user_data_write" on public.user_data for all
  using (auth.uid() = uid) with check (auth.uid() = uid);

-- آواتارها: همه می‌خوانند، فقط مالک می‌نویسد
drop policy if exists "avatars_read"  on public.avatars;
drop policy if exists "avatars_write" on public.avatars;
create policy "avatars_read"  on public.avatars for select using (true);
create policy "avatars_write" on public.avatars for all
  using (auth.uid() = uid) with check (auth.uid() = uid);

-- فالوها: همه می‌خوانند، هر کاربر فقط فالوهای خودش را می‌سازد/حذف می‌کند
drop policy if exists "follows_read"   on public.follows;
drop policy if exists "follows_insert" on public.follows;
drop policy if exists "follows_delete" on public.follows;
create policy "follows_read"   on public.follows for select using (true);
create policy "follows_insert" on public.follows for insert with check (auth.uid() = follower);
create policy "follows_delete" on public.follows for delete using (auth.uid() = follower);

-- لاگ فعالیت: همه می‌خوانند (صفحهٔ فعالیت سایت)، ثبت فقط با اکانت خود کاربر
drop policy if exists "activity_read"   on public.activity;
drop policy if exists "activity_insert" on public.activity;
create policy "activity_read"   on public.activity for select using (true);
create policy "activity_insert" on public.activity for insert with check (uid = auth.uid() or uid is null);

-- ---------- ۴) بازخورد بینندگان روی عنوان‌ها (v4.5 + تأیید کامنت v4.7) ----------
-- لایک/دیس‌لایک + کامنت هر بیننده روی هر فیلم از لیست هر کاربر
-- (هر بیننده حداکثر یک رأی برای هر عنوان؛ کامنتِ بیننده بعد از تأیید صاحب لیست منتشر می‌شود)
create table if not exists public.feedback (
  id          bigint generated by default as identity primary key,
  movie_uid   uuid not null references public.profiles(id) on delete cascade, -- صاحب لیست
  movie_id    text not null,                                                   -- آی‌دی عنوان در استور صاحب
  voter       uuid not null references public.profiles(id) on delete cascade,  -- بینندهٔ رأی‌دهنده
  voter_name  text,
  vote        smallint check (vote in (1, -1)),                                -- null = فقط کامنت
  comment     text,
  approved    boolean not null default false,  -- v4.7: کامنت تا تأیید صاحب لیست منتشر نمی‌شود
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (movie_uid, movie_id, voter)
);
create index if not exists feedback_movie_idx on public.feedback (movie_uid, movie_id);
create index if not exists feedback_owner_idx on public.feedback (movie_uid, created_at desc);

alter table public.feedback enable row level security;

drop policy if exists "feedback_read"   on public.feedback;
drop policy if exists "feedback_write"  on public.feedback;
drop policy if exists "feedback_owner_update" on public.feedback;
drop policy if exists "feedback_owner_delete" on public.feedback;
create policy "feedback_read"  on public.feedback for select using (true);
create policy "feedback_write" on public.feedback for all
  using (auth.uid() = voter) with check (auth.uid() = voter);
-- صاحب لیست: تأیید/رد کامنت‌های روی فیلم‌های خودش
create policy "feedback_owner_update" on public.feedback
  for update using (auth.uid() = movie_uid);
create policy "feedback_owner_delete" on public.feedback
  for delete using (auth.uid() = movie_uid);

-- ---------- ۵) (اختیاری) ادمین کردن دستی یک کاربر ----------
-- اگر خواستی کاربری جز اولین نفر ادمین شود:
--   update public.profiles set role = 'admin' where username = 'نام‌کاربری';
