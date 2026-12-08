"use client";

import { useMemo } from "react";
import Avatar from "@/components/Avatar";
import { loadUsers, userStats, followersOf, type AppUser } from "@/lib/storage";
import { faNum } from "@/lib/constants";

/* صفحهٔ اصلی FilmFolio — معرفی سایت + لیست کاربران اکانت‌دار (مهمان هم می‌بیند) */
export default function Landing({
  me, // null = مهمان
  onOpen,
  onLogin,
  onLogout,
  onProfileSelf,
  onDash, // داشبورد کاربر (ساید‌بار)
  onAdminLogin, // لینک فوتر → صفحهٔ ورود جداگانهٔ ادمین
  onAdminPanel, // دکمهٔ هدر برای ادمینِ لاگین‌شده (نمای کلی سایت)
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
    return ordered.map((u) => ({ u, st: userStats(u.id), fol: followersOf(u.id).length }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const admin = cards.find((c) => c.u.role === "admin")?.u; // برای بخش ارتباط با ما

  return (
    <div className="mx-auto max-w-5xl px-4 min-[480px]:px-6">
      {/* هدر */}
      <header className="flex flex-wrap items-center justify-between gap-3 pt-6">
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="flex items-center gap-2.5"
        >
          <span className="text-2xl">🎬</span>
          <span className="text-[17px] font-extrabold tracking-wide text-ink" dir="ltr">
            FilmFolio
          </span>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {/* لینک‌های بخش‌های صفحه */}
          <a
            href="#درباره"
            className="hidden rounded-xl border border-line bg-panel px-3.5 py-2 text-[13px] text-mute transition hover:border-accent/60 hover:text-ink sm:block"
          >
            درباره ما
          </a>
          <a
            href="#تماس"
            className="hidden rounded-xl border border-line bg-panel px-3.5 py-2 text-[13px] text-mute transition hover:border-accent/60 hover:text-ink sm:block"
          >
            ارتباط با ما
          </a>
          {me ? (
            <>
              {me.role === "admin" && (
                <button
                  onClick={onAdminPanel}
                  className="rounded-xl border border-[#f6a12c55] bg-[#f6a12c14] px-3.5 py-2 text-[13px] font-bold text-[#f6b76c] transition hover:brightness-125"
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
                onClick={onProfileSelf}
                className="rounded-xl border border-line bg-panel px-3.5 py-2 text-[13px] text-mute transition hover:border-accent/60 hover:text-ink"
              >
                پروفایل من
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
                className="rounded-xl border border-line bg-panel px-4 py-2 text-[13px] text-mute transition hover:border-[#39415a] hover:text-ink"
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
        <h1 className="bg-gradient-to-l from-accent via-[#f6d98a] to-accent bg-clip-text text-[clamp(1.7rem,6vw,3rem)] font-extrabold leading-[1.5] text-transparent">
          فیلمفولیو، پورتفولیوی فیلم‌های شما
        </h1>
        <p className="mx-auto mt-4 max-w-[62ch] text-[14.5px] leading-8 text-mute">
          FilmFolio جایی است که لیست فیلم‌ها، سریال‌ها و انیمه‌های دیده‌شده‌ات را با نظر تک‌کلمه‌ای‌ات ثبت می‌کنی؛
          نظر صوتی ضبط می‌کنی، لایک می‌زنی، پروفایل شخصی می‌سازی و لیستت را با دوستانت به اشتراک می‌گذاری.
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
              className="rounded-xl border border-line bg-panel px-6 py-3 text-[14px] text-mute transition hover:border-[#39415a] hover:text-ink"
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

      {/* قابلیت‌ها */}
      <section className="mt-10 grid grid-cols-2 gap-2.5 text-center text-[12.5px] text-mute min-[640px]:grid-cols-3">
        <span className="rounded-2xl border border-line bg-panel px-3 py-4">🎞 لیست دیده‌شده‌ها</span>
        <span className="rounded-2xl border border-line bg-panel px-3 py-4">💬 نظر ۶سطحی و لایک</span>
        <span className="rounded-2xl border border-line bg-panel px-3 py-4">🎧 نظر صوتی با تشخیص متن</span>
        <span className="rounded-2xl border border-line bg-panel px-3 py-4">🧠 انتخاب شانسی 🎲</span>
        <span className="rounded-2xl border border-line bg-panel px-3 py-4">🖼 پوستر خودکار + آپلود</span>
        <span className="rounded-2xl border border-line bg-panel px-3 py-4">🔗 اشتراک‌گذاری لیست</span>
      </section>

      {/* کاربران اکانت‌دار */}
      <section id="کاربران" className="pt-14">
        <h2 className="text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">
          کاربران FilmFolio
        </h2>
        <p className="mt-1.5 text-[13.5px] leading-7 text-mute">
          {faNum(cards.length)} نفر اکانت دارند — روی کارت هر کاربر بزن تا لیست فیلم‌ها و سریال‌هایی که دیده
          را با نظراتش ببینی.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 min-[760px]:grid-cols-3">
          {cards.map(({ u, st, fol }) => {
            const isMe = me?.id === u.id;
            const isAdmin = u.role === "admin";
            return (
              <button
                key={u.id}
                onClick={() => onOpen(u.id)}
                title={`پروفایل ${u.name}`}
                className={`flex items-center gap-3.5 rounded-2xl border p-4 text-right transition hover:-translate-y-0.5 ${
                  isMe
                    ? "border-accent/70 bg-accent/5"
                    : "border-line bg-panel hover:border-[#39415a]"
                }`}
              >
                <Avatar uid={u.id} name={u.name} size={52} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <b className="text-[15px]" dir="auto">
                      {u.name}
                    </b>
                    {isMe && (
                      <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10.5px] font-bold text-accent">
                        شما
                      </span>
                    )}
                    {isAdmin && (
                      <span className="rounded-full bg-[#f6a12c1f] px-2 py-0.5 text-[10.5px] font-bold text-[#f6b76c]">
                        مدیر
                      </span>
                    )}
                    {u.provider === "google" && (
                      <span className="rounded-full bg-card px-2 py-0.5 text-[10.5px] text-faint">
                        Google
                      </span>
                    )}
                  </span>
                  <span className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-faint">
                    <span className="rounded-full bg-card px-2 py-0.5">{faNum(st.total)} عنوان</span>
                    <span className="rounded-full bg-card px-2 py-0.5">{faNum(st.noted)} نظر</span>
                    {st.liked > 0 && (
                      <span className="rounded-full bg-card px-2 py-0.5">👍 {faNum(st.liked)}</span>
                    )}
                    {fol > 0 && (
                      <span className="rounded-full bg-card px-2 py-0.5">👥 {faNum(fol)} فالوکننده</span>
                    )}
                  </span>
                </span>
                <span className="shrink-0 text-[12px] text-faint">→</span>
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
          شش‌سطحی، نظر صوتی و پروفایل عمومی. کاتالوگ سایت ۵۷۳ عنوان دارد؛ هر کاربر لیست خودش را می‌سازد،
          به لیست دوستانش فالو می‌دهد و نظراتشان را لایک می‌کند.
        </p>
        <p className="mt-2 max-w-[70ch] text-[13.5px] leading-8 text-mute">
          هدفمان ساده است: دیگر سرِ «چه‌ای ببینیم؟» معطل نمانی — لیست دوستانت را باز می‌کنی، امتیازها و
          نظراتشان را می‌بینی و از میانشان فیلم بعدی‌ات را انتخاب می‌کنی.
        </p>
      </section>

      {/* ارتباط با ما */}
      <section id="تماس" className="pt-14">
        <h2 className="text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">ارتباط با ما</h2>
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
