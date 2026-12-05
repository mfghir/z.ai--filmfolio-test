"use client";

import { useState } from "react";
import Avatar from "@/components/Avatar";
import { faNum } from "@/lib/constants";
import { followersOf, followingOf, type AppUser } from "@/lib/storage";

/* آیتم‌های ساید‌بار — همهٔ صفحات کاربر */
const USER_ITEMS: { key: string; icon: string; label: string; hash: string }[] = [
  { key: "dash", icon: "🏠", label: "داشبورد", hash: "#/dash" },
  { key: "my-list", icon: "🎞", label: "لیست فیلم و سریال من", hash: "#/my-list" },
  { key: "follows", icon: "👥", label: "فالوها", hash: "#/follows" },
  { key: "public", icon: "👁", label: "پروفایل عمومی من", hash: "" }, // با آیدی کاربر ساخته می‌شود
  { key: "password", icon: "🔑", label: "تغییر رمز عبور", hash: "#/password" },
  { key: "settings", icon: "⚙️", label: "تنظیمات", hash: "#/settings" },
];

/* بخش ادمین — فقط برای حساب ادمین نشان داده می‌شود */
const ADMIN_ITEMS: { key: string; icon: string; label: string; hash: string }[] = [
  { key: "site", icon: "📊", label: "نمای کلی سایت", hash: "#/site" },
  { key: "site-users", icon: "🧑‍💼", label: "مدیریت کاربران", hash: "#/site-users" },
  { key: "site-activity", icon: "📜", label: "فعالیت سایت", hash: "#/site-activity" },
];

/* چیدمان اصلی حساب: ساید‌بار (دسکتاپ ثابت، موبایل دراور) + محتوا */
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
  const [open, setOpen] = useState(false);

  const go = (hash: string) => {
    setOpen(false);
    onNav(hash);
  };

  const itemCls = (key: string) =>
    `flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-[13.5px] transition ${
      active === key
        ? "bg-accent/15 font-bold text-accent"
        : "text-mute hover:bg-card hover:text-ink"
    }`;

  const section = (items: typeof USER_ITEMS) =>
    items.map((it) => (
      <button key={it.key} onClick={() => go(it.key === "public" ? `#/u/${encodeURIComponent(me.id)}` : it.hash)} className={itemCls(it.key)}>
        <span aria-hidden>{it.icon}</span>
        <span className="flex-1">{it.label}</span>
        {it.key === "follows" && followingOf(me.id).length > 0 && (
          <span className="rounded-full bg-card px-2 py-0.5 text-[10.5px] text-faint">
            {faNum(followingOf(me.id).length)}
          </span>
        )}
      </button>
    ));

  const sidebarBody = (
    <>
      {/* بازگشت به صفحهٔ عمومی سایت */}
      <button
        onClick={() => go("#/")}
        className="mb-3 flex w-full items-center gap-2.5 rounded-xl border border-line bg-card px-3 py-2.5 text-[13px] text-mute transition hover:border-accent/60 hover:text-ink"
      >
        <span aria-hidden>→</span> صفحهٔ اصلی سایت
      </button>

      {/* کارت کاربر */}
      <div className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-card px-3 py-3">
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
        <div className="px-3 pb-1 text-[10.5px] font-bold text-faint">حساب من</div>
        {section(USER_ITEMS)}
      </nav>

      {me.role === "admin" && (
        <nav className="mt-5 flex flex-col gap-1 border-t border-line pt-4">
          <div className="px-3 pb-1 text-[10.5px] font-bold text-faint">بخش ادمین</div>
          {section(ADMIN_ITEMS)}
        </nav>
      )}

      <div className="mt-auto pt-5">
        <button
          onClick={() => {
            setOpen(false);
            onLogout();
          }}
          className="flex w-full items-center gap-2.5 rounded-xl border border-line bg-panel px-3 py-2.5 text-[13.5px] text-mute transition hover:border-[#f87171] hover:text-[#f87171]"
        >
          <span aria-hidden>🚪</span> خروج از حساب
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-dvh">
      {/* نوار بالای موبایل */}
      <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-panel/95 px-4 py-3 backdrop-blur lg:hidden">
        <button
          onClick={() => setOpen(true)}
          className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-card text-[16px]"
          aria-label="باز کردن منو"
        >
          ☰
        </button>
        <button onClick={() => go("#/")} className="flex items-center gap-2">
          <span className="text-lg">🎬</span>
          <span className="text-[15px] font-extrabold text-ink" dir="ltr">
            FilmFolio
          </span>
        </button>
        <span className="ms-auto">
          <Avatar uid={me.id} name={me.name} size={32} />
        </span>
      </div>

      <div className="mx-auto flex max-w-[1280px]">
        {/* ساید‌بار دسکتاپ */}
        <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-l border-line bg-panel/40 px-3 py-5 lg:flex">
          {sidebarBody}
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 min-[480px]:px-6 min-[900px]:px-8">{children}</main>
      </div>

      {/* دراور موبایل */}
      {open && (
        <>
          <div className="fixed inset-0 z-40 bg-[rgba(5,7,12,0.7)] backdrop-blur-[2px] lg:hidden" onClick={() => setOpen(false)} />
          <aside className="fixed inset-y-0 right-0 z-50 flex w-[280px] max-w-[86vw] flex-col overflow-y-auto border-l border-line bg-panel px-3 py-5 lg:hidden">
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="text-[15px] font-extrabold text-ink">منو</span>
              <button
                onClick={() => setOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg border border-line text-[14px] text-mute"
                aria-label="بستن منو"
              >
                ✕
              </button>
            </div>
            {sidebarBody}
          </aside>
        </>
      )}
    </div>
  );
}
