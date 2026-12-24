"use client";

import { Cards, Eye, FilmStrip, Gear, House, ShieldCheck, SignOut, MagnifyingGlass, Moon, Sun, ChatCircleText, Flag } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import Logo from "@/components/Logo";
import ClearableInput from "@/components/ui/ClearableInput"; // v6.16.4 — ضربدرِ پاک‌کردن سرچ
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { followersOf, type AppUser } from "@/lib/storage";
import { getTheme, setTheme, type Theme } from "@/lib/theme";

/* هدر مشترک صفحات عمومی سایت — طبق مشخصات:
   راست: لوگو + لینک بخش‌ها · چپ: تُگل دارک/لایت (همیشه) + مهمان → ورود/ثبت‌نام، عضو → فقط عکس پروفایل با ساب‌منو
   هدر sticky است و در همهٔ صفحات عمومی ثابت می‌ماند */
export default function SiteHeader({
  me,
  page = "home", // home | users | discover | lists | search | movie | about | contact — آخرین‌ها صفحات واقعی URLدار
  onLogin,
  onDash,
  onLogout,
  onSite,
}: {
  me: AppUser | null;
  page?: "home" | "users" | "discover" | "lists" | "search" | "movie" | "about" | "contact";
  onLogin: () => void;
  onDash: () => void;
  onLogout: () => void;
  onSite: (hash: string) => void;
}) {
  /* تم — بعد از mount خوانده می‌شود تا با prerender تداخل نکند */
  const [theme, setThemeState] = useState<Theme>("dark");
  const [q, setQ] = useState(""); // متن جست‌وجوی سراسری — برای ضربدرِ پاک‌کردن (v6.16.4)
  useEffect(() => {
    setThemeState(getTheme());
  }, []);
  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    setThemeState(next);
  };

  const linkCls =
    "hidden cursor-pointer rounded-xl px-3 py-2 text-[13px] text-mute transition hover:bg-card hover:text-ink sm:block";
  /* لینک‌های واقعی URLدار — حالت فعال با پس‌زمینهٔ کارت (v6.1) */
  const realOn =
    "hidden cursor-pointer rounded-xl bg-card px-3 py-2 text-[13px] font-bold text-accent sm:block";

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-panel/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 min-[480px]:px-6">
        {/* راست: لوگو + لینک‌ها */}
        <div className="flex min-w-0 items-center gap-1.5">
          <button onClick={() => onSite("#/")} className="flex shrink-0 cursor-pointer items-center" aria-label="FilmFolio">
            <Logo height={32} />
          </button>
          <nav className="flex items-center">
            {/* v6.13 — نوبار یکسان و ثابت در همهٔ صفحات: همین شش لینک همه‌جا هستند و
                فقط هایلایتِ لینکِ فعال (bg-card) بین صفحه‌ها جابه‌جا می‌شود */}
            {[
              { label: "صفحهٔ اصلی", href: "/", page: "home" },
              { label: "کشف عنوان‌ها", href: "/discover", page: "discover" },
              { label: "لیست‌های اعضا", href: "/lists", page: "lists" },
              { label: "لیست کاربران", href: "/#/users", page: "users" },
              { label: "درباره ما", href: "/about", page: "about" }, // v6.16.3 — صفحهٔ مستقل
              { label: "تماس با ما", href: "/contact", page: "contact" }, // v6.16.3 — صفحهٔ مستقل
            ].map((l) => (
              <a key={l.href} href={l.href} className={page === l.page ? realOn : linkCls}>
                {l.label}
              </a>
            ))}
          </nav>
        </div>

        {/* جست‌وجوی سراسری — URL مستقل /search (v6.2) · v6.16.4 — ضربدرِ پاک‌کردن */}
        <form
          className="hidden min-w-0 flex-1 justify-center md:flex"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim()) window.location.href = `/search?q=${encodeURIComponent(q.trim())}`;
          }}
        >
          {/* ذره‌بین = دکمهٔ اجرا (کلیک یا Enter) · ضربدرِ کوچک = پاک‌کردن (v6.16.4) */}
          <ClearableInput
            name="q"
            dir="auto"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onClear={() => setQ("")}
            placeholder="فیلم، عضو، کد یا لیست…"
            aria-label="جست‌وجوی سراسری"
            className="w-full max-w-[240px]"
            inputClassName="h-10 text-[12.5px]"
            icon={
              <button
                type="submit"
                aria-label="اجرای جست‌وجو"
                title="جست‌وجو"
                className="grid size-7 cursor-pointer place-items-center rounded-lg bg-accent/15 text-accent transition hover:bg-accent/30"
              >
                <span aria-hidden><MagnifyingGlass size={15} aria-hidden className="ph" /></span>
              </button>
            }
          />
        </form>

        {/* چپ: تُگل تم (همیشه) + ورود/ثبت‌نام برای مهمان — فقط عکس پروفایل برای عضو */}
        <div className="flex shrink-0 items-center gap-2">
          {/* جست‌وجو در موبایل — آیکن ساده */}
          <a
            href="/search"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-card text-[15px] transition hover:border-accent md:hidden"
            aria-label="جست‌وجوی سراسری"
            title="جست‌وجو 🔎"
          >
            <span aria-hidden><MagnifyingGlass size={17} aria-hidden className="ph" /></span>
          </a>
          <button
            onClick={toggleTheme}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-card text-[15px] transition hover:border-accent"
            aria-label={theme === "dark" ? "تغییر به تم لایت" : "تغییر به تم دارک"}
            title={theme === "dark" ? "تم لایت ☀️" : "تم دارک 🌙"}
          >
            <span aria-hidden>{theme === "dark" ? <Sun size={15} className="ph" /> : <Moon size={15} className="ph" />}</span>
          </button>
          {me ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="cursor-pointer rounded-full border border-line bg-card p-1 transition hover:border-accent/60"
                  aria-label="منوی حساب"
                  title={me.name}
                >
                  <Avatar uid={me.id} name={me.name} size={34} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={() => onDash()}>
                  <span aria-hidden><House size={17} aria-hidden className="ph" /></span> داشبورد
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onSite(`#/u/${encodeURIComponent(me.id)}`)}>
                  <span aria-hidden><Eye size={17} aria-hidden className="ph" /></span> پروفایل من
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onSite("#/my-list")}>
                  <span aria-hidden><FilmStrip size={17} aria-hidden className="ph" /></span> دیاری من
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onSite("#/lists")}>
                  <span aria-hidden><Cards size={17} aria-hidden className="ph" /></span> لیست‌های من
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onSite("#/reviews")}>
                  <span aria-hidden><ChatCircleText size={17} aria-hidden className="ph" /></span> نقد و نظرهای من
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onSite("#/settings")}>
                  <span aria-hidden><Gear size={17} aria-hidden className="ph" /></span> تنظیمات
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {/* v6.19 — پنل مدیریت: فقط ادمین، با ظاهر متمایز — ناظر: گزارش‌ها */}
                {me.role === "admin" && (
                  <DropdownMenuItem
                    onSelect={() => onSite("#/site")}
                    className="bg-accent/10 text-accent font-bold focus:bg-accent/20 focus:text-accent"
                  >
                    <span aria-hidden><ShieldCheck size={17} aria-hidden className="ph" /></span>
                    <span className="flex-1">پنل مدیریت</span>
                    <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-extrabold">ADMIN</span>
                  </DropdownMenuItem>
                )}
                {me.role === "moderator" && (
                  <DropdownMenuItem
                    onSelect={() => onSite("#/site-reports")}
                    className="bg-warn/10 text-warn font-bold focus:bg-warn/20 focus:text-warn"
                  >
                    <span aria-hidden><Flag size={17} aria-hidden className="ph" /></span>
                    <span className="flex-1">گزارش‌ها</span>
                    <span className="rounded-full bg-warn/20 px-2 py-0.5 text-[10px] font-extrabold">MOD</span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="danger" onSelect={() => onLogout()}>
                  <span aria-hidden><SignOut size={17} aria-hidden className="ph" /></span> خروج از حساب
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button variant="outline" onClick={onLogin}>
                ورود
              </Button>
              <Button onClick={onLogin}>ثبت‌نام رایگان</Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/* شمارندهٔ فالوکننده — برای صفحهٔ کاربران */
export const followerCount = (uid: string) => followersOf(uid).length;
