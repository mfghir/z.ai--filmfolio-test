"use client";

import { BookOpen, Cards, ChatCircleText, Couch, FilmSlate, FilmStrip, Headphones, ImageSquare, LockSimple, MagnifyingGlass, Sparkle, ThumbsUp } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import Reveal from "@/components/ui/Reveal";
import { Button } from "@/components/ui/button";
import { dbState, loadUsers, type AppUser } from "@/lib/storage";
import { ensureBooted } from "@/lib/publicData";

/* ============================================================================
   v6.16.3 — صفحهٔ «درباره ما» — URL مستقل /about با هدر و فوتر مشترک سایت.
   معرفی پروژه، ویژگی‌ها، ارزش‌ها و آمار واقعی محصول؛ با انیمیشن ورود بخش‌ها.
   ============================================================================ */

const FEATURES = [
  { icon: FilmStrip, title: "لیست دیده‌شده‌ها", desc: "هر فیلم، سریال و انیمه‌ای که دیدی در یک لیست شخصی با پوستر، ژانر و سال." },
  { icon: ChatCircleText, title: "نظر شش‌سطحی + متن آزاد", desc: "از عالی تا افتضاح در شش سطح امتیاز بده یا هرچه در دلت است بنویس." },
  { icon: Headphones, title: "نظر صوتی", desc: "به‌جای تایپ، حرف بزن؛ صدایت ضبط و هم‌زمان به متن تبدیل می‌شود." },
  { icon: ThumbsUp, title: "واکنش دوستان", desc: "فالوکننده‌هایت به فیلم‌هایت لایک می‌زنند و زیر هر عنوان گفتگو می‌کنند." },
  { icon: ImageSquare, title: "پوستر و اطلاعات خودکار", desc: "پوستر، امتیاز IMDb و خلاصهٔ داستان خودشان پیدا و ثبت می‌شوند." },
  { icon: Couch, title: "اتاق تماشای جمعی", desc: "با یک کد ۶ حرفی دوست‌هایت را دعوت کن، هم‌زمان ببینید و چت کنید." },
];

/* آمار واقعی محصول — از خود کد و کاتالوگ سایت */
const FACTS = [
  { n: "۵۷۳+", label: "عنوان آمادهٔ کاتالوگ" },
  { n: "۶", label: "سطح امتیاز شخصی" },
  { n: "۲", label: "تم دارک و لایت" },
  { n: "۰", label: "تبلیغ و هزینه" },
];

export default function AboutPage() {
  /* جلسهٔ کاربر مثل بقیهٔ صفحات عمومی از ensureBooted خوانده می‌شود؛
     بعد از بوت، فهرست کاربران هم برای پیدا کردن ادمین در دسترس است */
  const [me, setMe] = useState<AppUser | null>(null);
  const [admin, setAdmin] = useState<AppUser | null>(null);
  useEffect(() => {
    void ensureBooted().then(() => {
      setMe(dbState().me);
      setAdmin(loadUsers().find((u) => u.role === "admin") ?? null);
    });
  }, []);
  const go = (path: string) => {
    window.location.href = path;
  };
  return (
    <div className="relative overflow-hidden">
      {/* حباب‌های نوری هیرو */}
      <div className="blob start-[-60px] top-[-40px] size-56 bg-accent/60" aria-hidden />
      <div className="blob end-[-80px] top-24 size-64 bg-warn/40 [animation-delay:1.6s]" aria-hidden />

      {/* هیرو */}
      <section className="relative pt-10 text-center anim-in">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3.5 py-1.5 text-[12px] font-bold text-accent">
          <Sparkle size={14} aria-hidden className="ph" /> داستان تماشاخانه
        </span>
        <h1 className="mt-4 text-[clamp(1.7rem,6vw,2.6rem)] font-extrabold leading-[1.5]">
          ما لیست فیلم‌هایت را <span className="text-accent">دفتر خاطرات سینمایی</span> کردیم
        </h1>
        <p className="mx-auto mt-4 max-w-[62ch] text-[14px] leading-8 text-mute">
          تماشاخانه (FilmFolio) یک پروژهٔ شخصی و دوستانه است؛ جایی که تماشای فیلم را با ثبت نظر، یادداشت
          صوتی و اشتراک‌گذاری با دوستان تبدیل به یک تجربهٔ زنده می‌کند — بدون آگهی، بدون اعتراض، فقط فیلم و احساس.
        </p>
      </section>

      {/* ما کی هستیم؟ */}
      <Reveal className="mt-10">
        <section className="rounded-3xl border border-line bg-panel p-5 min-[560px]:p-7">
          <h2 className="text-[clamp(1.2rem,4vw,1.6rem)] font-extrabold">ما کی هستیم و برای چه ساخته شد؟</h2>
          <div className="mt-3 space-y-3 text-[13.5px] leading-8 text-mute">
            <p>
              همه‌چیز از یک معطلی همیشگی شروع شد: جمعه‌شب هستی، می‌خواهی فیلم ببینی و ساعت‌ها بین عنوان‌ها
              سرگردانی. جایی که نظرات دیگران پراکنده‌اند و لیست «دیده‌شده‌های خودم» هیچ‌جا یک‌جا نیست. تماشاخانه
              دقیقاً برای همین ساخته شد؛ یک پورتفولیوی سینمایی شخصی که کارش مرتب‌کردن سلیقهٔ توست.
            </p>
            <p>
              این‌جا هر عضو لیست خودش را می‌سازد: عنوان‌ها با پوستر و امتیاز رسمی IMDb خودکار ثبت می‌شوند،
              خلاصهٔ داستان از ویکی‌پدیا می‌آید و برای هر فیلم می‌توانی امتیاز شش‌سطحی بدهی، نظر بنویسی یا
              صوتی حرف بزنی. لیستت را می‌توانی خصوصی نگه داری، فقط با لینک بدهی یا برای فالوکننده‌هایت باز کنی.
            </p>
            <p>
              و وقتی لیست‌های دوستانت را فالو کنی، دیگر سرِ «چه‌ای ببینیم؟» معطل نمی‌مانی — امتیازها و
              نظراتشان را می‌بینی، از میانشان فیلم بعدی‌ات را انتخاب می‌کنی و اگر دوست داشتی در اتاق تماشای
              جمعی هم‌زمان با هم می‌بینیدش.
            </p>
          </div>
        </section>
      </Reveal>

      {/* آمار واقعی محصول */}
      <Reveal delay={60}>
        <section className="anim-grid mt-6 grid grid-cols-2 gap-2.5 text-center min-[640px]:grid-cols-4">
          {FACTS.map((f) => (
            <div key={f.label} className="lift rounded-2xl border border-line bg-panel px-3 py-4">
              <b className="block text-[clamp(1.3rem,4vw,1.8rem)] text-accent">{f.n}</b>
              <span className="text-[12px] text-mute">{f.label}</span>
            </div>
          ))}
        </section>
      </Reveal>

      {/* ویژگی‌ها */}
      <Reveal className="mt-10">
        <h2 className="text-[clamp(1.2rem,4vw,1.6rem)] font-extrabold">چه چیزهایی داخلش هست؟</h2>
        <div className="anim-grid mt-4 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 min-[820px]:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="lift rounded-2xl border border-line bg-panel p-4.5">
              <span className="grid size-10 place-items-center rounded-xl bg-accent/15 text-accent">
                <f.icon size={20} aria-hidden className="ph" />
              </span>
              <h3 className="mt-2.5 text-[14px] font-extrabold">{f.title}</h3>
              <p className="mt-1 text-[12.5px] leading-7 text-mute">{f.desc}</p>
            </div>
          ))}
        </div>
      </Reveal>

      {/* ارزش‌ها */}
      <Reveal className="mt-10">
        <h2 className="text-[clamp(1.2rem,4vw,1.6rem)] font-extrabold">سه قول ما به تو</h2>
        <div className="anim-grid mt-4 grid grid-cols-1 gap-3 min-[560px]:grid-cols-3">
          <div className="lift rounded-2xl border border-line bg-panel p-5">
            <LockSimple size={22} aria-hidden className="ph text-accent" />
            <h3 className="mt-2 text-[14px] font-extrabold">لیستت مال خودت است</h3>
            <p className="mt-1 text-[12.5px] leading-7 text-mute">
              پیش‌فرض لیست همه خصوصی است؛ تو انتخاب می‌کنی کی ببیندش — همه، فقط فالو‌ها، یا فقط کسی که لینک را دارد.
            </p>
          </div>
          <div className="lift rounded-2xl border border-line bg-panel p-5">
            <FilmSlate size={22} aria-hidden className="ph text-accent" />
            <h3 className="mt-2 text-[14px] font-extrabold">بدون تبلیغ و آشوب</h3>
            <p className="mt-1 text-[12.5px] leading-7 text-mute">
              هیچ پاپ‌آپ و بنری وسط سلیقه‌ات نمی‌آید؛ صفحه‌ها فقط درباره فیلم و نظرات‌اند.
            </p>
          </div>
          <div className="lift rounded-2xl border border-line bg-panel p-5">
            <BookOpen size={22} aria-hidden className="ph text-accent" />
            <h3 className="mt-2 text-[14px] font-extrabold">داده‌هایت همراهت است</h3>
            <p className="mt-1 text-[12.5px] leading-7 text-mute">
              همه‌چیز در دیتابیس امن ذخیره می‌شود؛ از هر دستگاهی وارد شوی لیست و نظراتت همان‌جاست و خروجی پشتیبان هم داری.
            </p>
          </div>
        </div>
      </Reveal>

      {/* ساخت‌گذشته و امروز */}
      <Reveal className="mt-10">
        <section className="grid grid-cols-1 gap-3 min-[760px]:grid-cols-2">
          <div className="lift rounded-2xl border border-line bg-panel p-5">
            <h3 className="flex items-center gap-2 text-[14.5px] font-extrabold">
              <MagnifyingGlass size={17} aria-hidden className="ph text-accent" /> کشف عنوان‌ها
            </h3>
            <p className="mt-1.5 text-[12.5px] leading-7 text-mute">
              کاتالوگ کامل سایت با فیلتر دسته، نوع و ژانر — برای مهمان‌ها هم باز است؛ بدون اکانت هم می‌توانی گش بزنی.
            </p>
            <a href="/discover" className="mt-2.5 inline-block text-[12.5px] font-bold text-accent">کشف عنوان‌ها ←</a>
          </div>
          <div className="lift rounded-2xl border border-line bg-panel p-5">
            <Cards size={22} aria-hidden className="ph text-accent" />
            <h3 className="text-[14.5px] font-extrabold">لیست‌های اعضا</h3>
            <p className="mt-1.5 text-[12.5px] leading-7 text-mute">
              لیست‌های عمومی اعضا را ورق بزن؛ از «بهترین‌های دههٔ ۹۰» تا لیست‌های شخصی با نظرات صوتی.
            </p>
            <a href="/lists" className="mt-2.5 inline-block text-[12.5px] font-bold text-accent">لیست‌های اعضا ←</a>
          </div>
        </section>
      </Reveal>

      {/* CTA + ادمین */}
      <Reveal className="mt-10">
        <section className="rounded-3xl border border-accent/50 bg-accent/5 p-6 text-center">
          <h2 className="text-[clamp(1.2rem,4vw,1.6rem)] font-extrabold">بیا لیستت را بساز</h2>
          <p className="mx-auto mt-2 max-w-[52ch] text-[13px] leading-7 text-mute">
            ثبت‌نام رایگان است و کمتر از یک دقیقه طول می‌کشد؛ بعدش پروفایل عمومی‌ات با یک لینک آماده است.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            {!me && (
              <Button size="lg" onClick={() => go("/#/auth")}>
                شروع کن — ساخت اکانت
              </Button>
            )}
            <Button size="lg" variant="outline" asChild>
              <a href="/">بازگشت به صفحهٔ اصلی</a>
            </Button>
          </div>
          {admin && (
            <button
              onClick={() => go(`/#/u/${encodeURIComponent(admin.id)}`)}
              className="mx-auto mt-5 flex w-full max-w-sm cursor-pointer items-center gap-3.5 rounded-2xl border border-line bg-panel p-3.5 text-right transition hover:border-accent"
            >
              <Avatar uid={admin.id} name={admin.name} size={40} />
              <span className="min-w-0 flex-1">
                <b className="block text-[13px]" dir="auto">{admin.name}</b>
                <span className="text-[11.5px] text-faint">سازنده و ادمین — از پروفایلم در تماس باش</span>
              </span>
              <span className="shrink-0 text-[12px] text-faint">←</span>
            </button>
          )}
        </section>
      </Reveal>
    </div>
  );
}
