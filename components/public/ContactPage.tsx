"use client";

import { CaretDown, ChatCircleText, Clock, EnvelopeSimple, UserCircle } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useState, type FormEvent } from "react";
import Avatar from "@/components/Avatar";
import Reveal from "@/components/ui/Reveal";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/form";
import { dbState, loadUsers, type AppUser } from "@/lib/storage";
import { ensureBooted } from "@/lib/publicData";

/* ============================================================================
   v6.16.3 — صفحهٔ «تماس با ما» — URL مستقل /contact با هدر و فوتر مشترک.
   کانال‌های ارتباط، فرم تماس (باز شدن در برنامهٔ ایمیل کاربر) و سوالات متداول.
   ┌─ توجه ──────────────────────────────────────────────────────────────────┐
   │ CONTACT_EMAIL فقط یک جای‌نگهدار است؛ ایمیل واقعی صاحب سایت را اینجا بگذار│
   └─────────────────────────────────────────────────────────────────────────┘ */
const CONTACT_EMAIL = "hello@filmfolio.ir";

const SUBJECTS = ["پیشنهاد قابلیت جدید", "گزارش مشکل فنی", "مشکل ورود یا اکانت", "همکاری و تبلیغ", "سایر"];

const FAQS = [
  {
    q: "استفاده از تماشاخانه هزینه دارد؟",
    a: "نه — ثبت‌نام و استفاده از همهٔ بخش‌ها رایگان است؛ بدون تبلیغ و بدون اشتراک پولی.",
  },
  {
    q: "لیست من پیش‌فرض چه کسانی می‌بینند؟",
    a: "لیست همهٔ اعضا پیش‌فرض خصوصی است. خودت از تنظیمات لیست انتخاب می‌کنی که عمومی باشد، فقط فالوکننده‌ها ببینند، یا فقط کسی که لینک را از تو گرفته باز کند.",
  },
  {
    q: "داده‌های من کجا ذخیره می‌شود؟",
    a: "همه‌چیز در دیتابیس امن آنلاین ذخیره می‌شود؛ با هر دستگاه و مرورگری که وارد شوی، لیست و نظراتت همراهت است. از تنظیمات می‌توانی خروجی پشتیبان هم بگیری.",
  },
  {
    q: "چطور لیستم را با دوست‌هایم به اشتراک بگذارم؟",
    a: "از صفحهٔ لیستت لینک اختصاصی می‌گیری و برایشان می‌فرستی؛ یا کاربرهایشان را فالو می‌کنی تا لیست‌ها در بخش فالوها دیده شود. برای تماشای هم‌زمان هم اتاق جمعی با کد ۶ حرفی داری.",
  },
];

export default function ContactPage() {
  /* ادمین برای کارت «سریع‌ترین راه تماس» — بعد از بوت از فهرست کاربران */
  const [admin, setAdmin] = useState<AppUser | null>(null);
  useEffect(() => {
    void ensureBooted().then(() => {
      setAdmin(loadUsers().find((u) => u.role === "admin") ?? null);
    });
  }, []);
  const go = (path: string) => {
    window.location.href = path;
  };

  /* ارسال فرم → باز شدن برنامهٔ ایمیل با موضوع و متن آماده (سایت استاتیک است) */
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget;
    const name = (f.elements.namedItem("name") as HTMLInputElement).value.trim();
    const email = (f.elements.namedItem("email") as HTMLInputElement).value.trim();
    const subject = (f.elements.namedItem("subject") as HTMLSelectElement).value;
    const body = (f.elements.namedItem("body") as HTMLTextAreaElement).value.trim();
    if (!name || !email || !body) return;
    const mail = `سلام!%0D%0A%0D%0A${encodeURIComponent(body)}%0D%0A%0D%0A— ${encodeURIComponent(name)} (${encodeURIComponent(email)})`;
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("[تماشاخانه] " + subject)}&body=${mail}`;
  };

  return (
    <div className="relative overflow-hidden">
      {/* حباب‌های نوری هیرو */}
      <div className="blob start-[-70px] top-[-30px] size-56 bg-accent/50" aria-hidden />
      <div className="blob end-[-60px] top-20 size-52 bg-warn/40 [animation-delay:1.4s]" aria-hidden />

      {/* هیرو */}
      <section className="relative pt-10 text-center anim-in">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3.5 py-1.5 text-[12px] font-bold text-accent">
          <ChatCircleText size={14} aria-hidden className="ph" /> همیشه در دسترس
        </span>
        <h1 className="mt-4 text-[clamp(1.7rem,6vw,2.6rem)] font-extrabold leading-[1.5]">
          حرفت را <span className="text-accent">به ما</span> برسان
        </h1>
        <p className="mx-auto mt-4 max-w-[58ch] text-[14px] leading-8 text-mute">
          سؤال، پیشنهاد قابلیت، گزارش مشکل یا حتی یک فیلمی که در کاتالوگ نیست — هر چیزی که بگویی،
          مستقیم به سازندهٔ سایت می‌رسد و در بهتر شدن تماشاخانه سهیم می‌شود.
        </p>
      </section>

      {/* کانال‌های ارتباط */}
      <Reveal className="mt-6">
        <section className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-3">
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="lift rounded-2xl border border-line bg-panel p-4 text-center"
          >
            <span className="mx-auto grid size-11 place-items-center rounded-xl bg-accent/15 text-accent">
              <EnvelopeSimple size={22} aria-hidden className="ph" />
            </span>
            <h3 className="mt-2.5 text-[14px] font-extrabold">ایمیل</h3>
            <p className="mt-1 text-[12px] leading-6 text-mute" dir="ltr">{CONTACT_EMAIL}</p>
          </a>
          <div className="lift rounded-2xl border border-line bg-panel p-4 text-center">
            <span className="mx-auto grid size-11 place-items-center rounded-xl bg-accent/15 text-accent">
              <Clock size={22} aria-hidden className="ph" />
            </span>
            <h3 className="mt-2.5 text-[14px] font-extrabold">زمان پاسخ</h3>
            <p className="mt-1 text-[12px] leading-6 text-mute">معمولاً حداکثر تا ۴۸ ساعت جواب می‌دهیم.</p>
          </div>
          {admin ? (
            <button
              onClick={() => go(`/#/u/${encodeURIComponent(admin.id)}`)}
              className="lift cursor-pointer rounded-2xl border border-accent/50 bg-accent/5 p-4 text-center"
            >
              <span className="mx-auto flex justify-center">
                <Avatar uid={admin.id} name={admin.name} size={44} />
              </span>
              <h3 className="mt-2.5 text-[14px] font-extrabold" dir="auto">{admin.name}</h3>
              <p className="mt-1 text-[12px] leading-6 text-mute">سازندهٔ سایت — پیام در پروفایل</p>
            </button>
          ) : (
            <a href="/#/users" className="lift rounded-2xl border border-line bg-panel p-4 text-center">
              <span className="mx-auto grid size-11 place-items-center rounded-xl bg-accent/15 text-accent">
                <UserCircle size={22} aria-hidden className="ph" />
              </span>
              <h3 className="mt-2.5 text-[14px] font-extrabold">پروفایل ادمین</h3>
              <p className="mt-1 text-[12px] leading-6 text-mute">از فهرست کاربران، پیام بده.</p>
            </a>
          )}
        </section>
      </Reveal>

      {/* فرم تماس */}
      <Reveal className="mt-10">
        <section className="rounded-3xl border border-line bg-panel p-4 min-[560px]:p-7">
          <h2 className="text-[clamp(1.2rem,4vw,1.6rem)] font-extrabold">فرم تماس</h2>
          <p className="mt-1.5 text-[12.5px] leading-7 text-mute">
            فرم زیر را پر کن؛ با زدن «ارسال» برنامهٔ ایمیل خودت با متن آماده باز می‌شود و فقط دکمهٔ ارسال را می‌زنی.
          </p>
          <form className="mt-4 grid grid-cols-1 gap-3 min-[560px]:grid-cols-2" onSubmit={send} noValidate>
            <label className="block text-[12.5px] text-mute">
              نام تو
              <Input name="name" dir="auto" maxLength={60} placeholder="مثلاً سارا" className="mt-1" required />
            </label>
            <label className="block text-[12.5px] text-mute">
              ایمیل برای پاسخ
              <Input name="email" dir="ltr" type="email" placeholder="you@example.com" className="mt-1" required />
            </label>
            <label className="block text-[12.5px] text-mute min-[560px]:col-span-2">
              موضوع
              <select name="subject" className="mt-1 w-full h-11" defaultValue={SUBJECTS[0]}>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="block text-[12.5px] text-mute min-[560px]:col-span-2">
              پیامت
              <Textarea
                name="body"
                dir="auto"
                maxLength={1200}
                placeholder="هرچه دوست داری بنویس — پیشنهاد، مشکل یا سؤال…"
                className="mt-1"
                required
              />
            </label>
            <div className="min-[560px]:col-span-2">
              <Button size="lg" type="submit" className="w-full min-[560px]:w-auto">
                <EnvelopeSimple size={17} aria-hidden className="ph" /> ارسال پیام
              </Button>
              <p className="mt-2 text-[11px] text-faint">
                با ارسال، فقط برنامهٔ ایمیل تو باز می‌شود؛ هیچ داده‌ای بدون اجازهٔ تو جایی فرستاده نمی‌شود.
              </p>
            </div>
          </form>
        </section>
      </Reveal>

      {/* سوالات متداول */}
      <Reveal className="mt-10">
        <h2 className="text-[clamp(1.2rem,4vw,1.6rem)] font-extrabold">سوالات متداول</h2>
        <div className="mt-4 space-y-2.5">
          {FAQS.map((f, i) => (
            <details key={f.q} className="faq rounded-2xl border border-line bg-panel px-4" style={{ animationDelay: `${i * 60}ms` }}>
              <summary className="flex items-center justify-between gap-3 py-3.5 text-[13.5px] font-extrabold">
                {f.q}
                <CaretDown size={16} aria-hidden className="ph shrink-0 text-faint" />
              </summary>
              <p className="faq-body pb-4 text-[12.5px] leading-7 text-mute">{f.a}</p>
            </details>
          ))}
        </div>
      </Reveal>

      <Reveal className="mt-6 pb-2 text-center">
        <p className="text-[12.5px] text-mute">
          راه دیگر: از <a href="/discover" className="font-bold text-accent">کشف عنوان‌ها</a> شروع کن و اگر عنوانی نبود، از داخل سایت «افزودن عنوان» بزن.
        </p>
      </Reveal>
    </div>
  );
}
