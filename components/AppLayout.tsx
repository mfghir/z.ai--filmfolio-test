"use client";

import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import ConfirmModal from "@/components/ConfirmModal";
import Logo from "@/components/Logo";
import { faNum } from "@/lib/constants";
import { followersOf, followingOf, inboxSeenTs, ownerInbox, unreadInboxCount, type AppUser } from "@/lib/storage";
import { getTheme, setTheme, type Theme } from "@/lib/theme";

/* بخش‌های اصلی سایت — گروه اول سایدبار */
const SECTIONS: { key: string; icon: string; label: string; hash: string }[] = [
  { key: "dash", icon: "🏠", label: "داشبورد", hash: "#/dash" },
  { key: "my-list", icon: "🎞", label: "لیست فیلم و سریال من", hash: "#/my-list" },
  { key: "follows", icon: "👥", label: "فالوها", hash: "#/follows" },
  { key: "notifications", icon: "🔔", label: "اعلان‌ها", hash: "#/notifications" },
  { key: "comments", icon: "💬", label: "کامنت‌های جدید", hash: "#/comments" },
];

/* حساب من — گروه دوم سایدبار */
const ACCOUNT: { key: string; icon: string; label: string; hash: string }[] = [
  { key: "public", icon: "👁", label: "پروفایل عمومی من", hash: "" }, // با آیدی کاربر ساخته می‌شود
  { key: "password", icon: "🔑", label: "تغییر رمز عبور", hash: "#/password" },
  { key: "settings", icon: "⚙️", label: "تنظیمات", hash: "#/settings" },
];

/* پنل مدیریت — فقط ادمین */
const ADMIN: { key: string; icon: string; label: string; hash: string }[] = [
  { key: "site", icon: "📊", label: "نمای کلی سایت", hash: "#/site" },
  { key: "site-users", icon: "🧑‍💼", label: "مدیریت کاربران", hash: "#/site-users" },
  { key: "site-activity", icon: "📜", label: "فعالیت سایت", hash: "#/site-activity" },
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
  const [menu, setMenu] = useState(false); // ساب‌منوی آواتار
  const [drawer, setDrawer] = useState(false); // دراور موبایل
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [theme, setThemeState] = useState<Theme>("dark");

  /* بعد از mount تم واقعی خوانده شود — با prerender تداخل نداشته باشد */
  useEffect(() => {
    setThemeState(getTheme());
  }, []);

  const closeAll = () => {
    setMenu(false);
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
            {me.role === "admin" ? "ادمین سایت" : me.provider === "google" ? "اکانت گوگل" : "اکانت ایمیل/رمز"}
            {" · "}
            {faNum(followersOf(me.id).length)} فالوکننده
          </span>
        </span>
      </div>
      <nav className="flex flex-col gap-1">
        <div className="px-3 pb-1 text-[10.5px] font-bold text-faint">بخش‌های سایت</div>
        <button onClick={() => go("#/")} className={menuCls("home")}>
          <span aria-hidden>🌐</span> صفحهٔ اصلی سایت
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
      {me.role === "admin" && (
        <nav className="mt-4 flex flex-col gap-1 border-t border-line pt-3">
          <div className="px-3 pb-1 text-[10.5px] font-bold text-faint">پنل مدیریت</div>
          {ADMIN.map((it) => (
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
          className="flex w-full items-center gap-2.5 rounded-xl border border-line bg-panel px-3 py-2.5 text-[13.5px] text-mute transition hover:border-[#f87171] hover:text-[#f87171]"
        >
          <span aria-hidden>🚪</span> خروج از حساب
        </button>
      </div>
    </>
  );

  /* ساب‌منوی مختصر آواتار — فقط موارد لازم */
  const avatarMenu = (
    <div className="w-[240px] max-w-[84vw] overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">
      <div className="flex items-center gap-3 border-b border-line bg-card px-4 py-3">
        <Avatar uid={me.id} name={me.name} size={36} />
        <span className="min-w-0">
          <b className="block truncate text-[13px]" dir="auto">
            {me.name}
          </b>
          <span className="text-[10.5px] text-faint">
            {me.role === "admin" ? "ادمین سایت" : me.provider === "google" ? "اکانت گوگل" : "اکانت ایمیل/رمز"}
          </span>
        </span>
      </div>
      <div className="flex flex-col gap-0.5 p-2">
        <button onClick={() => go("#/dash")} className={menuCls("dash")}>
          <span aria-hidden>🏠</span> داشبورد
        </button>
        <button onClick={() => go(target(ACCOUNT[0]))} className={menuCls("public")}>
          <span aria-hidden>👁</span> مشاهده پروفایل من
        </button>
        <button onClick={() => go("#/settings")} className={menuCls("settings")}>
          <span aria-hidden>⚙️</span> تنظیمات
        </button>
        {me.role === "admin" && (
          <button onClick={() => go("#/site")} className={menuCls("site")}>
            <span aria-hidden>🔒</span> پنل مدیریت
          </button>
        )}
        <div className="my-1 border-t border-line" />
        <button
          onClick={() => {
            closeAll();
            setConfirmLogout(true);
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-[13.5px] text-mute transition hover:bg-card hover:text-[#f87171]"
        >
          <span aria-hidden>🚪</span> خروج از حساب
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh">
      {/* نوبار بالای سایت */}
      <header className="sticky top-0 z-50 border-b border-line bg-panel/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1280px] items-center gap-2 px-4 py-2.5 min-[480px]:px-6 min-[900px]:px-8">
          {/* برند */}
          <button onClick={() => go("#/")} className="flex shrink-0 items-center" aria-label="FilmFolio">
            <Logo height={30} />
          </button>

          {/* همبرگر موبایل */}
          <button
            onClick={() => {
              setMenu(false);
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
            <span aria-hidden>{theme === "dark" ? "☀️" : "🌙"}</span>
          </button>

          {/* آواتار + ساب‌منوی مختصر */}
          <span className="relative">
            <button
              onClick={() => setMenu(!menu)}
              className="flex items-center gap-1.5 rounded-full border border-line bg-card py-1 pe-2.5 ps-1.5 transition hover:border-accent/60"
              aria-label="منوی حساب"
            >
              <Avatar uid={me.id} name={me.name} size={32} />
              <span className="hidden max-w-[110px] truncate text-[12.5px] font-bold text-ink sm:block" dir="auto">
                {me.name}
              </span>
              <span aria-hidden className="text-[10px] text-faint">
                {menu ? "▲" : "▼"}
              </span>
            </button>
            {menu && <div className="absolute top-full end-0 mt-2 z-50">{avatarMenu}</div>}
          </span>
        </div>
      </header>

      {/* پس‌زمینهٔ بستن ساب‌منو */}
      {menu && <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />}

      <div className="mx-auto flex max-w-[1280px]">
        {/* سایدبار پنل — دسکتاپ */}
        <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col overflow-y-auto border-l border-line bg-panel/40 px-3 pb-5 pt-[68px] lg:flex">
          {panelBody}
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 min-[480px]:px-6 min-[900px]:px-8">{children}</main>
      </div>

      {/* دراور موبایل */}
      {drawer && (
        <>
          <div
            className="fixed inset-0 z-[60] bg-[rgba(8,4,18,0.72)] backdrop-blur-[2px] lg:hidden"
            onClick={() => setDrawer(false)}
          />
          <aside className="fixed inset-y-0 right-0 z-[70] flex w-[280px] max-w-[86vw] flex-col overflow-y-auto border-l border-line bg-panel px-3 py-5 lg:hidden">
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="text-[15px] font-extrabold text-ink">منو</span>
              <button
                onClick={() => setDrawer(false)}
                className="grid h-8 w-8 place-items-center rounded-lg border border-line text-[14px] text-mute"
                aria-label="بستن منو"
              >
                ✕
              </button>
            </div>
            {panelBody}
          </aside>
        </>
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
