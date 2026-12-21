"use client";

import { Bell, Cards, ChatCircleText, FilmStrip, Headphones, ImageSquare, MagnifyingGlass, ThumbsUp } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useMemo } from "react";
import Avatar from "@/components/Avatar";
import SiteHeader from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { loadUsers, loadFollows, userStats, isListedIn, type AppUser } from "@/lib/storage";
import { faNum } from "@/lib/constants";

/* صفحهٔ اصلی FilmFolio — معرفی + آمار واقعی + پیش‌نمایش کاربران
   (لیست کامل کاربران با صفحه‌بندی در صفحهٔ جداگانهٔ #/users) */
export default function Landing({
  me, // null = مهمان
  onOpen,
  onLogin,
  onLogout,
  onDash,
  onUsers, // رفتن به صفحهٔ جداگانهٔ لیست کاربران
  onAdminLogin, // لینک فوتر → صفحهٔ ورود جداگانهٔ ادمین
  onSite, // ناوبری با هش (هدر مشترک)
}: {
  me: AppUser | null;
  onOpen: (uid: string) => void;
  onLogin: () => void;
  onLogout: () => void;
  onDash: () => void;
  onUsers: () => void;
  onAdminLogin: () => void;
  onSite: (hash: string) => void;
}) {
  /* آمار هر پروفایل از دادهٔ خودش محاسبه می‌شود (کامپوننت با هر ناوبری از نو ساخته می‌شود)
     v6.16 — اعضای «فقط با لینک» و «خصوصی» در پیش‌نمایش کاربران سایت نمی‌آیند */
  const cards = useMemo(() => {
    const users = loadUsers().filter((u) => isListedIn(u, me));
    const ordered = me ? [me, ...users.filter((u) => u.id !== me.id)] : users;
    return ordered.map((u) => ({ u, st: userStats(u.id) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const admin = cards.find((c) => c.u.role === "admin")?.u; // برای بخش ارتباط با ما

  /* آمار واقعی کل سایت برای نوار آمار */
  const siteStats = useMemo(() => {
    const totalTitles = cards.reduce((s, c) => s + c.st.total, 0);
    const totalNotes = cards.reduce((s, c) => s + c.st.noted, 0);
    const totalFollows = Object.values(loadFollows()).reduce((s, l) => s + l.length, 0);
    return { totalTitles, totalNotes, totalFollows };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards]);

  const preview = cards.slice(0, 6); // پیش‌نمایش — لیست کامل در صفحهٔ کاربران

  return (
    <div className="min-h-dvh">
      <SiteHeader me={me} page="home" onLogin={onLogin} onDash={onDash} onLogout={onLogout} onSite={onSite} />

      <main className="mx-auto max-w-5xl px-4 pb-4 min-[480px]:px-6">
        {/* هیرو — معرفی FilmFolio */}
        <section className="pt-12 text-center">
          <h1 className="bg-gradient-to-l from-accent via-[#ffb08f] to-accent bg-clip-text text-[clamp(1.7rem,6vw,3rem)] font-extrabold leading-[1.5] text-transparent">
            فیلمفولیو، پورتفولیوی فیلم‌های شما
          </h1>
          <p className="mx-auto mt-4 max-w-[62ch] text-[14.5px] leading-8 text-mute">
            FilmFolio جایی است که لیست فیلم‌ها، سریال‌ها و انیمه‌های دیده‌شده‌ات را با نظر تک‌کلمه‌ای‌ات ثبت می‌کنی؛
            نظر صوتی ضبط می‌کنی، پروفایل شخصی می‌سازی و لیستت را با دوستانت به اشتراک می‌گذاری — و آن‌ها هم
            با لایک و کامنت به لیستت واکنش نشان می‌دهند.
          </p>
          {!me && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <Button size="lg" onClick={onLogin}>
                شروع کن — ساخت اکانت
              </Button>
              <Button size="lg" variant="outline" asChild>
                <a href="#کاربران">دیدن لیست کاربران ↓</a>
              </Button>
            </div>
          )}
          {/* صفحات عمومی با URL مستقل (v6.1) — برای مهمان و عضو */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
            <Button variant="outline" asChild>
              <a href="/discover"><MagnifyingGlass size={15} aria-hidden className="ph" /> کشف عنوان‌ها</a>
            </Button>
            <Button variant="outline" asChild>
              <a href="/lists"><Cards size={15} aria-hidden className="ph" /> لیست‌های اعضا</a>
            </Button>
          </div>
          {/* آمارهای کیس‌استادی */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[11.5px] text-faint">
            <span className="rounded-full border border-line bg-panel px-3 py-1.5">
              ۶۰٪ انتخاب فیلم‌شان را زیر تأثیر نظرات دیگران می‌گیرند
            </span>
            <span className="rounded-full border border-line bg-panel px-3 py-1.5">
              ۳۸٪ هفته‌ای چند فیلم می‌بینند
            </span>
            <span className="rounded-full border border-line bg-panel px-3 py-1.5">
              ۲۴٪ برای اشتراک نظرات از پلتفرم خاصی استفاده کرده‌اند
            </span>
          </div>
        </section>

        {/* آمار زندهٔ سایت */}
        <section className="mt-10 grid grid-cols-2 gap-2.5 text-center min-[760px]:grid-cols-4">
          <div className="rounded-2xl border border-line bg-panel px-3 py-4">
            <b className="block text-[clamp(1.3rem,4vw,1.8rem)] text-accent">{faNum(cards.length)}</b>
            <span className="text-[12px] text-mute">کاربر عضو</span>
          </div>
          <div className="rounded-2xl border border-line bg-panel px-3 py-4">
            <b className="block text-[clamp(1.3rem,4vw,1.8rem)] text-accent">{faNum(siteStats.totalTitles)}</b>
            <span className="text-[12px] text-mute">عنوان ثبت‌شده</span>
          </div>
          <div className="rounded-2xl border border-line bg-panel px-3 py-4">
            <b className="block text-[clamp(1.3rem,4vw,1.8rem)] text-accent">{faNum(siteStats.totalNotes)}</b>
            <span className="text-[12px] text-mute">نظر شخصی</span>
          </div>
          <div className="rounded-2xl border border-line bg-panel px-3 py-4">
            <b className="block text-[clamp(1.3rem,4vw,1.8rem)] text-accent">{faNum(siteStats.totalFollows)}</b>
            <span className="text-[12px] text-mute">فالو</span>
          </div>
        </section>

        {/* قابلیت‌ها */}
        <section className="mt-10 grid grid-cols-2 gap-2.5 text-center text-[12.5px] text-mute min-[640px]:grid-cols-3">
          <span className="rounded-2xl border border-line bg-panel px-3 py-4"><FilmStrip size={15} aria-hidden className="ph" /> لیست دیده‌شده‌ها</span>
          <span className="rounded-2xl border border-line bg-panel px-3 py-4"><ChatCircleText size={15} aria-hidden className="ph" /> نظر ۶سطحی + نظر دلخواه</span>
          <span className="rounded-2xl border border-line bg-panel px-3 py-4"><Headphones size={15} aria-hidden className="ph" /> نظر صوتی با تشخیص متن</span>
          <span className="rounded-2xl border border-line bg-panel px-3 py-4"><ThumbsUp size={15} aria-hidden className="ph" /> لایک و کامنت دوستان</span>
          <span className="rounded-2xl border border-line bg-panel px-3 py-4"><ImageSquare size={15} aria-hidden className="ph" /> پوستر خودکار + آپلود</span>
          <span className="rounded-2xl border border-line bg-panel px-3 py-4"><Bell size={15} aria-hidden className="ph" /> اعلان بازخوردها</span>
        </section>

        {/* چطور کار می‌کند — سه گام */}
        <section className="mt-12">
          <h2 className="text-center text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">
            چطور کار می‌کند؟
          </h2>
          <div className="mt-5 grid grid-cols-1 gap-3 min-[560px]:grid-cols-3">
            <div className="rounded-2xl border border-line bg-panel p-5">
              <span className="grid size-10 place-items-center rounded-xl bg-accent/15 text-[18px]">۱</span>
              <h3 className="mt-3 text-[14.5px] font-extrabold">اکانتت را بساز</h3>
              <p className="mt-1.5 text-[12.5px] leading-7 text-mute">
                با ایمیل یا گوگل وارد شو — یک دقیقه طول می‌کشد و بعدش پروفایل عمومی‌ات آماده است.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-panel p-5">
              <span className="grid size-10 place-items-center rounded-xl bg-accent/15 text-[18px]">۲</span>
              <h3 className="mt-3 text-[14.5px] font-extrabold">لیستت را پر کن</h3>
              <p className="mt-1.5 text-[12.5px] leading-7 text-mute">
                هر فیلم و سریالی که دیدی را اضافه کن؛ نظر تک‌کلمه‌ای بده، ویس ضبط کن یا پوستر بگذار.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-panel p-5">
              <span className="grid size-10 place-items-center rounded-xl bg-accent/15 text-[18px]">۳</span>
              <h3 className="mt-3 text-[14.5px] font-extrabold">با دوستانت به‌اشتراک بگذار</h3>
              <p className="mt-1.5 text-[12.5px] leading-7 text-mute">
                لینک لیستت را بفرست؛ دوستانت فالو می‌کنند، به فیلم‌هایت لایک و کامنت می‌زنند و اعلانش را می‌بینی.
              </p>
            </div>
          </div>
        </section>

        {/* پیش‌نمایش کاربران — لیست کامل با صفحه‌بندی در صفحهٔ جداگانه */}
        <section id="کاربران" className="pt-14">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">کاربران FilmFolio</h2>
            <Button variant="outline" size="sm" onClick={onUsers}>
              لیست کامل کاربران ←
            </Button>
          </div>
          <p className="mt-1.5 text-[13.5px] leading-7 text-mute">
            {faNum(cards.length)} نفر اکانت دارند — روی کارت هر کاربر بزن تا لیست فیلم‌ها و نظراتش را ببینی.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 min-[760px]:grid-cols-3">
            {preview.map(({ u, st }) => {
              const isMe = me?.id === u.id;
              return (
                <button
                  key={u.id}
                  onClick={() => onOpen(u.id)}
                  title={`پروفایل ${u.name}`}
                  className={`flex cursor-pointer flex-col items-center rounded-3xl border p-5 text-center transition hover:-translate-y-0.5 ${
                    isMe ? "border-accent/70 bg-accent/5" : "border-line bg-panel hover:border-accent"
                  }`}
                >
                  <Avatar uid={u.id} name={u.name} size={64} />
                  <span className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                    <b className="text-[15px]" dir="auto">{u.name}</b>
                    {isMe && (
                      <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10.5px] font-bold text-accent">شما</span>
                    )}
                  </span>
                  <span className="mt-2.5 flex flex-wrap justify-center gap-1.5">
                    <span className="rounded-full bg-card px-3 py-1 text-[11.5px] text-mute"><FilmStrip size={15} aria-hidden className="ph" /> {faNum(st.total)} عنوان</span>
                    <span className="rounded-full bg-card px-3 py-1 text-[11.5px] text-mute"><ChatCircleText size={15} aria-hidden className="ph" /> {faNum(st.noted)} نظر</span>
                  </span>
                  <span className="mt-3 text-[12px] text-accent">دیدن لیست ←</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* درباره ما */}
        <section id="درباره" className="pt-14">
          <h2 className="text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">درباره ما</h2>
          <p className="mt-2.5 max-w-[70ch] text-[13.5px] leading-8 text-mute">
            FilmFolio یک پروژهٔ شخصی و دوستانه است: پورتفولیوی فیلم‌ها و سریال‌هایی که دیده‌ای، با امتیاز
            شش‌سطحی، نظر صوتی و پروفایل عمومی. هر کاربر لیست خودش را می‌سازد، به لیست دوستانش فالو می‌دهد و
            با لایک و کامنت به نظراتشان واکنش نشان می‌دهد.
          </p>
          <p className="mt-2 max-w-[70ch] text-[13.5px] leading-8 text-mute">
            هدفمان ساده است: دیگر سرِ «چه‌ای ببینیم؟» معطل نمانی — لیست دوستانت را باز می‌کنی، امتیازها و
            نظراتشان را می‌بینی و از میانشان فیلم بعدی‌ات را انتخاب می‌کنی.
          </p>
        </section>

        {/* ارتباط با ما */}
        <section id="تماس" className="pt-14">
          <h2 className="text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">تماس با ما</h2>
          <p className="mt-2.5 max-w-[70ch] text-[13.5px] leading-8 text-mute">
            سؤال، پیشنهاد یا مشکلی در سایت داری؟ سریع‌ترین راه ارتباط با ما، پروفایل ادمین سایت است؛
            از کارت کاربران در همین صفحه هم می‌توانی به آن برسی.
          </p>
          {admin && (
            <button
              onClick={() => onOpen(admin.id)}
              className="mt-4 flex cursor-pointer items-center gap-3.5 rounded-2xl border border-accent/70 bg-accent/5 p-4 text-right transition hover:-translate-y-0.5"
            >
              <Avatar uid={admin.id} name={admin.name} size={48} />
              <span className="min-w-0 flex-1">
                <b className="block text-[14.5px]" dir="auto">{admin.name}</b>
                <span className="text-[12px] text-faint">ادمین سایت — از این‌جا در تماس باش</span>
              </span>
              <span className="shrink-0 text-[12px] text-faint">→</span>
            </button>
          )}
        </section>

        <footer className="pb-10 pt-12 text-center text-[12.5px] text-faint">
          <p>
            FilmFolio — پورتفولیوی فیلم‌های شما. داده‌ها در دیتابیس امن ذخیره می‌شود؛ از هر دستگاهی که وارد
            شوی، لیستت همراهت است.
          </p>
          <button
            onClick={onAdminLogin}
            className="mt-3 cursor-pointer text-[11.5px] text-faint underline decoration-line underline-offset-4 transition hover:text-accent"
          >
            ورود ادمین (پنل مدیریت)
          </button>
        </footer>
      </main>
    </div>
  );
}
