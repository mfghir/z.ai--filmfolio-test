"use client";

import { Bell, Cards, CaretDown, ChatCircleText, Couch, EnvelopeSimple, FilmStrip, Headphones, ImageSquare, MagnifyingGlass, PlayCircle, Sparkle, ThumbsUp } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useMemo } from "react";
import Avatar from "@/components/Avatar";
import SiteHeader from "@/components/SiteHeader";
import Reveal from "@/components/ui/Reveal";
import { Button } from "@/components/ui/button";
import { loadUsers, loadFollows, userStats, isListedIn, type AppUser } from "@/lib/storage";
import { faNum } from "@/lib/constants";

/* صفحهٔ اصلی FilmFolio — v6.16.3 بازطراحی:
   هیرو با حباب‌های نوری و دکمهٔ نبض‌دار · نوار متحرک ژانرها · آمار زنده ·
   کارت‌های قابلیت · نوار امضا (شش‌سطحی/صوتی/خودکار) · سه گام · اتاق جمعی و
   لیست‌های مشترک · سوالات متداول · پیش‌نمایش کاربران · درباره/تماس با لینک
   صفحات مستقل. همهٔ بخش‌ها با Reveal هنگام اسکرول ظاهر می‌شوند. */

const GENRES = [
  "اکشن", "درام", "کمدی", "علمی‌تخیلی", "انیمه", "هیجان‌انگیز", "ترسناک", "عاشقانه",
  "مستند", "تاریخی", "جنایی", "خانوادگی", "ماجراجویی", "فانتزی", "ورزشی", "موسیقی",
];

const FAQS = [
  {
    q: "رایگان است؟",
    a: "بله — ثبت‌نام و همهٔ بخش‌ها رایگان است؛ بدون تبلیغ و بدون اشتراک پولی.",
  },
  {
    q: "لیستم را کی می‌بیند؟",
    a: "پیش‌فرض خصوصی است؛ خودت انتخاب می‌کنی عمومی شود، فقط فالوها ببینند، یا فقط با لینک باز باشد.",
  },
  {
    q: "اگر فیلمم در کاتالوگ نبود؟",
    a: "خودت اضافه‌اش می‌کنی — پوستر و امتیاز IMDb و خلاصهٔ داستانش خودکار پیدا می‌شود و تریلرش هم.",
  },
];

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
    <div className="min-h-dvh overflow-x-hidden">
      <SiteHeader me={me} page="home" onLogin={onLogin} onDash={onDash} onLogout={onLogout} onSite={onSite} />

      <main className="mx-auto max-w-6xl px-4 pb-4 min-[480px]:px-6">
        {/* ═══ هیرو — حباب‌های نوری + نبض دکمهٔ اصلی ═══ */}
        <section className="relative overflow-hidden pt-12 pb-2 text-center">
          <div className="blob start-[-70px] top-[-50px] size-60 bg-accent/55" aria-hidden />
          <div className="blob end-[-60px] top-10 size-56 bg-warn/35 [animation-delay:1.5s]" aria-hidden />
          <div className="blob start-1/3 top-40 size-44 bg-accent/25 [animation-delay:3s]" aria-hidden />
          <div className="relative">
            <span className="anim-in inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3.5 py-1.5 text-[12px] font-bold text-accent">
              <Sparkle size={14} aria-hidden className="ph" /> دفترچهٔ سینمایی تو، این‌جا زنده می‌شود
            </span>
            <h1 className="anim-in mt-4 bg-gradient-to-l from-accent via-[#ffb08f] to-accent bg-clip-text text-[clamp(1.7rem,6vw,3rem)] font-extrabold leading-[1.5] text-transparent [animation-delay:60ms]">
              فیلمفولیو، پورتفولیوی فیلم‌های شما
            </h1>
            <p className="anim-in mx-auto mt-4 max-w-[62ch] text-[14.5px] leading-8 text-mute [animation-delay:120ms]">
              FilmFolio جایی است که لیست فیلم‌ها، سریال‌ها و انیمه‌های دیده‌شده‌ات را با نظر تک‌کلمه‌ای‌ات ثبت می‌کنی؛
              نظر صوتی ضبط می‌کنی، پروفایل شخصی می‌سازی و لیستت را با دوستانت به اشتراک می‌گذاری — و آن‌ها هم
              با لایک و کامنت به لیستت واکنش نشان می‌دهند.
            </p>
            {!me && (
              <div className="anim-in mt-5 flex flex-wrap items-center justify-center gap-2.5 [animation-delay:180ms]">
                <Button size="lg" className="cta-pulse" onClick={onLogin}>
                  شروع کن — ساخت اکانت
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <a href="#کاربران">دیدن لیست کاربران ↓</a>
                </Button>
              </div>
            )}
            {/* صفحات عمومی با URL مستقل — برای مهمان و عضو */}
            <div className="anim-in mt-3 flex flex-wrap items-center justify-center gap-2.5 [animation-delay:240ms]">
              <Button variant="outline" asChild>
                <a href="/discover"><MagnifyingGlass size={15} aria-hidden className="ph" /> کشف عنوان‌ها</a>
              </Button>
              <Button variant="outline" asChild>
                <a href="/lists"><Cards size={15} aria-hidden className="ph" /> لیست‌های اعضا</a>
              </Button>
              <Button variant="ghost" asChild>
                <a href="/about"><Sparkle size={15} aria-hidden className="ph" /> درباره ما</a>
              </Button>
            </div>
            {/* آمارهای کیس‌استادی */}
            <div className="anim-in mt-6 flex flex-wrap items-center justify-center gap-2 text-[11.5px] text-faint [animation-delay:300ms]">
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
          </div>
        </section>

        {/* ═══ نوار متحرک ژانرها — حلقهٔ بی‌پایان ═══ */}
        <div className="marquee anim-in mt-8 [animation-delay:360ms]" dir="ltr" aria-hidden>
          <div className="marquee-track gap-2">
            {[...GENRES, ...GENRES].map((g, i) => (
              <span
                key={g + i}
                className="whitespace-nowrap rounded-full border border-line bg-panel px-4 py-1.5 text-[12px] text-mute"
              >
                {g}
              </span>
            ))}
          </div>
        </div>

        {/* ═══ آمار زندهٔ سایت ═══ */}
        <Reveal className="mt-10">
          <section className="anim-grid grid grid-cols-2 gap-2.5 text-center min-[760px]:grid-cols-4">
            {[
              { n: faNum(cards.length), l: "کاربر عضو" },
              { n: faNum(siteStats.totalTitles), l: "عنوان ثبت‌شده" },
              { n: faNum(siteStats.totalNotes), l: "نظر شخصی" },
              { n: faNum(siteStats.totalFollows), l: "فالو" },
            ].map((s) => (
              <div key={s.l} className="lift rounded-2xl border border-line bg-panel px-3 py-4">
                <b className="block text-[clamp(1.3rem,4vw,1.8rem)] text-accent">{s.n}</b>
                <span className="text-[12px] text-mute">{s.l}</span>
              </div>
            ))}
          </section>
        </Reveal>

        {/* ═══ قابلیت‌ها — کارت‌های کامل ═══ */}
        <Reveal className="mt-12">
          <h2 className="text-center text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">
            همه‌چیز برای ثبت سلیقهٔ سینمایی‌ات
          </h2>
          <div className="anim-grid mt-5 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 min-[820px]:grid-cols-3">
            {[
              { icon: FilmStrip, t: "لیست دیده‌شده‌ها", d: "هر فیلم، سریال و انیمه‌ای که دیدی، با پوستر، ژانر، سال و امتیاز رسمی IMDb — همه یک‌جا." },
              { icon: ChatCircleText, t: "نظر شش‌سطحی + متن آزاد", d: "از عالی تا افتضاح امتیاز بده یا هرچه در دلت است بنویس؛ نظر دلخواه هم داری." },
              { icon: Headphones, t: "نظر صوتی", d: "به‌جای تایپ حرف بزن؛ صدایت ضبط می‌شود و هم‌زمان متنش ساخته می‌شود." },
              { icon: ThumbsUp, t: "لایک و کامنت دوستان", d: "فالوکننده‌ها به عنوان‌هایت واکنش نشان می‌دهند و زیر هر فیلم گفتگو می‌شود." },
              { icon: ImageSquare, t: "پوستر و اطلاعات خودکار", d: "پوستر، امتیاز IMDb و خلاصهٔ داستان خودشان پیدا می‌شوند؛ حتی تریلر یوتیوب." },
              { icon: Bell, t: "اعلان بازخوردها", d: "هر لایک، کامنت و فالو جدید اعلانش را می‌بینی تا چیزی از چشمت پنهان نماند." },
            ].map((f) => (
              <div key={f.t} className="lift rounded-2xl border border-line bg-panel p-4.5">
                <span className="grid size-10 place-items-center rounded-xl bg-accent/15 text-accent">
                  <f.icon size={20} aria-hidden className="ph" />
                </span>
                <h3 className="mt-2.5 text-[14px] font-extrabold">{f.t}</h3>
                <p className="mt-1 text-[12.5px] leading-7 text-mute">{f.d}</p>
              </div>
            ))}
          </div>
        </Reveal>

        {/* ═══ نوار امضا — سه چیز که تماشاخانه را متمایز می‌کند ═══ */}
        <Reveal className="mt-10">
          <section className="relative overflow-hidden rounded-3xl border border-accent/40 bg-gradient-to-l from-accent/10 via-transparent to-warn/10 p-5 min-[560px]:p-7">
            <div className="blob end-[-40px] bottom-[-60px] size-44 bg-accent/30" aria-hidden />
            <h2 className="relative text-[clamp(1.2rem,4vw,1.6rem)] font-extrabold">امضای تماشاخانه</h2>
            <div className="anim-grid relative mt-4 grid grid-cols-1 gap-3 min-[640px]:grid-cols-3">
              <div className="rounded-2xl border border-line bg-panel/80 p-4">
                <ChatCircleText size={19} aria-hidden className="ph text-accent" />
                <h3 className="mt-2 text-[13.5px] font-extrabold">امتیاز شش‌سطحی</h3>
                <p className="mt-1 text-[12px] leading-6 text-mute">
                  فراتر از ستارهٔ ۱ تا ۱۰؛ شش سطح با اسم واقعی: از «عالی» تا «افتضاح» — سلیقه‌ات دقیق ثبت می‌شود.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-panel/80 p-4">
                <Headphones size={19} aria-hidden className="ph text-accent" />
                <h3 className="mt-2 text-[13.5px] font-extrabold">ویس با متن خودکار</h3>
                <p className="mt-1 text-[12px] leading-6 text-mute">
                  نظرت را بگو؛ صدایت ذخیره و هم‌زمان به متن تبدیل می‌شود تا بقیه هر دو را ببینند و بشنوند.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-panel/80 p-4">
                <PlayCircle size={19} aria-hidden className="ph text-accent" />
                <h3 className="mt-2 text-[13.5px] font-extrabold">تریلر و خلاصهٔ خودکار</h3>
                <p className="mt-1 text-[12px] leading-6 text-mute">
                  با باز کردن هر عنوان، تریلر یوتیوب و خلاصهٔ ویکی‌پدیا بدون جست‌وجو خودشان می‌آیند.
                </p>
              </div>
            </div>
          </section>
        </Reveal>

        {/* ═══ چطور کار می‌کند — سه گام ═══ */}
        <Reveal className="mt-12">
          <h2 className="text-center text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">
            چطور کار می‌کند؟
          </h2>
          <div className="anim-grid relative mt-5 grid grid-cols-1 gap-3 min-[560px]:grid-cols-3">
            <div className="lift rounded-2xl border border-line bg-panel p-5">
              <span className="grid size-10 place-items-center rounded-xl bg-accent/15 text-[18px] font-extrabold text-accent">۱</span>
              <h3 className="mt-3 text-[14.5px] font-extrabold">اکانتت را بساز</h3>
              <p className="mt-1.5 text-[12.5px] leading-7 text-mute">
                با ایمیل یا گوگل وارد شو — یک دقیقه طول می‌کشد و بعدش پروفایل عمومی‌ات آماده است.
              </p>
            </div>
            <div className="lift rounded-2xl border border-line bg-panel p-5">
              <span className="grid size-10 place-items-center rounded-xl bg-accent/15 text-[18px] font-extrabold text-accent">۲</span>
              <h3 className="mt-3 text-[14.5px] font-extrabold">لیستت را پر کن</h3>
              <p className="mt-1.5 text-[12.5px] leading-7 text-mute">
                هر فیلم و سریالی که دیدی را اضافه کن؛ نظر تک‌کلمه‌ای بده، ویس ضبط کن یا پوستر بگذار.
              </p>
            </div>
            <div className="lift rounded-2xl border border-line bg-panel p-5">
              <span className="grid size-10 place-items-center rounded-xl bg-accent/15 text-[18px] font-extrabold text-accent">۳</span>
              <h3 className="mt-3 text-[14.5px] font-extrabold">با دوستانت به‌اشتراک بگذار</h3>
              <p className="mt-1.5 text-[12.5px] leading-7 text-mute">
                لینک لیستت را بفرست؛ دوستانت فالو می‌کنند، به فیلم‌هایت لایک و کامنت می‌زنند و اعلانش را می‌بینی.
              </p>
            </div>
          </div>
        </Reveal>

        {/* ═══ اتاق جمعی + لیست‌های مشترک ═══ */}
        <Reveal className="mt-10">
          <section className="grid grid-cols-1 gap-3 min-[760px]:grid-cols-2">
            <div className="lift relative overflow-hidden rounded-3xl border border-line bg-panel p-5 min-[560px]:p-6">
              <div className="blob start-[-30px] bottom-[-50px] size-40 bg-accent/25" aria-hidden />
              <span className="grid size-11 place-items-center rounded-xl bg-accent/15 text-accent"><Couch size={22} aria-hidden className="ph" /></span>
              <h3 className="mt-3 text-[15px] font-extrabold">اتاق تماشای جمعی 🍿</h3>
              <p className="mt-1.5 max-w-[46ch] text-[12.5px] leading-7 text-mute">
                با یک کد ۶ حرفی دوست‌هایت را به اتاق دعوت کن؛ همان فیلم را هم‌زمان با هم ببینید، چت کنید و
                فیلم بعدی را با رأی گیری انتخاب کنید — انگار روی یک مبل نشسته‌اید.
              </p>
            </div>
            <div className="lift relative overflow-hidden rounded-3xl border border-line bg-panel p-5 min-[560px]:p-6">
              <div className="blob end-[-30px] bottom-[-50px] size-40 bg-warn/25 [animation-delay:1.2s]" aria-hidden />
              <span className="grid size-11 place-items-center rounded-xl bg-accent/15 text-accent"><Cards size={22} aria-hidden className="ph" /></span>
              <h3 className="mt-3 text-[15px] font-extrabold">لیست‌های مشترک و دسته‌دار</h3>
              <p className="mt-1.5 max-w-[46ch] text-[12.5px] leading-7 text-mute">
                علاوه بر لیست اصلی، لیست‌های موضوعی بساز («بهترین‌های دههٔ ۹۰») و سه حالت انتشار داشته باش:
                عمومی، فقط فالوها، یا فقط با لینک — با هم‌فیلمرها هم می‌توانی یک لیست مشترک بسازی.
              </p>
            </div>
          </section>
        </Reveal>

        {/* ═══ سوالات متداول ═══ */}
        <Reveal className="mt-12">
          <h2 className="text-center text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">
            سؤال‌های پرتکرار
          </h2>
          <div className="mx-auto mt-5 max-w-3xl space-y-2.5">
            {FAQS.map((f) => (
              <details key={f.q} className="faq rounded-2xl border border-line bg-panel px-4">
                <summary className="flex items-center justify-between gap-3 py-3.5 text-[13.5px] font-extrabold">
                  {f.q}
                  <CaretDown size={16} aria-hidden className="ph shrink-0 text-faint" />
                </summary>
                <p className="faq-body pb-4 text-[12.5px] leading-7 text-mute">{f.a}</p>
              </details>
            ))}
            <details className="faq rounded-2xl border border-line bg-panel px-4">
              <summary className="flex items-center justify-between gap-3 py-3.5 text-[13.5px] font-extrabold">
                سؤال دیگری داری؟
                <CaretDown size={16} aria-hidden className="ph shrink-0 text-faint" />
              </summary>
              <p className="faq-body pb-4 text-[12.5px] leading-7 text-mute">
                از صفحهٔ <a href="/contact" className="font-bold text-accent">تماس با ما</a> مستقیم به سازنده پیام بده.
              </p>
            </details>
          </div>
        </Reveal>

        {/* ═══ پیش‌نمایش کاربران — لیست کامل با صفحه‌بندی در صفحهٔ جداگانه ═══ */}
        <section id="کاربران" className="pt-14">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">کاربران FilmFolio</h2>
              <Button variant="outline" size="sm" onClick={onUsers}>
                لیست کامل کاربران ←
              </Button>
            </div>
            <p className="mt-1.5 text-[13.5px] leading-7 text-mute">
              {faNum(cards.length)} نفر اکانت دارند — روی کارت هر کاربر بزن تا لیست فیلم‌ها و نظراتش را ببینی.
            </p>
          </Reveal>
          <Reveal delay={80}>
            <div className="anim-grid mt-5 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 min-[760px]:grid-cols-3">
              {preview.map(({ u, st }) => {
                const isMe = me?.id === u.id;
                return (
                  <button
                    key={u.id}
                    onClick={() => onOpen(u.id)}
                    title={`پروفایل ${u.name}`}
                    className={`lift flex cursor-pointer flex-col items-center rounded-3xl border p-5 text-center ${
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
          </Reveal>
        </section>

        {/* ═══ درباره ما — خلاصه + لینک صفحهٔ کامل ═══ */}
        <Reveal className="mt-12">
          <section id="درباره" className="rounded-3xl border border-line bg-panel p-5 min-[560px]:p-6">
            <h2 className="text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">درباره ما</h2>
            <p className="mt-2.5 max-w-[70ch] text-[13.5px] leading-8 text-mute">
              FilmFolio یک پروژهٔ شخصی و دوستانه است: پورتفولیوی فیلم‌ها و سریال‌هایی که دیده‌ای، با امتیاز
              شش‌سطحی، نظر صوتی و پروفایل عمومی. هدفمان ساده است: دیگر سرِ «چه‌ای ببینیم؟» معطل نمانی.
            </p>
            <a href="/about" className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-accent transition hover:brightness-110">
              <Sparkle size={15} aria-hidden className="ph" /> داستان کامل و ارزش‌های ما در صفحهٔ «درباره ما» ←
            </a>
          </section>
        </Reveal>

        {/* ═══ تماس با ما — خلاصه + لینک صفحهٔ کامل ═══ */}
        <Reveal className="mt-6">
          <section id="تماس" className="rounded-3xl border border-line bg-panel p-5 min-[560px]:p-6">
            <h2 className="text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">تماس با ما</h2>
            <p className="mt-2.5 max-w-[70ch] text-[13.5px] leading-8 text-mute">
              سؤال، پیشنهاد یا مشکلی در سایت داری؟ از فرم تماس، ایمیل یا پروفایل ادمین مستقیم به سازنده پیام بده؛
              معمولاً تا ۴۸ ساعت پاسخ می‌گیریم.
            </p>
            {admin && (
              <button
                onClick={() => onOpen(admin.id)}
                className="lift mt-4 flex w-full max-w-md cursor-pointer items-center gap-3.5 rounded-2xl border border-accent/70 bg-accent/5 p-4 text-right"
              >
                <Avatar uid={admin.id} name={admin.name} size={48} />
                <span className="min-w-0 flex-1">
                  <b className="block text-[14.5px]" dir="auto">{admin.name}</b>
                  <span className="text-[12px] text-faint">ادمین سایت — از این‌جا در تماس باش</span>
                </span>
                <span className="shrink-0 text-[12px] text-faint">→</span>
              </button>
            )}
            <a href="/contact" className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-accent transition hover:brightness-110">
              <EnvelopeSimple size={15} aria-hidden className="ph" /> فرم تماس و راه‌های ارتباط در صفحهٔ «تماس با ما» ←
            </a>
          </section>
        </Reveal>

        {/* ═══ فوتر ═══ */}
        <footer className="pb-10 pt-12 text-center text-[12.5px] text-faint">
          <div className="mb-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
            <a href="/discover" className="transition hover:text-accent">کشف عنوان‌ها</a>
            <a href="/lists" className="transition hover:text-accent">لیست‌های اعضا</a>
            <a href="/about" className="transition hover:text-accent">درباره ما</a>
            <a href="/contact" className="transition hover:text-accent">تماس با ما</a>
          </div>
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
