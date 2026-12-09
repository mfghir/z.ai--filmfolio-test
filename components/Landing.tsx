"use client";

import { useMemo, useState } from "react";
import Avatar from "@/components/Avatar";
import Logo from "@/components/Logo";
import { loadUsers, loadFollows, userStats, type AppUser } from "@/lib/storage";
import { faNum } from "@/lib/constants";

const USERS_PER_PAGE = 6; // درخواست کاربر: حداکثر ۶ کارت در صفحه

/* صفحهٔ اصلی FilmFolio — معرفی + آمار واقعی + کاربران با صفحه‌بندی (مهمان هم می‌بیند) */
export default function Landing({
  me, // null = مهمان
  onOpen,
  onLogin,
  onLogout,
  onProfileSelf,
  onDash, // داشبورد کاربر
  onAdminLogin, // لینک فوتر → صفحهٔ ورود جداگانهٔ ادمین
  onAdminPanel, // دکمهٔ هدر برای ادمینِ لاگین‌شده
}: {
  me: AppUser | null;
  onOpen: (uid: string) => void;
  onLogin: () => void;
  onLogout: () => void;
  onProfileSelf: () => void;
  onDash: () => void;
  onAdminLogin: () => void;
  onAdminPanel: () => void;
}) {
  /* آمار هر پروفایل از دادهٔ خودش محاسبه می‌شود (کامپوننت با هر ناوبری از نو ساخته می‌شود) */
  const cards = useMemo(() => {
    const users = loadUsers();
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

  /* صفحه‌بندی کاربران */
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(cards.length / USERS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paged = cards.slice((safePage - 1) * USERS_PER_PAGE, safePage * USERS_PER_PAGE);
  const pagesToShow = () => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const out: (number | "…")[] = [1];
    if (safePage > 3) out.push("…");
    for (let i = Math.max(2, safePage - 1); i <= Math.min(totalPages - 1, safePage + 1); i++) out.push(i);
    if (safePage < totalPages - 2) out.push("…");
    out.push(totalPages);
    return out;
  };

  const navLink =
    "hidden rounded-xl px-3 py-2 text-[13px] text-mute transition hover:text-ink sm:block";

  return (
    <div className="mx-auto max-w-5xl px-4 min-[480px]:px-6">
      {/* هدر — لوگو + لینک بخش‌ها + ورود/ثبت‌نام */}
      <header className="flex flex-wrap items-center justify-between gap-3 pt-6">
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="flex items-center"
          aria-label="FilmFolio"
        >
          <Logo height={34} />
        </button>
        <nav className="flex flex-wrap items-center gap-1">
          <a href="#کاربران" className={navLink}>
            لیست کاربران
          </a>
          <a href="#درباره" className={navLink}>
            درباره ما
          </a>
          <a href="#تماس" className={navLink}>
            تماس با ما
          </a>
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          {me ? (
            <>
              {me.role === "admin" && (
                <button
                  onClick={onAdminPanel}
                  className="rounded-xl border border-[#e54ed055] bg-[#e54ed014] px-3.5 py-2 text-[13px] font-bold text-[#f086dc] transition hover:brightness-125"
                >
                  🔒 پنل ادمین
                </button>
              )}
              <span className="rounded-full border border-line bg-panel px-3.5 py-2 text-[13px] text-mute">
                سلام، <b className="text-ink" dir="auto">{me.name}</b> 👋
              </span>
              <button
                onClick={onDash}
                className="rounded-xl bg-accent px-3.5 py-2 text-[13px] font-bold text-accent-ink"
              >
                داشبورد من
              </button>
              <button
                onClick={onLogout}
                className="rounded-xl border border-line bg-panel px-3.5 py-2 text-[13px] text-mute transition hover:border-[#f87171] hover:text-[#f87171]"
              >
                خروج
              </button>
            </>
          ) : (
            <>
              <button
                onClick={onLogin}
                className="rounded-xl border border-line bg-panel px-4 py-2 text-[13px] text-mute transition hover:border-[#453268] hover:text-ink"
              >
                ورود
              </button>
              <button
                onClick={onLogin}
                className="rounded-xl bg-accent px-4 py-2 text-[13px] font-bold text-accent-ink"
              >
                ثبت‌نام رایگان
              </button>
            </>
          )}
        </div>
      </header>

      {/* هیرو — معرفی FilmFolio */}
      <section className="pt-12 text-center">
        <h1 className="bg-gradient-to-l from-accent via-[#f7a8e8] to-accent bg-clip-text text-[clamp(1.7rem,6vw,3rem)] font-extrabold leading-[1.5] text-transparent">
          فیلمفولیو، پورتفولیوی فیلم‌های شما
        </h1>
        <p className="mx-auto mt-4 max-w-[62ch] text-[14.5px] leading-8 text-mute">
          FilmFolio جایی است که لیست فیلم‌ها، سریال‌ها و انیمه‌های دیده‌شده‌ات را با نظر تک‌کلمه‌ای‌ات ثبت می‌کنی؛
          نظر صوتی ضبط می‌کنی، پروفایل شخصی می‌سازی و لیستت را با دوستانت به اشتراک می‌گذاری — و آن‌ها هم
          با لایک و کامنت به لیستت واکنش نشان می‌دهند.
        </p>
        {!me && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              onClick={onLogin}
              className="rounded-xl bg-accent px-6 py-3 text-[14px] font-bold text-accent-ink transition hover:brightness-110"
            >
              شروع کن — ساخت اکانت
            </button>
            <a
              href="#کاربران"
              className="rounded-xl border border-line bg-panel px-6 py-3 text-[14px] text-mute transition hover:border-[#453268] hover:text-ink"
            >
              دیدن لیست کاربران ↓
            </a>
          </div>
        )}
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
        <span className="rounded-2xl border border-line bg-panel px-3 py-4">🎞 لیست دیده‌شده‌ها</span>
        <span className="rounded-2xl border border-line bg-panel px-3 py-4">💬 نظر ۶سطحی + نظر دلخواه</span>
        <span className="rounded-2xl border border-line bg-panel px-3 py-4">🎧 نظر صوتی با تشخیص متن</span>
        <span className="rounded-2xl border border-line bg-panel px-3 py-4">👍 لایک و کامنت دوستان</span>
        <span className="rounded-2xl border border-line bg-panel px-3 py-4">🖼 پوستر خودکار + آپلود</span>
        <span className="rounded-2xl border border-line bg-panel px-3 py-4">🔔 اعلان بازخوردها</span>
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

      {/* کاربران اکانت‌دار — کارت عمودی + صفحه‌بندی */}
      <section id="کاربران" className="pt-14">
        <h2 className="text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">
          کاربران FilmFolio
        </h2>
        <p className="mt-1.5 text-[13.5px] leading-7 text-mute">
          {faNum(cards.length)} نفر اکانت دارند — روی کارت هر کاربر بزن تا لیست فیلم‌ها، نظراتش و بازخورد
          بینندگانش را ببینی.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 min-[760px]:grid-cols-3">
          {paged.map(({ u, st }) => {
            const isMe = me?.id === u.id;
            return (
              <button
                key={u.id}
                onClick={() => onOpen(u.id)}
                title={`پروفایل ${u.name}`}
                className={`flex flex-col items-center rounded-3xl border p-5 text-center transition hover:-translate-y-0.5 ${
                  isMe ? "border-accent/70 bg-accent/5" : "border-line bg-panel hover:border-[#453268]"
                }`}
              >
                <Avatar uid={u.id} name={u.name} size={64} />
                <span className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                  <b className="text-[15px]" dir="auto">
                    {u.name}
                  </b>
                  {isMe && (
                    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10.5px] font-bold text-accent">
                      شما
                    </span>
                  )}
                </span>
                <span className="mt-2.5 flex flex-wrap justify-center gap-1.5 text-[11.5px]">
                  <span className="rounded-full bg-card px-3 py-1 text-mute">
                    🎞 {faNum(st.total)} عنوان
                  </span>
                  <span className="rounded-full bg-card px-3 py-1 text-mute">
                    💬 {faNum(st.noted)} نظر
                  </span>
                </span>
                <span className="mt-3 text-[12px] text-accent">دیدن لیست ←</span>
              </button>
            );
          })}
        </div>

        {/* صفحه‌بندی کاربران */}
        {totalPages > 1 && (
          <nav className="mt-6 flex flex-wrap items-center justify-center gap-1.5" aria-label="صفحه‌بندی کاربران">
            <button
              onClick={() => setPage(Math.max(1, safePage - 1))}
              disabled={safePage === 1}
              className="rounded-lg border border-line bg-panel px-3 py-1.5 text-[12.5px] text-mute transition hover:border-[#453268] disabled:opacity-40"
            >
              ‹ قبلی
            </button>
            {pagesToShow().map((p, i) =>
              p === "…" ? (
                <span key={`e${i}`} className="px-1.5 text-[12px] text-faint">…</span>
              ) : (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  aria-current={p === safePage ? "page" : undefined}
                  className={
                    p === safePage
                      ? "min-w-8 rounded-lg bg-accent px-2.5 py-1.5 text-[12.5px] font-bold text-accent-ink"
                      : "min-w-8 rounded-lg border border-line bg-panel px-2.5 py-1.5 text-[12.5px] text-mute transition hover:border-[#453268]"
                  }
                >
                  {faNum(p)}
                </button>
              )
            )}
            <button
              onClick={() => setPage(Math.min(totalPages, safePage + 1))}
              disabled={safePage === totalPages}
              className="rounded-lg border border-line bg-panel px-3 py-1.5 text-[12.5px] text-mute transition hover:border-[#453268] disabled:opacity-40"
            >
              بعدی ›
            </button>
          </nav>
        )}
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
            className="mt-4 flex items-center gap-3.5 rounded-2xl border border-accent/70 bg-accent/5 p-4 text-right transition hover:-translate-y-0.5"
          >
            <Avatar uid={admin.id} name={admin.name} size={48} />
            <span className="min-w-0 flex-1">
              <b className="block text-[14.5px]" dir="auto">
                {admin.name}
              </b>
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
          className="mt-3 text-[11.5px] text-faint underline decoration-line underline-offset-4 transition hover:text-accent"
        >
          ورود ادمین (پنل مدیریت)
        </button>
      </footer>
    </div>
  );
}
