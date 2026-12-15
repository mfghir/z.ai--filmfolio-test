-- ============================================================================
-- FilmFolio — مهاجرت v6.0-alpha (فاز ۱ بازسازی بر اساس سند design.me)
-- افزودنی و بی‌خطر: هیچ جدول یا دادهٔ فعلی تغییر نمی‌کند؛ فقط جدول‌های جدید ساخته
-- می‌شود. اگر دیتابیس را با supabase-setup.sql (+ مهاجرت v4.7) ساخته‌ای، همین فایل
-- را یک‌بار در SQL Editor پنل Supabase اجرا کن:
--   Dashboard → SQL Editor → New query → Paste → Run
-- اجرای دوباره هم بی‌خطر است (همهٔ دستورها if not exists / drop policy if exists).
--
-- جدول‌های جدید: lists (لیست‌های کاربری) · list_items · reports (گزارش تخلف)
--                audit_log (لاگ حسابرسی ادمین) · notifications (اعلان‌ها)
-- ============================================================================

-- ---------- ۱) لیست‌های کاربری (§۴٫۵ و §۵٫۴ سند) ----------
create table if not exists public.lists (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null references public.profiles(id) on delete cascade,
  owner_name  text,
  title       text not null,
  description text,
  visibility  text not null default 'public' check (visibility in ('public', 'private')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists lists_owner_idx    on public.lists (owner, updated_at desc);
create index if not exists lists_public_idx   on public.lists (visibility, updated_at desc);

-- عنوان‌های داخل هر لیست — اطلاعات نمایشی عنوان کپی می‌شود تا صفحهٔ لیست
-- بدون خواندن استور صاحبش هم کامل رندر شود
create table if not exists public.list_items (
  id        uuid primary key default gen_random_uuid(),
  list_id   uuid not null references public.lists(id) on delete cascade,
  movie_id  text not null,                    -- آی‌دی عنوان در استور صاحب (همسایهٔ feedback.movie_id)
  title     text not null,
  year      integer,
  poster    text,
  position  integer not null default 0,       -- ترتیب دستی داخل لیست
  added_at  timestamptz not null default now()
);
create index if not exists list_items_list_idx on public.list_items (list_id, position);

-- ---------- ۲) گزارش تخلف (§۶٫۹ سند) ----------
create table if not exists public.reports (
  id            bigint generated always as identity primary key,
  reporter      uuid references public.profiles(id) on delete set null,
  reporter_name text,
  target_type   text not null check (target_type in ('movie', 'list', 'member', 'comment')),
  target_uid    uuid references public.profiles(id) on delete set null, -- صاحب محتوای گزارش‌شده
  target_id     text,                                                   -- آی‌دی محتوا در استور صاحب
  reason        text not null,
  details       text,
  status        text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at    timestamptz not null default now(),
  resolved_at   timestamptz
);
create index if not exists reports_status_idx on public.reports (status, created_at desc);

-- ---------- ۳) لاگ حسابرسی ادمین (§۶٫۱۵ سند) — فقط‌افزودنی ----------
create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  actor       uuid references public.profiles(id) on delete set null,
  actor_name  text,
  action      text not null,
  target      text,                        -- توصیف هدف: «کاربر x» / «لیست y» / …
  before_data jsonb,
  after_data  jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);

-- ---------- ۴) اعلان‌های درون‌برنامه‌ای (§۵٫۱۱ سند) ----------
-- فقط کانال‌های پیاده‌شده: کامنت جدید روی فیلم من (بدون لایک/منشن/پیام خصوصی — طبق سند)
create table if not exists public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  type       text not null,
  payload    jsonb,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- ---------- ۵) امنیت سطح ردیف (RLS) ----------
alter table public.lists         enable row level security;
alter table public.list_items    enable row level security;
alter table public.reports       enable row level security;
alter table public.audit_log     enable row level security;
alter table public.notifications enable row level security;

-- لیست‌ها: عمومی برای همه، خصوصی فقط برای صاحبش؛ نوشتن فقط با صاحب
drop policy if exists "lists_read"   on public.lists;
drop policy if exists "lists_write"  on public.lists;
create policy "lists_read"  on public.lists for select
  using (visibility = 'public' or auth.uid() = owner);
create policy "lists_write" on public.lists for all
  using (auth.uid() = owner) with check (auth.uid() = owner);

-- عنوان‌های لیست: خواندن فقط وقتی لیستِ والد دیده‌شدنی است؛ نوشتن فقط با صاحب لیست
drop policy if exists "list_items_read"  on public.list_items;
drop policy if exists "list_items_write" on public.list_items;
create policy "list_items_read" on public.list_items for select using (
  exists (
    select 1 from public.lists l
    where l.id = list_id and (l.visibility = 'public' or l.owner = auth.uid())
  )
);
create policy "list_items_write" on public.list_items for all
  using (
    exists (select 1 from public.lists l where l.id = list_id and l.owner = auth.uid())
  )
  with check (
    exists (select 1 from public.lists l where l.id = list_id and l.owner = auth.uid())
  );

-- گزارش‌ها: هر عضو گزارش خودش را ثبت می‌کند؛ خواندن = گزارش‌های خودم یا ادمین؛
-- رسیدگی (تغییر وضعیت) فقط ادمین
drop policy if exists "reports_read"   on public.reports;
drop policy if exists "reports_insert" on public.reports;
drop policy if exists "reports_update" on public.reports;
create policy "reports_read"   on public.reports for select using (
  auth.uid() = reporter
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);
create policy "reports_insert" on public.reports for insert
  with check (auth.uid() = reporter);
create policy "reports_update" on public.reports for update
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

-- لاگ حسابرسی: ثبت فقط با کاربر لاگین؛ خواندن فقط ادمین؛ هیچ سیاست update/delete
-- تعریف نمی‌شود → جدول append-only است
drop policy if exists "audit_log_read"   on public.audit_log;
drop policy if exists "audit_log_insert" on public.audit_log;
create policy "audit_log_read"   on public.audit_log for select using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);
create policy "audit_log_insert" on public.audit_log for insert
  with check (actor = auth.uid());

-- اعلان‌ها: هر عضو فقط اعلان‌های خودش را می‌بیند/خوانده‌شده می‌کند؛
-- ثبت توسط هر کاربر لاگین (مثل activity — سازندهٔ رخداد، اعلان را برای گیرنده می‌سازد)
drop policy if exists "notifications_read"   on public.notifications;
drop policy if exists "notifications_insert" on public.notifications;
drop policy if exists "notifications_update" on public.notifications;
create policy "notifications_read"   on public.notifications for select using (auth.uid() = user_id);
create policy "notifications_insert" on public.notifications for insert with check (auth.uid() is not null);
create policy "notifications_update" on public.notifications for update using (auth.uid() = user_id);
