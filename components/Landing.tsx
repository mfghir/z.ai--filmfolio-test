"use client";

/* ============================================================================
   v6.18 — صفحهٔ اصلی بازطراحی‌شدهٔ FilmFolio — فارسی RTL
   هشت سکشن به‌ترتیب: ناوبری · هیروی دوستونه با پیش‌نمایش محصول · چطور کار می‌کند ·
   اکتیویتی جامعه · فیلم‌های محبوب · لیست‌ها و اعضا · بنر پایانی · فوتر.
   با v6.18 کل سایت فارسی است و پالت سینمایی (روت globals.css) روی همهٔ صفحات
   اعمال می‌شود. داده‌ها: کاتالوگ واقعی + اعضا/بازخوردهای واقعی از دیتابیس؛ فقط
   وقتی دادهٔ واقعی نیست، کارت‌های نمونه (visual example) نشان داده می‌شود.
   ============================================================================ */

import {
  ArrowLeft,
  ArrowUpRight,
  DiscordLogo,
  FilmSlate,
  InstagramLogo,
  List,
  MagnifyingGlass,
  ShieldCheck,
  SignOut,
  Star,
  Users,
  X,
  XLogo,
  YoutubeLogo,
} from "@phosphor-icons/react";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Avatar from "@/components/Avatar";
import Logo from "@/components/Logo";
import Poster from "@/components/Poster";
import Reveal from "@/components/ui/Reveal";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  deriveItems,
  followersOf,
  followUser,
  isFollowing,
  isListedIn,
  loadFeedback,
  loadStore,
  loadUsers,
  siteSetting,
  unfollowUser,
  userStats,
  type AppUser,
} from "@/lib/storage";
import { catalog } from "@/lib/publicData";
import { LOCAL_POSTERS } from "@/lib/posterManifest";
import { fetchPublicLists } from "@/lib/lists";
import { faNum, faRate } from "@/lib/constants";
import type { Item } from "@/lib/types";

type Props = {
  me: AppUser | null;
  onOpen: (uid: string) => void;
  onLogin: () => void;
  onLogout: () => void;
  onDash: () => void;
  onUsers: () => void;
  onAdminLogin: () => void;
  onSite: (hash: string) => void;
};

/* ---------- ابزارهای کوچک ---------- */

const handleOf = (name: string) => `@${name.trim().toLowerCase().replace(/\s+/g, "") || "member"}`;

/* زمان نسبی فارسی — فقط برای اکتیویتی‌های واقعی */
const relTime = (ts: number) => {
  const s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return "همین حالا";
  const m = Math.floor(s / 60);
  if (m < 60) return `${faNum(m)} دقیقه پیش`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${faNum(h)} ساعت پیش`;
  return `${faNum(Math.floor(h / 24))} روز پیش`;
};

const EYEBROW =
  "inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-accent";
const H2 = "text-[clamp(1.5rem,4.2vw,2.1rem)] font-extrabold tracking-tight text-ink";

/* شمار دنبال‌کننده با واحدد فارسی: ۱۲٫۳ هزار */
const followCount = (n: number) => (n >= 1000 ? `${faRate(n / 1000)} هزار` : faNum(n));

/* کارت پوستر با هاور ظریف — Poster خودِ پروژه (fallback + thumb + srcSet) */
function PosterCard({ item, showTitle = true }: { item: Item; showTitle?: boolean }) {
  return (
    <div className="group min-w-0">
      <div className="relative overflow-hidden rounded-xl border border-line transition-colors duration-300 group-hover:border-accent/60">
        <div className="transition-transform duration-300 ease-out group-hover:scale-[1.04]">
          <Poster src={item.poster} title={item.t} origin={item.origin} />
        </div>
        {item.imdb != null && (
          <span className="absolute bottom-1.5 start-1.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
            <Star size={11} weight="fill" aria-hidden className="text-[#ffc85c]" />
            {faRate(item.imdb)}
          </span>
        )}
      </div>
      {showTitle && (
        <p className="mt-1.5 truncate text-[12.5px] font-semibold text-mute transition group-hover:text-ink" title={item.t}>
          {item.t}
        </p>
      )}
    </div>
  );
}

/* دکمهٔ فالو — با فالو واقعی وقتی مخاطب و بیننده هر دو واقعی‌اند */
function FollowBtn({
  me,
  targetId,
  onLogin,
  onToggle,
  compact = false,
}: {
  me: AppUser | null;
  targetId: string | null; // null = کارت نمونه — فالو واقعی ندارد
  onLogin: () => void;
  onToggle: () => void;
  compact?: boolean;
}) {
  const following = me && targetId ? isFollowing(me.id, targetId) : false;
  const handleClick = () => {
    if (!me || !targetId) return onLogin();
    onToggle();
  };
  if (me && targetId && following) {
    return (
      <Button
        variant="outline"
        size={compact ? "sm" : "default"}
        className="min-w-24"
        onClick={handleClick}
        aria-pressed={following}
      >
        فالو شد ✓
      </Button>
    );
  }
  return (
    <Button size={compact ? "sm" : "default"} className="min-w-24" onClick={handleClick}>
      فالو
    </Button>
  );
}

/* ═══════════════════════ سکشن ۱ — ناوبری ═══════════════════════ */

const NAV_LINKS = [
  { label: "خانه", href: "/", active: true },
  { label: "کشف", href: "/discover", active: false },
  { label: "لیست‌ها", href: "/lists", active: false },
  { label: "اعضا", href: "/#/users", active: false },
];

function HomeNav({
  me,
  onLogin,
  onDash,
  onLogout,
  onSite,
}: {
  me: AppUser | null;
  onLogin: () => void;
  onDash: () => void;
  onLogout: () => void;
  onSite: (hash: string) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) window.location.href = `/search?q=${encodeURIComponent(q.trim())}`;
  };

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-[#080b18]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-3 py-2.5 min-[480px]:px-5">
        {/* لوگو — نشان حلقه‌فیم + وردمارک با اکسنت بنفش */}
        <a href="/" className="flex shrink-0 items-center gap-2" aria-label="FilmFolio — خانه">
          <Logo height={30} />
        </a>

        {/* لینک‌های وسط — دسکتاپ */}
        <nav className="hidden flex-1 items-center justify-center gap-1 md:flex" aria-label="ناوبری اصلی">
          {NAV_LINKS.map((l) => (
            <a
              key={l.label}
              href={l.href}
              aria-current={l.active ? "page" : undefined}
              className={`relative rounded-lg px-3.5 py-2 text-[13.5px] transition ${
                l.active ? "font-bold text-ink" : "text-mute hover:text-ink"
              }`}
            >
              {l.label}
              {l.active && (
                <span className="absolute inset-x-3.5 -bottom-0.5 h-0.5 rounded-full bg-accent" aria-hidden />
              )}
            </a>
          ))}
        </nav>

        {/* جست‌وجو + دکمه‌ها — دسکتاپ */}
        <div className="hidden shrink-0 items-center gap-2.5 md:flex">
          <form onSubmit={submitSearch} role="search" className="relative">
            <MagnifyingGlass
              size={15}
              aria-hidden
              className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-faint"
            />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="جست‌وجوی فیلم…"
              aria-label="جست‌وجوی فیلم‌ها"
              className="h-9 w-44 rounded-xl border border-line bg-card ps-9 pe-3 text-[12.5px] text-ink outline-none transition placeholder:text-faint focus:w-56 focus:border-accent/60"
            />
          </form>
          {me ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-card p-1 pe-2.5 transition hover:border-accent/60" aria-label="منوی حساب">
                  <Avatar uid={me.id} name={me.name} size={30} />
                  <span className="max-w-24 truncate text-[12.5px] font-semibold text-ink">{me.name}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={onDash}>دفترچهٔ من</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onSite("#/lists")}>لیست‌های من</DropdownMenuItem>
                {me.role === "admin" && (
                  <>
                    <DropdownMenuSeparator />
                    {/* v6.19.1 — پنل مدیریت در دراپ‌داون ناوبرِ سایت عمومی (صفحهٔ اصلی):
                        فقط ادمین، با جداکننده، آیکن شیلد و اکسنت بنفش — هم‌سبک با SiteHeader */}
                    <DropdownMenuItem
                      onSelect={() => onSite("#/site")}
                      className="bg-accent/10 text-accent font-bold focus:bg-accent/20 focus:text-accent"
                    >
                      <span aria-hidden><ShieldCheck size={16} aria-hidden className="ph" /></span>
                      <span className="flex-1">پنل مدیریت</span>
                      <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-extrabold">ADMIN</span>
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="danger" onSelect={onLogout}>
                  <span aria-hidden><SignOut size={16} aria-hidden className="ph" /></span> خروج
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button variant="outline" onClick={onLogin}>
                ورود
              </Button>
              <Button onClick={onLogin}>عضویت</Button>
            </>
          )}
        </div>

        {/* همبرگر — موبایل */}
        <button
          className="ms-auto grid size-9 cursor-pointer place-items-center rounded-xl border border-line bg-card text-ink transition hover:border-accent/60 md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "بستن منو" : "باز کردن منو"}
        >
          <span aria-hidden>{open ? <X size={17} aria-hidden className="ph" /> : <List size={17} aria-hidden className="ph" />}</span>
        </button>
      </div>

      {/* منوی موبایل */}
      {open && (
        <div className="border-t border-line bg-[#0e1224] px-4 pb-4 pt-3 md:hidden">
          <nav className="grid gap-1" aria-label="ناوبری موبایل">
            {NAV_LINKS.map((l) => (
              <a
                key={l.label}
                href={l.href}
                onClick={() => setOpen(false)}
                className={`rounded-xl px-3 py-2.5 text-[14px] transition ${
                  l.active ? "bg-card font-bold text-ink" : "text-mute hover:bg-card hover:text-ink"
                }`}
              >
                {l.label}
              </a>
            ))}
          </nav>
          <form onSubmit={submitSearch} role="search" className="relative mt-3">
            <MagnifyingGlass
              size={15}
              aria-hidden
              className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-faint"
            />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="جست‌وجوی فیلم…"
              aria-label="جست‌وجوی فیلم‌ها"
              className="h-10 w-full rounded-xl border border-line bg-card ps-9 pe-3 text-[13px] text-ink outline-none transition placeholder:text-faint focus:border-accent/60"
            />
          </form>
          <div className="mt-3 flex gap-2">
            {me ? (
              <Button className="flex-1" onClick={() => { setOpen(false); onDash(); }}>
                دفترچهٔ من
              </Button>
            ) : (
              <>
                <Button variant="outline" className="flex-1" onClick={() => { setOpen(false); onLogin(); }}>
                  ورود
                </Button>
                <Button className="flex-1" onClick={() => { setOpen(false); onLogin(); }}>
                  عضویت
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

/* ═══════════════════════ سکشن ۲ — هیرو ═══════════════════════ */

const HERO_TABS = ["دیاری", "لیست‌ها", "نقد و نظر", "فعالیت"];

function Hero({
  me,
  onLogin,
  onDash,
  onUsers,
  onFollow,
  topMember,
  heroPosters,
  heroListCount,
  cluster,
}: {
  me: AppUser | null;
  onLogin: () => void;
  onDash: () => void;
  onUsers: () => void;
  onFollow: () => void;
  topMember: { u: AppUser; films: number; followers: number; lists: number; posters: Item[] } | null;
  heroPosters: Item[];
  heroListCount: number | null; // null = نمونه
  cluster: AppUser[];
}) {
  const [tab, setTab] = useState(HERO_TABS[0]);

  /* پنل پیش‌نمایش محصول: عضو واقعی (پرکاربردترین) وگرنه نمونهٔ تصویری */
  const name = topMember?.u.name ?? "عضو FilmFolio";
  const handle = topMember ? handleOf(topMember.u.name) : "@filmfolio";
  const films = topMember ? topMember.films : 128;
  const lists = heroListCount ?? (topMember ? 0 : 12);
  const followers = topMember ? topMember.followers : 340;
  const panelPosters = topMember && topMember.posters.length >= 3 ? topMember.posters : heroPosters.slice(0, 4);

  return (
    <section className="relative overflow-hidden" aria-labelledby="hero-heading">
      {/* نورپردازی محیطی + نوار فیلم دکوراتیو */}
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
        style={{
          background:
            "radial-gradient(640px 340px at 78% 30%, rgba(124,58,237,0.20), transparent 65%), radial-gradient(420px 260px at 8% 12%, rgba(168,85,247,0.12), transparent 60%)",
        }}
      />
      <div className="ff-filmstrip pointer-events-none absolute end-[6%] top-16 hidden h-56 w-8 rotate-12 rounded-full opacity-40 lg:block" aria-hidden />
      <div className="ff-filmstrip pointer-events-none absolute end-[16%] bottom-10 hidden h-44 w-7 -rotate-6 rounded-full opacity-25 lg:block" aria-hidden />

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-12 min-[480px]:px-6 lg:grid-cols-2 lg:gap-6 lg:pb-20 lg:pt-10">
        {/* ستون متن */}
        <div>
          <span className={EYEBROW}>
            <span className="h-1 w-1 rounded-full bg-accent" aria-hidden />
            روزنوشت سینمایی تو
          </span>
          <h1 id="hero-heading" className="mt-4 text-[clamp(2.1rem,6vw,3.4rem)] font-extrabold leading-[1.25] tracking-tight text-ink">
            داستان فیلم‌های تو،{" "}
            <span className="bg-gradient-to-r from-[#a855f7] to-[#d8b4fe] bg-clip-text text-transparent">
              همه‌جا در یک‌جا
            </span>
            .
          </h1>
          <p className="mt-4 max-w-[52ch] text-[15px] leading-7 text-mute">
            فیلم‌هایی که دیدی را ثبت کن، امتیازشان بده و برایشان نقد بنویس، لیست بساز، و
            علاقه‌مندی‌های تازه را از راه آدم‌هایی که عاشق سینما هستند کشف کن.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={me ? onDash : onLogin} className="group">
              {me ? "دفترچهٔ من" : "ساخت دفترچهٔ من"}
              <ArrowLeft size={16} aria-hidden className="transition-transform group-hover:-translate-x-0.5" />
            </Button>
            <Button size="lg" variant="outline" onClick={onUsers}>
              کشف جامعهٔ اعضا
            </Button>
          </div>
          {/* خوشهٔ آواتار + متن عضویت */}
          <div className="mt-6 flex items-center gap-3">
            <div className="flex -space-x-2.5">
              {(cluster.length ? cluster : []).slice(0, 5).map((u) => (
                <span key={u.id} className="rounded-full ring-2 ring-[#080b18]">
                  <Avatar uid={u.id} name={u.name} size={30} />
                </span>
              ))}
              {!cluster.length &&
                ["س", "م", "د", "آ", "ن"].map((c, i) => (
                  <span
                    key={c + i}
                    aria-hidden
                    className="grid size-[30px] place-items-center rounded-full text-[11px] font-extrabold text-white ring-2 ring-[#080b18]"
                    style={{ background: ["#a855f7", "#7c3aed", "#6d28d9", "#9333ea", "#8b5cf6"][i] }}
                  >
                    {c}
                  </span>
                ))}
            </div>
            <span className="text-[13px] text-mute">
              همراه <b className="font-bold text-ink">۵۰ هزار+</b> عاشق فیلم
            </span>
          </div>
        </div>

        {/* ستون پیش‌نمایش محصول */}
        <div className="relative">
          <div className="ff-elev relative rounded-3xl border border-line shadow-[0_24px_70px_-24px_rgba(124,58,237,0.45)]">
            <div className="p-4 min-[480px]:p-6">
              {/* سرِ پروفایل */}
              <div className="flex items-center gap-3.5">
                {topMember ? (
                  <Avatar uid={topMember.u.id} name={topMember.u.name} size={52} />
                ) : (
                  <span
                    aria-hidden
                    className="grid size-[52px] shrink-0 place-items-center rounded-[15px] text-[20px] font-extrabold text-white"
                    style={{ background: "linear-gradient(135deg,#a855f7,#7c3aed)" }}
                  >
                    F
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-extrabold text-ink" dir="auto">{name}</p>
                  <p className="truncate text-[12px] text-faint" dir="ltr">{handle}</p>
                </div>
                <FollowBtn
                  me={me}
                  targetId={topMember?.u.id ?? null}
                  onLogin={onLogin}
                  onToggle={onFollow}
                />
              </div>
              <p className="mt-3 text-[12.5px] leading-6 text-mute">
                عاشق فیلم · رؤیابین · طراح <span aria-hidden>💜</span>
              </p>

              {/* آمار */}
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { n: faNum(films), l: "فیلم" },
                  { n: faNum(lists), l: "لیست" },
                  { n: followCount(followers), l: "دنبال‌کننده" },
                ].map((s) => (
                  <div key={s.l} className="rounded-2xl border border-line bg-card px-2 py-2.5 text-center">
                    <b className="block text-[17px] font-extrabold text-ink">{s.n}</b>
                    <span className="text-[11px] text-faint">{s.l}</span>
                  </div>
                ))}
              </div>

              {/* تب‌ها — پیش‌نمایش رابط محصول */}
              <div className="mt-4 flex items-center justify-between border-b border-line" role="tablist" aria-label="پیش‌نمایش بخش‌های پروفایل">
                {HERO_TABS.map((t) => (
                  <button
                    key={t}
                    role="tab"
                    aria-selected={tab === t}
                    onClick={() => setTab(t)}
                    className={`relative cursor-pointer px-2 pb-2.5 pt-1 text-[12.5px] transition ${
                      tab === t ? "font-bold text-ink" : "text-faint hover:text-mute"
                    }`}
                  >
                    {t}
                    {tab === t && <span className="absolute inset-x-1 bottom-0 h-0.5 rounded-full bg-accent" aria-hidden />}
                  </button>
                ))}
              </div>

              {/* گرید پوسترها — همان دیاری واقعی */}
              <div className="mt-4 grid grid-cols-4 gap-2.5">
                {panelPosters.slice(0, 4).map((it) => (
                  <PosterCard key={it.id} item={it} showTitle={false} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════ سکشن ۳ — چطور کار می‌کند ═══════════════════════ */

const FEATURES = [
  {
    icon: FilmSlate,
    t: "ثبت کن",
    d: "فیلم‌هایی که می‌بینی را ثبت کن و دفترچهٔ سینمایی‌ات را نگه دار.",
  },
  {
    icon: Star,
    t: "امتیاز و نقد",
    d: "نظرت را بنویس و به فیلم‌های محبوبت امتیاز بده.",
  },
  {
    icon: Users,
    t: "به‌اشتراک‌گذاری و کشف",
    d: "لیست بساز و پیشنهادهای دیگر اعضا را کشف کن.",
  },
];

function HowItWorks() {
  return (
    <section className="border-y border-line/70 bg-[#0a0e1e]" aria-labelledby="how-heading">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-9 min-[900px]:py-11 min-[480px]:px-6 lg:grid-cols-[1fr_1.35fr] lg:items-center lg:gap-10">
        <div>
          <span className={EYEBROW}>
            <span className="h-1 w-1 rounded-full bg-accent" aria-hidden />
            چطور کار می‌کند
          </span>
          <h2 id="how-heading" className={`${H2} mt-3`}>
            ساده. جذاب. اجتماعی.
          </h2>
          <p className="mt-3 max-w-[44ch] text-[14px] leading-7 text-mute">
            FilmFolio ساختن، به‌اشتراک‌گذاشتن و کشف فیلم‌هایی که دوست داری را ساده می‌کند —
            یک دفترچهٔ شخصی که با پیوستن هر عاشق فیلم تازه، غنی‌تر می‌شود.
          </p>
          <a
            href="/about"
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl border border-line bg-card px-4 py-2.5 text-[13px] font-bold text-ink transition hover:border-accent/60 hover:text-accent"
          >
            بیشتر بدانید <ArrowUpRight size={15} aria-hidden className="ph" />
          </a>
        </div>
        <div className="grid gap-3.5 sm:grid-cols-3">
          {FEATURES.map((f) => (
            <div
              key={f.t}
              className="rounded-2xl border border-line bg-card p-4 transition-colors duration-300 hover:border-accent/50"
            >
              <span className="grid size-11 place-items-center rounded-2xl bg-accent/15 text-accent">
                <f.icon size={22} aria-hidden className="ph" />
              </span>
              <h3 className="mt-3.5 text-[15px] font-extrabold text-ink">{f.t}</h3>
              <p className="mt-1.5 text-[12.5px] leading-6 text-mute">{f.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════ سکشن ۴ — اکتیویتی جامعه ═══════════════════════ */

type Activity = {
  key: string;
  name: string;
  uid: string | null; // null = نمونهٔ تصویری
  action: string;
  time: string | null; // null = نمونه (بدون زمانِ جعلی)
  poster: Item | null; // پوستر عنوان (برای کارت لیست: نمایندهٔ لیست)
  title: string; // خط اصلی کارت
  sub: string; // خط جزئیات (امتیاز/یادداشت/شمار فیلم)
  star: boolean; // نمایش ستارهٔ امتیاز
};

function Community({
  realActivities,
  sampleActivities,
  onUsers,
}: {
  realActivities: Activity[];
  sampleActivities: Activity[];
  onUsers: () => void;
}) {
  const items = realActivities.length >= 4 ? realActivities.slice(0, 4) : [...realActivities, ...sampleActivities].slice(0, 4);
  return (
    <section aria-labelledby="community-heading">
      <div className="mx-auto max-w-6xl px-4 pt-9 min-[480px]:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className={EYEBROW}>
              <span className="h-1 w-1 rounded-full bg-accent" aria-hidden />
              از جامعهٔ اعضا
            </span>
            <h2 id="community-heading" className={`${H2} mt-3`}>
              ببین بقیه چه تماشا می‌کنند
            </h2>
          </div>
          <button
            onClick={onUsers}
            className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-bold text-accent transition hover:brightness-110"
          >
            همهٔ فعالیت‌ها <ArrowLeft size={14} aria-hidden className="ph" />
          </button>
        </div>

        <div className="mt-6 grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {items.map((a) => (
            <article
              key={a.key}
              className="rounded-2xl border border-line bg-card p-4 transition-colors duration-300 hover:border-accent/50"
            >
              <div className="flex items-center gap-2.5">
                {a.uid ? (
                  <Avatar uid={a.uid} name={a.name} size={34} />
                ) : (
                  <span
                    aria-hidden
                    className="grid size-[34px] shrink-0 place-items-center rounded-[10px] text-[14px] font-extrabold text-white"
                    style={{ background: "linear-gradient(135deg,#a855f7,#7c3aed)" }}
                  >
                    {a.name.charAt(0)}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-ink" dir="auto">
                    {a.name} <span className="font-medium text-mute">{a.action}</span>
                  </p>
                  <p className="text-[11px] text-faint">{a.time ?? "نمونهٔ جامعه"}</p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="w-12 shrink-0">
                  {a.poster && <Poster src={a.poster.poster} title={a.poster.t} origin={a.poster.origin} />}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-ink" title={a.title}>
                    {a.title}
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[12px] font-semibold text-mute">
                    {a.star && <Star size={12} weight="fill" aria-hidden className="text-[#ffc85c]" />}
                    <span className="truncate">{a.sub}</span>
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════ سکشن ۵ — فیلم‌های محبوب ═══════════════════════ */

function Popular({ popular }: { popular: Item[] }) {
  return (
    <section aria-labelledby="popular-heading">
      <div className="mx-auto max-w-6xl px-4 pt-9 min-[480px]:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className={EYEBROW}>
              <span className="h-1 w-1 rounded-full bg-accent" aria-hidden />
              فیلم‌های محبوب
            </span>
            <h2 id="popular-heading" className={`${H2} mt-3`}>
              فیلم‌های پرطرفدار را کشف کن
            </h2>
          </div>
          <a
            href="/discover"
            className="inline-flex items-center gap-1 text-[13px] font-bold text-accent transition hover:brightness-110"
          >
            بیشتر <ArrowLeft size={14} aria-hidden className="ph" />
          </a>
        </div>

        {popular.length === 0 ? (
          /* حالت خالی — کاتالوگ یا پوسترها آماده نیستند */
          <div className="mt-6 rounded-2xl border border-dashed border-line bg-panel px-6 py-8 text-center">
            <p className="text-[13.5px] text-mute">
              کاتالوگ در حال آماده‌شدن است — پوسترها به‌زودی اینجا می‌آیند.
            </p>
          </div>
        ) : (
          <div className="ff-scroll mt-6 flex snap-x gap-3.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-6">
            {popular.map((it) => (
              <div key={it.id} className="w-36 shrink-0 snap-start sm:w-auto sm:shrink">
                <PosterCard item={it} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ═══════════════════════ سکشن ۵٫۵ — برگزیدهٔ ادمین (v6.19) ═══════════════════════ */
/* فقط وقتی ادمین در پنل مدیریت لیست «برگزیده‌ها» را چیده باشد رندر می‌شود
   (site_settings.featured_movies) — محتوای داینامیک، نه هاردکد */

function Featured({ items }: { items: Item[] }) {
  return (
    <section aria-labelledby="featured-heading">
      <div className="mx-auto max-w-6xl px-4 pt-10 min-[480px]:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className={EYEBROW}>
              <span className="h-1 w-1 rounded-full bg-warn" aria-hidden />
              انتخاب ادمین
            </span>
            <h2 id="featured-heading" className={`${H2} mt-3`}>
              برگزیدهٔ این هفتهٔ FilmFolio
            </h2>
          </div>
          <a
            href="/discover"
            className="inline-flex items-center gap-1 text-[13px] font-bold text-accent transition hover:brightness-110"
          >
            کشف عنوان‌ها <ArrowLeft size={14} aria-hidden className="ph" />
          </a>
        </div>
        <div className="ff-scroll mt-6 flex snap-x gap-3.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-6">
          {items.map((it) => (
            <div key={it.id} className="w-36 shrink-0 snap-start sm:w-auto sm:shrink">
              <PosterCard item={it} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════ سکشن ۶ — لیست‌ها و اعضا ═══════════════════════ */

type ListCardData = { key: string; title: string; by: string; count: number; posters: Item[]; real: boolean };

function ListCard({ data }: { data: ListCardData }) {
  return (
    <article className="flex items-center gap-4 rounded-2xl border border-line bg-card p-3.5 transition-colors duration-300 hover:border-accent/50">
      {/* کلاژ چهارپوستر */}
      <div className="grid w-24 shrink-0 grid-cols-2 gap-1 rounded-xl" aria-hidden>
        {data.posters.slice(0, 4).map((p) => (
          <div key={p.id} className="overflow-hidden rounded-md">
            <Poster src={p.poster} title={p.t} origin={p.origin} />
          </div>
        ))}
        {Array.from({ length: Math.max(0, 4 - data.posters.length) }).map((_, i) => (
          <div key={"ph" + i} className="aspect-2/3 rounded-md bg-elev" />
        ))}
      </div>
      <div className="min-w-0">
        <h3 className="truncate text-[14px] font-extrabold text-ink">{data.title}</h3>
        <p className="mt-0.5 truncate text-[12px] text-faint">
          ساختهٔ <span dir="ltr">{data.by}</span>
        </p>
        <p className="mt-1 text-[12px] font-semibold text-mute">{faNum(data.count)} فیلم</p>
      </div>
    </article>
  );
}

function MemberCard({
  name,
  uid,
  films,
  me,
  onLogin,
  onToggle,
  onOpen,
}: {
  name: string;
  uid: string | null;
  films: number | null;
  me: AppUser | null;
  onLogin: () => void;
  onToggle: () => void;
  onOpen: () => void;
}) {
  return (
    <article className="rounded-2xl border border-line bg-card p-4 text-center transition-colors duration-300 hover:border-accent/50">
      <button
        className="mx-auto cursor-pointer rounded-full"
        onClick={uid ? onOpen : onLogin}
        aria-label={uid ? `پروفایل ${name}` : undefined}
      >
        {uid ? (
          <Avatar uid={uid} name={name} size={44} />
        ) : (
          <span
            aria-hidden
            className="grid size-11 place-items-center rounded-[13px] text-[17px] font-extrabold text-white"
            style={{ background: "linear-gradient(135deg,#a855f7,#7c3aed)" }}
          >
            {name.charAt(0)}
          </span>
        )}
      </button>
      <p className="mt-2 truncate text-[13.5px] font-bold text-ink" dir="auto">{name}</p>
      <p className="text-[11.5px] text-faint">{films != null ? `${faNum(films)} فیلم` : "عضو نمونه"}</p>
      <div className="mt-2.5">
        <FollowBtn me={me} targetId={uid} onLogin={onLogin} onToggle={onToggle} compact />
      </div>
    </article>
  );
}

function ListsAndMembers({
  me,
  lists,
  listsLoading,
  sampleLists,
  members,
  sampleMembers,
  onLogin,
  onOpen,
  onUsers,
  toggleFollow,
}: {
  me: AppUser | null;
  lists: ListCardData[];
  listsLoading: boolean;
  sampleLists: ListCardData[];
  members: { u: AppUser; films: number }[];
  sampleMembers: { name: string }[];
  onLogin: () => void;
  onOpen: (uid: string) => void;
  onUsers: () => void;
  toggleFollow: (targetId: string) => void;
}) {
  const shownLists = lists.length >= 2 ? lists.slice(0, 2) : sampleLists.slice(0, 2);
  const shownMembers = members.length >= 3 ? members.slice(0, 3) : null;
  return (
    <section aria-labelledby="lists-members-heading">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-9 min-[480px]:px-6 lg:grid-cols-2 lg:gap-6">
        {/* ستون لیست‌ها */}
        <div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className={EYEBROW}>
                <span className="h-1 w-1 rounded-full bg-accent" aria-hidden />
                لیست‌های منتخب
              </span>
              <h2 id="lists-members-heading" className={`${H2} mt-3`}>
                ساختهٔ جامعهٔ اعضا
              </h2>
            </div>
            <a href="/lists" className="inline-flex items-center gap-1 text-[13px] font-bold text-accent transition hover:brightness-110">
              بیشتر <ArrowLeft size={14} aria-hidden className="ph" />
            </a>
          </div>
          <div className="mt-5 grid gap-3.5">
            {listsLoading ? (
              /* حالت لودینگ — اسکلتون */
              [0, 1].map((i) => (
                <div key={i} className="flex items-center gap-4 rounded-2xl border border-line bg-card p-3.5" aria-hidden>
                  <div className="grid w-24 shrink-0 grid-cols-2 gap-1">
                    {[0, 1, 2, 3].map((j) => (
                      <div key={j} className="aspect-2/3 animate-pulse rounded-md bg-elev" />
                    ))}
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-2/3 animate-pulse rounded bg-elev" />
                    <div className="h-3 w-1/3 animate-pulse rounded bg-elev" />
                  </div>
                </div>
              ))
            ) : (
              shownLists.map((l) => <ListCard key={l.key} data={l} />)
            )}
          </div>
        </div>

        {/* ستون اعضا */}
        <div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className={EYEBROW}>
                <span className="h-1 w-1 rounded-full bg-accent" aria-hidden />
                اعضای محبوب
              </span>
              <h2 className={`${H2} mt-3`}>با عاشقان فیلم آشنا شو</h2>
            </div>
            <button onClick={onUsers} className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-bold text-accent transition hover:brightness-110">
              بیشتر <ArrowLeft size={14} aria-hidden className="ph" />
            </button>
          </div>
          <div className="mt-5 grid gap-3.5 sm:grid-cols-3">
            {shownMembers
              ? shownMembers.map(({ u, films }) => (
                  <MemberCard
                    key={u.id}
                    name={u.name}
                    uid={u.id}
                    films={films}
                    me={me}
                    onLogin={onLogin}
                    onToggle={() => toggleFollow(u.id)}
                    onOpen={() => onOpen(u.id)}
                  />
                ))
              : sampleMembers.slice(0, 3).map((m) => (
                  <MemberCard
                    key={m.name}
                    name={m.name}
                    uid={null}
                    films={null}
                    me={me}
                    onLogin={onLogin}
                    onToggle={() => {}}
                    onOpen={() => {}}
                  />
                ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════ سکشن ۷ — بنر پایانی ═══════════════════════ */

function ReelArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden focusable="false">
      <circle cx="50" cy="50" r="46" fill="rgba(255,255,255,0.16)" />
      <circle cx="50" cy="50" r="34" fill="rgba(109,40,217,0.45)" />
      {[0, 60, 120, 180, 240, 300].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const cx = 50 + 27 * Math.cos(rad);
        const cy = 50 + 27 * Math.sin(rad);
        return <circle key={deg} cx={cx} cy={cy} r="7.5" fill="rgba(255,255,255,0.35)" />;
      })}
      <circle cx="50" cy="50" r="9" fill="rgba(255,255,255,0.35)" />
    </svg>
  );
}

function FinalCta({ onLogin }: { onLogin: () => void }) {
  return (
    <section aria-labelledby="cta-heading">
      <div className="mx-auto max-w-6xl px-4 pt-10 min-[480px]:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#6d28d9] via-[#8b5cf6] to-[#a855f7]">
          <ReelArt className="pointer-events-none absolute -start-8 top-1/2 size-44 -translate-y-1/2 opacity-60" />
          <ReelArt className="pointer-events-none absolute -end-10 -top-12 size-40 opacity-25" />
          <div className="relative flex flex-col gap-5 p-7 min-[560px]:flex-row min-[560px]:items-center min-[560px]:justify-end min-[560px]:p-9">
            <div className="min-[560px]:text-right">
              <h2 id="cta-heading" className="text-[clamp(1.3rem,3.6vw,1.7rem)] font-extrabold tracking-tight text-white">
                داستان سینمایی‌ات از همین‌جا شروع می‌شود.
              </h2>
              <p className="mt-1.5 text-[13.5px] leading-6 text-white/85">
                به FilmFolio بپیوند و بخشی از جامعه‌ای عاشق فیلم باش.
              </p>
            </div>
            <button
              onClick={onLogin}
              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-[14px] font-extrabold text-[#6d28d9] transition hover:bg-white/90"
            >
              همین حالا بپیوند <ArrowLeft size={16} aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════ سکشن ۸ — فوتر ═══════════════════════ */

function SiteFooter({ onAdminLogin }: { onAdminLogin: () => void }) {
  return (
    <footer className="mt-16 border-t border-line bg-[#070912]">
      <div className="mx-auto max-w-6xl px-4 py-8 min-[480px]:px-6">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <Logo height={26} />
            <p className="mt-2 text-[12px] text-faint">ثبت کن. نقد کن. کشف کن.</p>
          </div>
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-mute" aria-label="فوتر">
            <a href="/about" className="transition hover:text-ink">درباره ما</a>
            <a href="/contact" className="transition hover:text-ink">راهنما</a>
            <a href="/contact" className="transition hover:text-ink">تماس با ما</a>
          </nav>
          <div className="flex items-center gap-2.5">
            {[
              { icon: XLogo, label: "ایکس (توییتر)" },
              { icon: InstagramLogo, label: "اینستاگرام" },
              { icon: YoutubeLogo, label: "یوتیوب" },
              { icon: DiscordLogo, label: "دیسکورد" },
            ].map((s) => (
              <a
                key={s.label}
                href="/contact"
                aria-label={s.label}
                title={s.label}
                className="grid size-9 place-items-center rounded-xl border border-line bg-card text-mute transition hover:border-accent/60 hover:text-ink"
              >
                <s.icon size={16} aria-hidden className="ph" />
              </a>
            ))}
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-5 text-[11.5px] text-faint">
          <p>© {faNum(new Date().getFullYear())} FilmFolio — تمام حقوق محفوظ است.</p>
          <button
            onClick={onAdminLogin}
            className="cursor-pointer underline decoration-line underline-offset-4 transition hover:text-accent"
          >
            مدیریت
          </button>
        </div>
      </div>
    </footer>
  );
}

/* ═══════════════════════ کامپوننت اصلی ═══════════════════════ */

/* v6.22 — پوستر معتبر: فایل محلیِ مانیفست، یا نشانی مطلقِ آپلودی (مدیریت پوسترها/انتخابگر TMDB).
   برای آپلودی‌ها مسیر بازنویسی نمی‌شود تا همان نشانیِ ذخیره‌شده در overlay نمایش داده شود. */
const hasRealPoster = (it: Item | null | undefined): boolean =>
  !!it && (LOCAL_POSTERS.has(it.id) || /^https?:\/\//i.test(it.poster ?? ""));
const withRealPosterPath = (it: Item): Item =>
  /^https?:\/\//i.test(it.poster ?? "")
    ? it
    : LOCAL_POSTERS.has(it.id)
      ? { ...it, poster: `/posters/${it.id}.jpg` }
      : it;

export default function Landing({
  me,
  onOpen,
  onLogin,
  onLogout,
  onDash,
  onUsers,
  onAdminLogin,
  onSite,
}: Props) {
  /* کاتالوگ + پوسترهای واقعاً موجود — پایهٔ همهٔ گالری‌ها
     نرمالایزِ مسیر پوستر: کاتالوگ برای برخی عنوان‌ها پسوند .png/.webp یا null دارد
     ولی فایل محلی همیشه <id>.jpg است؛ همهٔ گالری‌های صفحهٔ اصلی از مسیر نرمال‌شده
     استفاده می‌کنند تا هرگز تصویر شکسته نشان داده نشود (دادهٔ کاتالوگ دست‌نخورده می‌ماند) */
  const data = useMemo(() => {
    const local = withRealPosterPath;
    const items = catalog();
    const withPosters = items.filter(hasRealPoster).map(local);
    const popular = withPosters
      .filter((it) => it.imdb != null)
      .sort((a, b) => (b.imdb ?? 0) - (a.imdb ?? 0) || (b.imdbVotes ?? 0) - (a.imdbVotes ?? 0))
      .slice(0, 6);
    /* v6.19 — «برگزیدهٔ ادمین» از site_settings — اگر ادمین چیده باشد این‌جا نشان داده می‌شود */
    const byId = new Map(items.map((it) => [it.id, local(it)]));
    const featuredIds = siteSetting<string[]>("featured_movies") ?? [];
    const featured = featuredIds
      .map((id) => byId.get(id))
      .filter((it): it is Item => !!it && hasRealPoster(it))
      .slice(0, 6);
    return { items, byId, withPosters, popular, featured };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* اعضا — فقط پروفایل‌های قابل نمایش؛ مرتب بر اساس شمار فیلم‌ها */
  const members = useMemo(() => {
    const users = loadUsers().filter((u) => u.id !== me?.id && isListedIn(u, me));
    return users
      .map((u) => ({ u, films: userStats(u.id).total }))
      .sort((a, b) => b.films - a.films);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* فالو/آنفالو واقعی — رندر با tick تازه می‌شود */
  const [, setTick] = useState(0);
  const toggleFollow = () => setTick((t) => t + 1);
  const doFollow = (targetId: string) => {
    if (!me) return;
    if (isFollowing(me.id, targetId)) unfollowUser(me.id, targetId);
    else followUser(me.id, targetId);
    toggleFollow();
  };

  /* اکتیویتی واقعی: آخرین بازخوردهای تأییدشده (کامنت/لایک) روی عنوان‌های کاتالوگ */
  const realActivities = useMemo<Activity[]>(() => {
    const out: Activity[] = [];
    for (const f of loadFeedback()) {
      if (out.length >= 4) break;
      const movie = data.byId.get(f.movieId);
      if (!movie) continue;
      const name = f.voterName || "یک عضو";
      if (f.comment && f.approved) {
        out.push({
          key: `c-${f.voter}-${f.movieId}-${f.ts}`,
          name,
          uid: f.voter,
          action: "نقد نوشت",
          time: relTime(f.ts),
          poster: movie,
          title: movie.t,
          sub: f.comment.length > 64 ? `${f.comment.slice(0, 64).trimEnd()}…` : f.comment,
          star: true,
        });
      } else if (f.vote === 1) {
        out.push({
          key: `l-${f.voter}-${f.movieId}-${f.ts}`,
          name,
          uid: f.voter,
          action: "پسندید",
          time: relTime(f.ts),
          poster: movie,
          title: movie.t,
          sub: "این فیلم را پسندید",
          star: true,
        });
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  /* کارت‌های نمونه — فقط وقتی اکتیویتی واقعی کمتر از چهار کارت است (visual example) */
  const sampleActivities = useMemo<Activity[]>(() => {
    const pool = data.withPosters;
    const pick = (i: number) => pool[(i * 7 + 3) % Math.max(1, pool.length)] ?? null;
    return [
      { key: "s1", name: "سارا", uid: null, action: "تماشا کرد", time: null, poster: pick(1), title: pick(1)?.t ?? "—", sub: "به دیاری‌شان اضافه شد", star: false },
      { key: "s2", name: "دانیال", uid: null, action: "امتیاز داد", time: null, poster: pick(2), title: pick(2)?.t ?? "—", sub: "۵٫۰", star: true },
      { key: "s3", name: "مایا", uid: null, action: "لیستی ساخت", time: null, poster: pick(3), title: "علمی‌تخیلی‌هایی که باید دید", sub: "۱۲ فیلم", star: false },
      { key: "s4", name: "الکس", uid: null, action: "نقد نوشت", time: null, poster: pick(4), title: pick(4)?.t ?? "—", sub: "شاهکار بود…", star: true },
    ];
  }, [data]);

  /* لیست‌های عمومی واقعی — async با حالت لودینگ؛ نبود/خطا → کارت نمونه */
  const [lists, setLists] = useState<ListCardData[]>([]);
  const [listsLoading, setListsLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    fetchPublicLists(50)
      .then((rows) => {
        if (!alive) return;
        const mapped = rows
          .filter((l) => l.visibility === "public" && l.items.length > 0)
          .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
          .slice(0, 2)
          .map((l) => ({
            key: l.id,
            title: l.title,
            by: handleOf(l.ownerName || "member"),
            count: l.items.length,
            posters: l.items
              .map((it) => data.byId.get(it.movieId))
              .filter((it): it is Item => hasRealPoster(it)),
            real: true,
          }))
          .filter((l) => l.posters.length > 0);
        setLists(mapped);
        setListsLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setLists([]);
        setListsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [data]);

  /* لیست‌های نمونه (visual example) — از پوسترهای واقعی کاتالوگ ساخته می‌شود */
  const sampleLists = useMemo<ListCardData[]>(() => {
    const pool = data.withPosters;
    const seg = (i: number) => pool.slice(i, i + 4);
    return [
      { key: "sl1", title: "علمی‌تخیلی‌هایی که باید دید", by: "@cinephile", count: 12, posters: seg(6), real: false },
      { key: "sl2", title: "بهترین تریلرهای روان‌شناختی", by: "@mysterylover", count: 32, posters: seg(10), real: false },
    ];
  }, [data]);

  /* قهرمان هیرو — پرکاربردترین عضو واقعی؛ پوسترها و شمارنده‌هایش از دادهٔ خودش */
  const [heroListCount, setHeroListCount] = useState<number | null>(null);
  useEffect(() => {
    const top = members[0];
    if (!top) return;
    let alive = true;
    fetchPublicLists(50)
      .then((rows) => {
        if (alive) setHeroListCount(rows.filter((l) => l.owner === top.u.id && l.visibility === "public").length);
      })
      .catch(() => {
        if (alive) setHeroListCount(0);
      });
    return () => {
      alive = false;
    };
  }, [members]);

  const topMember = useMemo(() => {
    const top = members[0];
    if (!top) return null;
    const posters = (deriveItems(loadStore(top.u.id)) as Item[])
      .filter(hasRealPoster)
      .map(withRealPosterPath)
      .sort((a, b) => (b.imdb ?? 0) - (a.imdb ?? 0))
      .slice(0, 4);
    return { u: top.u, films: top.films, followers: followersOf(top.u.id).length, lists: 0, posters };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members]);

  return (
    <div className="ff-home min-h-dvh overflow-x-hidden">
      <HomeNav me={me} onLogin={onLogin} onDash={onDash} onLogout={onLogout} onSite={onSite} />
      <main>
        <Hero
          me={me}
          onLogin={onLogin}
          onDash={onDash}
          onUsers={onUsers}
          onFollow={() => topMember && doFollow(topMember.u.id)}
          topMember={topMember}
          heroPosters={data.popular.length >= 4 ? data.popular : data.withPosters}
          heroListCount={heroListCount}
          cluster={members.slice(0, 5).map((m) => m.u)}
        />
        <Reveal>
          <HowItWorks />
        </Reveal>
        <Reveal>
          <Community realActivities={realActivities} sampleActivities={sampleActivities} onUsers={onUsers} />
        </Reveal>
        <Reveal>
          <Popular popular={data.popular} />
          {data.featured.length > 0 && <Featured items={data.featured} />}
        </Reveal>
        <Reveal>
          <ListsAndMembers
            me={me}
            lists={lists}
            listsLoading={listsLoading}
            sampleLists={sampleLists}
            members={members}
            sampleMembers={[{ name: "نگار" }, { name: "آرمان" }, { name: "سوفیا" }]}
            onLogin={onLogin}
            onOpen={onOpen}
            onUsers={onUsers}
            toggleFollow={doFollow}
          />
        </Reveal>
        <Reveal>
          <FinalCta onLogin={onLogin} />
        </Reveal>
      </main>
      <SiteFooter onAdminLogin={onAdminLogin} />
    </div>
  );
}

