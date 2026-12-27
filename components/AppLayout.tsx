"use client";

import { Bell, Cards, ChartBar, ChatCircleText, ClipboardText, Database, Eye, FilmStrip, Flag, Gear, Globe, House, ImageSquare, Key, LockSimple, MegaphoneSimple, Moon, Scroll, ShieldCheck, SignOut, Sun, UsersThree, Ticket, UserCircle, Users, X } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import ConfirmModal from "@/components/ConfirmModal";
import Logo from "@/components/Logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { faNum } from "@/lib/constants";
import { followersOf, followingOf, inboxSeenTs, ownerInbox, unreadInboxCount, type AppUser } from "@/lib/storage";
import { subscribeMyNotifications } from "@/lib/notifications";
import { getTheme, setTheme, type Theme } from "@/lib/theme";

/* بخش‌های اصلی سایت — گروه اول سایدبار */
const SECTIONS: { key: string; icon: React.ReactNode; label: string; hash: string }[] = [
  { key: "dash", icon: <House size={15} aria-hidden className="ph" />, label: "داشبورد", hash: "#/dash" },
  { key: "my-list", icon: <FilmStrip size={15} aria-hidden className="ph" />, label: "لیست فیلم و سریال من", hash: "#/my-list" },
  { key: "lists", icon: <Cards size={15} aria-hidden className="ph" />, label: "لیست‌های من", hash: "#/lists" }, // v6.0
  { key: "party", icon: <UsersThree size={15} aria-hidden className="ph" />, label: "تماشای گروهی", hash: "#/party" }, // v6.4
  { key: "follows", icon: <Users size={15} aria-hidden className="ph" />, label: "فالوها", hash: "#/follows" },
  { key: "notifications", icon: <Bell size={15} aria-hidden className="ph" />, label: "اعلان‌ها", hash: "#/notifications" },
  { key: "comments", icon: <ChatCircleText size={15} aria-hidden className="ph" />, label: "کامنت‌ها", hash: "#/comments" },
];

/* حساب من — گروه دوم سایدبار */
const ACCOUNT: { key: string; icon: React.ReactNode; label: string; hash: string }[] = [
  { key: "public", icon: <Eye size={15} aria-hidden className="ph" />, label: "پروفایل عمومی من", hash: "" }, // با آیدی کاربر ساخته می‌شود
  { key: "password", icon: <Key size={15} aria-hidden className="ph" />, label: "تغییر رمز عبور", hash: "#/password" },
  { key: "settings", icon: <Gear size={15} aria-hidden className="ph" />, label: "تنظیمات", hash: "#/settings" },
];

/* پنل مدیریت — فقط ادمین (v6.19 — بخش‌های کامل شد) */
const ADMIN: { key: string; icon: React.ReactNode; label: string; hash: string }[] = [
  { key: "site", icon: <ChartBar size={15} aria-hidden className="ph" />, label: "نمای کلی سایت", hash: "#/site" },
  { key: "site-users", icon: <UserCircle size={15} aria-hidden className="ph" />, label: "مدیریت کاربران", hash: "#/site-users" },
  { key: "site-catalog", icon: <FilmStrip size={15} aria-hidden className="ph" />, label: "کاتالوگ فیلم‌ها", hash: "#/site-catalog" }, // v6.19
  { key: "site-posters", icon: <ImageSquare size={15} aria-hidden className="ph" />, label: "مدیریت پوسترها", hash: "#/site-posters" }, // v6.22
  { key: "site-feedback", icon: <ChatCircleText size={15} aria-hidden className="ph" />, label: "نقد و بازخوردها", hash: "#/site-feedback" }, // v6.19
  { key: "site-lists", icon: <Cards size={15} aria-hidden className="ph" />, label: "لیست‌های اعضا", hash: "#/site-lists" }, // v6.19
  { key: "site-reports", icon: <Flag size={15} aria-hidden className="ph" />, label: "گزارش‌ها", hash: "#/site-reports" },
  { key: "site-featured", icon: <MegaphoneSimple size={15} aria-hidden className="ph" />, label: "برگزیدهٔ صفحهٔ اصلی", hash: "#/site-featured" }, // v6.19
  { key: "site-roles", icon: <ShieldCheck size={15} aria-hidden className="ph" />, label: "نقش‌ها و دسترسی", hash: "#/site-roles" }, // v6.19
  { key: "site-activity", icon: <Scroll size={15} aria-hidden className="ph" />, label: "فعالیت سایت", hash: "#/site-activity" },
  { key: "site-audit", icon: <ClipboardText size={15} aria-hidden className="ph" />, label: "حسابرسی مدیریتی", hash: "#/site-audit" }, // v6.19
];

/* چیدمان پنل: نوبار بالای سایت (برند + آواتار با ساب‌منوی مختصر)
   + سایدبار دسکتاپ (بخش‌های سایت، حساب من، پنل مدیریت)
   + دراور موبایل. خروج با مودال تأیید. */
export default function AppLayout({
  me,
  active, // کلید آیتم فعال برای هایلایت
  onNav, // (hash) => void
  onLogout,
  children,
}: {
  me: AppUser;
  active: string;
  onNav: (hash: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const [drawer, setDrawer] = useState(false); // دراور موبایل
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [theme, setThemeState] = useState<Theme>("dark");
  /* v6.3 — توست‌های اعلان زنده (Supabase Realtime) */
  const [toasts, setToasts] = useState<{ key: number; title: string; sub?: string }[]>([]);

  /* بعد از mount تم واقعی خوانده شود — با prerender تداخل نداشته باشد */
  useEffect(() => {
    setThemeState(getTheme());
  }, []);

  /* v6.3 — سابسکرایپشن زندهٔ اعلان‌ها: هر INSERT → توست پایین صفحه.
     اگر Realtime در Supabase فعال نشده باشد، فقط رویدادی نمی‌رسد و چیزی نمی‌شکند. */
  useEffect(() => {
    if (!me.id) return;
    const unsub = subscribeMyNotifications(me.id, (n) => {
      const p = n.payload ?? {};
      const who =
        typeof p.voter_name === "string"
          ? p.voter_name
          : typeof p.by_name === "string"
            ? p.by_name
            : "یک عضو";
      const text = typeof p.text === "string" ? p.text.slice(0, 90) : "";
      const isMention = n.type === "mention";
      /* v6.5 — سه نوع اعلان: کامنت، منشن و دعوت به اتاق تماشا */
      let title = `<ChatCircleText size={15} aria-hidden className="ph" /> کامنت جدید از ${who}`;
      let sub = text;
      if (isMention) title = `<MegaphoneSimple size={15} aria-hidden className="ph" /> ${who} تو را منشن کرد`;
      if (n.type === "party-invite") {
        title = `<Ticket size={15} aria-hidden className="ph" /> ${who} به اتاق تماشا دعوتت کرد`;
        sub =
          typeof p.movie_title === "string"
            ? `فیلم: ${p.movie_title} — کد اتاق در صفحهٔ اعلان‌ها`
            : "کد اتاق را از صفحهٔ اعلان‌ها بگیر";
      }
      setToasts((t) => [
        ...t.slice(-2),
        { key: n.id, title, sub },
      ]);
      /* v6.4 — نوتیف سیستمی مرورگر؛ فقط وقتی تب در پس‌زمینه است تا مزاحم نباشد */
      try {
        if (document.hidden && "Notification" in window && Notification.permission === "granted") {
          const note = new Notification(title, {
            body: sub || "برای دیدنش به FilmFolio برگرد",
            icon: "/icon.png",
            tag: `ff-${n.id}`,
          });
          window.setTimeout(() => note.close(), 8000);
        }
      } catch {
        /* بعضی مرورگرها بدون service worker اجازهٔ نوتیف نمی‌دهند — بی‌اهمیت */
      }
      window.setTimeout(() => setToasts((t) => t.filter((x) => x.key !== n.id)), 6500);
    });
    return unsub;
  }, [me.id]);

  const closeAll = () => {
    setDrawer(false);
  };
  const go = (hash: string) => {
    closeAll();
    onNav(hash);
  };
  const target = (it: { key: string; hash: string }) =>
    it.key === "public" ? `#/u/${encodeURIComponent(me.id)}` : it.hash;
  const followsCount = followingOf(me.id).length;
  /* نشان خوانده‌نشده برای اعلان‌ها و کامنت‌ها */
  const unreadNotifs = unreadInboxCount(me.id);
  const seenTs = inboxSeenTs(me.id);
  const unreadComments = ownerInbox(me.id).filter((f) => f.comment && f.ts > seenTs).length;
  const badgeOf = (key: string) =>
    key === "notifications" ? unreadNotifs : key === "comments" ? unreadComments : 0;

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next); // ذخیره + اعمال فوری روی html
    setThemeState(next);
  };

  const menuCls = (key: string) =>
    `flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-[13.5px] transition ${
      active === key
        ? "bg-accent/15 font-bold text-accent"
        : "text-mute hover:bg-card hover:text-ink"
    }`;

  const groupLabel = (t: string) => (
    <div className="px-3 pb-1 pt-2 text-[10.5px] font-bold text-faint">{t}</div>
  );

  /* بدنهٔ سایدبار/دراور — کارت کاربر + همهٔ گروه‌ها + خروج */
  const panelBody = (
    <>
      <div className="mb-3 flex items-center gap-3 rounded-2xl border border-line bg-card px-3 py-3">
        <Avatar uid={me.id} name={me.name} size={40} />
        <span className="min-w-0">
          <b className="block truncate text-[13.5px]" dir="auto">
            {me.name}
          </b>
          <span className="text-[11px] text-faint">
            {me.role === "admin" ? "ادمین سایت" : me.role === "moderator" ? "ناظر محتوا" : me.provider === "google" ? "اکانت گوگل" : "اکانت ایمیل/رمز"}
            {" · "}
            {faNum(followersOf(me.id).length)} فالوکننده
          </span>
        </span>
      </div>
      <nav className="flex flex-col gap-1">
        <div className="px-3 pb-1 text-[10.5px] font-bold text-faint">بخش‌های سایت</div>
        <button onClick={() => go("#/")} className={menuCls("home")}>
          <span aria-hidden><Globe size={17} aria-hidden className="ph" /></span> صفحهٔ اصلی سایت
        </button>
        {SECTIONS.map((it) => {
          const badge = badgeOf(it.key);
          return (
            <button key={it.key} onClick={() => go(it.hash)} className={menuCls(it.key)}>
              <span aria-hidden>{it.icon}</span>
              <span className="flex-1">{it.label}</span>
              {it.key === "follows" && followsCount > 0 && (
                <span className="rounded-full bg-card px-2 py-0.5 text-[10.5px] text-faint">
                  {faNum(followsCount)}
                </span>
              )}
              {badge > 0 && (
                <span className="rounded-full bg-accent px-2 py-0.5 text-[10.5px] font-bold text-accent-ink">
                  {faNum(badge)}
                </span>
              )}
            </button>
          );
        })}
      </nav>
      <nav className="mt-4 flex flex-col gap-1 border-t border-line pt-3">
        <div className="px-3 pb-1 text-[10.5px] font-bold text-faint">حساب من</div>
        {ACCOUNT.map((it) => (
          <button key={it.key} onClick={() => go(target(it))} className={menuCls(it.key)}>
            <span aria-hidden>{it.icon}</span> {it.label}
          </button>
        ))}
      </nav>
      {(me.role === "admin" || me.role === "moderator") && (
        <nav className="mt-4 flex flex-col gap-1 border-t border-line pt-3">
          <div className="px-3 pb-1 text-[10.5px] font-bold text-faint">پنل مدیریت</div>
          {/* ناظر محتوا فقط بخش گزارش‌ها را می‌بیند (v6.2) */}
          {(me.role === "moderator" ? ADMIN.filter((it) => it.key === "site-reports") : ADMIN).map((it) => (
            <button key={it.key} onClick={() => go(target(it))} className={menuCls(it.key)}>
              <span aria-hidden>{it.icon}</span> {it.label}
            </button>
          ))}
        </nav>
      )}
      <div className="mt-auto pt-5">
        <button
          onClick={() => {
            closeAll();
            setConfirmLogout(true);
          }}
          className="flex w-full items-center gap-2.5 rounded-xl border border-line bg-panel px-3 py-2.5 text-[13.5px] text-mute transition hover:border-danger hover:text-danger"
        >
          <span aria-hidden><SignOut size={17} aria-hidden className="ph" /></span> خروج از حساب
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-dvh">
      {/* نوبار بالای سایت */}
      <header className="sticky top-0 z-50 border-b border-line bg-panel/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1536px] items-center gap-2 px-3 py-2 min-[480px]:px-4 min-[900px]:px-6">
          {/* برند */}
          <button onClick={() => go("#/")} className="flex shrink-0 items-center" aria-label="FilmFolio">
            <Logo height={30} />
          </button>

          {/* همبرگر موبایل */}
          <button
            onClick={() => {
              closeAll();
              setDrawer(true);
            }}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-card text-[16px] lg:hidden"
            aria-label="باز کردن منو"
          >
            ☰
          </button>

          {/* دکمهٔ تغییر تم — ثابت در نوبار */}
          <button
            onClick={toggleTheme}
            className="ms-auto grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-card text-[15px] transition hover:border-accent"
            aria-label={theme === "dark" ? "تغییر به تم لایت" : "تغییر به تم دارک"}
            title={theme === "dark" ? "تم لایت ☀️" : "تم دارک 🌙"}
          >
            <span aria-hidden>{theme === "dark" ? <Sun size={15} className="ph" /> : <Moon size={15} className="ph" />}</span>
          </button>

          {/* آواتار + ساب‌منوی مختصر (DropdownMenu شادcn) */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-card py-1 pe-2.5 ps-1.5 transition hover:border-accent/60"
                aria-label="منوی حساب"
              >
                <Avatar uid={me.id} name={me.name} size={32} />
                <span className="hidden max-w-[110px] truncate text-[12.5px] font-bold text-ink sm:block" dir="auto">
                  {me.name}
                </span>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="text-faint">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={() => go("#/dash")}>
                <span aria-hidden><House size={17} aria-hidden className="ph" /></span> داشبورد
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => go(target(ACCOUNT[0]))}>
                <span aria-hidden><Eye size={17} aria-hidden className="ph" /></span> پروفایل من
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => go("#/my-list")}>
                <span aria-hidden><FilmStrip size={17} aria-hidden className="ph" /></span> دیاری من
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => go("#/lists")}>
                <span aria-hidden><Cards size={17} aria-hidden className="ph" /></span> لیست‌های من
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => go("#/reviews")}>
                <span aria-hidden><ChatCircleText size={17} aria-hidden className="ph" /></span> نقد و نظرهای من
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => go("#/settings")}>
                <span aria-hidden><Gear size={17} aria-hidden className="ph" /></span> تنظیمات
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {/* v6.19 — پنل مدیریت: فقط برای ادمین، با ظاهر متمایز (بنفش + نشان نقش) */}
              {me.role === "admin" && (
                <DropdownMenuItem
                  onSelect={() => go("#/site")}
                  className="bg-accent/10 text-accent font-bold focus:bg-accent/20 focus:text-accent"
                >
                  <span aria-hidden><ShieldCheck size={17} aria-hidden className="ph" /></span>
                  <span className="flex-1">پنل مدیریت</span>
                  <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-extrabold">ADMIN</span>
                </DropdownMenuItem>
              )}
              {me.role === "moderator" && (
                <DropdownMenuItem
                  onSelect={() => go("#/site-reports")}
                  className="bg-warn/10 text-warn font-bold focus:bg-warn/20 focus:text-warn"
                >
                  <span aria-hidden><Flag size={17} aria-hidden className="ph" /></span>
                  <span className="flex-1">گزارش‌ها</span>
                  <span className="rounded-full bg-warn/20 px-2 py-0.5 text-[10px] font-extrabold">MOD</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="danger"
                onSelect={() => {
                  closeAll();
                  setConfirmLogout(true);
                }}
              >
                <span aria-hidden><SignOut size={17} aria-hidden className="ph" /></span> خروج از حساب
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1536px]">
        {/* سایدبار پنل — دسکتاپ */}
        <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col overflow-y-auto border-l border-line bg-panel/40 px-3 pb-5 pt-[68px] lg:flex">
          {panelBody}
        </aside>

        {/* v6.16.3 — key={active}: با هر ناوبری صفحه تازه سوار می‌شود و انیمیشن ورود اجرا می‌شود */}
        <main key={active} className="page-in min-w-0 flex-1 px-3 py-5 min-[480px]:px-4 min-[900px]:px-6">{children}</main>
      </div>

      {/* دراور موبایل */}
      {drawer && (
        <>
          <div
            className="drawer-fade fixed inset-0 z-[60] bg-[rgba(8,4,18,0.72)] backdrop-blur-[2px] lg:hidden"
            onClick={() => setDrawer(false)}
          />
          <aside className="drawer-in fixed inset-y-0 right-0 z-[70] flex w-[280px] max-w-[86vw] flex-col overflow-y-auto border-l border-line bg-panel px-3 py-5 lg:hidden">
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="text-[15px] font-extrabold text-ink">منو</span>
              <button
                onClick={() => setDrawer(false)}
                className="grid h-8 w-8 place-items-center rounded-lg border border-line text-[14px] text-mute"
                aria-label="بستن منو"
              >
                <X size={17} aria-hidden className="ph" />
              </button>
            </div>
            {panelBody}
          </aside>
        </>
      )}

      {/* v6.3 — توست‌های اعلان زنده؛ کلیک → صفحهٔ اعلان‌ها */}
      {toasts.length > 0 && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 z-[80] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2">
          {toasts.map((t) => (
            <button
              key={t.key}
              onClick={() => {
                setToasts((x) => x.filter((y) => y.key !== t.key));
                go("#/notifications");
              }}
              className="toast-in pointer-events-auto rounded-2xl border border-line bg-panel px-4 py-3 text-right shadow-lg transition hover:border-accent"
            >
              <b className="block text-[13px]">{t.title}</b>
              {t.sub && (
                <span className="mt-0.5 block truncate text-[12px] text-mute" dir="auto">
                  {t.sub}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* مودال تأیید خروج */}
      <ConfirmModal
        open={confirmLogout}
        title="خروج از حساب"
        message="از حساب‌ات خارج می‌شوی؟ نگران نباش، لیستت در دیتابیس امن است و با ورود دوباره از هر دستگاهی در دسترس می‌ماند."
        confirmLabel="بله، خروج"
        danger={false}
        onConfirm={() => {
          setConfirmLogout(false);
          onLogout();
        }}
        onCancel={() => setConfirmLogout(false)}
      />
    </div>
  );
}
