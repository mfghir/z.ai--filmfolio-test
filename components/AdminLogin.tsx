"use client";

import { LockSimple } from "@phosphor-icons/react"; // v6.14 — فسفر

import { logActivity } from "@/lib/storage";

/* صفحهٔ «ورود ادمین» — با دیتابیس واقعی، اکانت ادمین جدا ندارد.
   اولین اکانی که در FilmFolio ساخته می‌شود خودکار ادمین سایت می‌شود
   (و با SQL می‌توان کاربر دیگری را هم ادمین کرد). این صفحه فقط راهنماست. */
export default function AdminLogin({
  onHome,
  onUserLogin,
}: {
  onHome: () => void;
  onUserLogin: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center px-4 py-10 min-[480px]:px-6">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-accent/25 bg-panel p-5 shadow-[0_0_60px_rgba(246,161,44,0.06)] min-[480px]:p-7">
        {/* سربرگ مخصوص پنل */}
        <div className="mb-5 text-center">
          <span className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl border border-accent/33 bg-accent/8 text-[26px]">
            <LockSimple size={17} aria-hidden className="ph" />
          </span>
          <h1 className="text-[clamp(1.2rem,4.5vw,1.6rem)] font-extrabold leading-relaxed">
            پنل مدیریت <span dir="ltr">FilmFolio</span>
          </h1>
          <p className="mt-1.5 text-[12.5px] leading-6 text-faint">
            اکانت ادمین جدا ندارد — به این شکل ادمین می‌شوی:
          </p>
        </div>

        <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-card p-4 text-[13px] leading-7 text-mute">
          <p>
            <b className="text-ink">۱.</b> اولین اکانی که ثبت‌نام می‌کند، خودکار <b className="text-accent">ادمین سایت</b> است —
            لیستش با کاتالوگ کامل ۵۷۳ عنوان پر می‌شود و پنل مدیریت را می‌بیند.
          </p>
          <p>
            <b className="text-ink">۲.</b> اگر خواستی کاربر دیگری هم ادمین شود، در پنل Supabase (SQL Editor) اجرا کن:
            <code dir="ltr" className="mt-1 block rounded-lg bg-[#080b18] px-3 py-2 text-[11.5px] text-[#93c5fd]">
              update profiles set role = &apos;admin&apos; where username = &apos;NAME&apos;;
            </code>
          </p>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            onClick={onUserLogin}
            className="rounded-xl bg-accent px-5 py-3 text-[13.5px] font-bold text-accent-ink transition hover:brightness-110"
          >
            رفتن به صفحهٔ ورود / ثبت‌نام
          </button>
          <button
            onClick={() => {
              logActivity("admin-open", null, "مهمان", "دیدن راهنمای ادمین");
              onHome();
            }}
            className="rounded-xl border border-line bg-card px-5 py-3 text-[13px] text-mute transition hover:border-accent"
          >
            بازگشت به صفحهٔ اصلی
          </button>
        </div>
      </div>
    </div>
  );
}
