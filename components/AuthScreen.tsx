"use client";

import { ChatCircleText, FilmStrip, Headphones, LinkSimple } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useState } from "react";
import Logo from "@/components/Logo";
import {
  authSignUp,
  authSignIn,
  authGoogle,
  authResetEmail,
  emailByUsername,
} from "@/lib/db";
import { bootApp, dbState, logActivity } from "@/lib/storage";

type Tab = "login" | "signup" | "forgot";

const GOOGLE_LOGO = (
  <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden>
    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.5 6.1 29.5 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.5 6.1 29.5 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.7l6.2 5.2C36.9 40.4 44 35 44 24c0-1.3-.1-2.7-.4-3.9z" />
  </svg>
);

/* صفحهٔ ورود/ثبت‌نام FilmFolio — احراز هویت واقعی با Supabase Auth
   v5.0: ورود فقط با «ایمیل + رمز» (ورود با نام کاربری حذف شد — سطح حملهٔ حدس‌زدن را بالا می‌برد)؛
   ثبت‌نام با نام نمایشی + ایمیل، بازیابی رمز فقط با ایمیل، و ورود با گوگل */
export default function AuthScreen({ onAuth }: { onAuth: () => void }) {
  const [tab, setTab] = useState<Tab>("login");
  const [name, setName] = useState(""); // ثبت‌نام: نام نمایشی · ورود/بازیابی: ایمیل
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);

  const inputCls =
    "w-full rounded-xl border border-line bg-panel px-4 py-3 text-[14px] outline-none placeholder:text-faint focus:border-accent";

  const switchTab = (t: Tab) => {
    setTab(t);
    setErr("");
    setOk("");
  };

  /* بعد از ورود موفق: لایهٔ داده را از دیتابیس تازه کن و پروفایل را بگیر */
  const finishAuth = async (action: string) => {
    await bootApp(); // پروفایل من را هم داخلش می‌سازد (self-heal)
    const me = dbState().me;
    if (!me) {
      setErr("ورود انجام شد اما پروفایل ساخته نشد — دوباره امتحان کن");
      return;
    }
    logActivity(action, me.id, me.name);
    onAuth();
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErr("");
    setOk("");
    const n = name.trim();
    setBusy(true);
    try {
      if (tab === "forgot") {
        if (!n) {
          setErr("ایمیلت را بنویس");
          return;
        }
        if (!/^\S+@\S+\.\S+$/.test(n)) {
          setErr("ایمیل معتبر نیست");
          return;
        }
        const mail = n.trim().toLowerCase();
        const res = await authResetEmail(mail);
        if (!res.ok) {
          setErr(res.err ?? "ارسال لینک ممکن نشد");
          return;
        }
        setOk(`لینک بازیابی رمز به ${mail} رفت — از داخل همان ایمیل رمز جدید بگذار.`);
        return;
      }

      if (tab === "signup") {
        if (n.length < 2) {
          setErr("نام نمایشی حداقل ۲ حرف باشد");
          return;
        }
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
          setErr("ایمیل معتبر نیست");
          return;
        }
        if (pass.length < 6) {
          setErr("رمز عبور حداقل ۶ کاراکتر باشد");
          return;
        }
        if (pass2 !== pass) {
          setErr("تکرار رمز با رمز عبور یکی نیست");
          return;
        }
        // نام نمایشی تکراری؟
        const taken = await emailByUsername(n);
        if (taken) {
          setErr("این نام قبلاً ثبت شده — نام دیگری انتخاب کن");
          return;
        }
        const res = await authSignUp(n, email.trim().toLowerCase(), pass);
        if (!res.ok) {
          setErr(res.err ?? "ثبت‌نام انجام نشد");
          return;
        }
        if (res.needConfirm) {
          setOk("حساب ساخته شد ✔ یک ایمیل تأیید برایت رفت — بعد از تأیید وارد شو.");
          setPass("");
          setPass2("");
          return;
        }
        await finishAuth("signup");
        return;
      }

      /* ورود — فقط با ایمیل + رمز (v5.0) */
      if (!n || !pass) {
        setErr("ایمیل و رمز عبور را وارد کن");
        return;
      }
      if (!/^\S+@\S+\.\S+$/.test(n)) {
        setErr("ایمیل معتبر نیست — ورود فقط با ایمیل انجام می‌شود");
        return;
      }
      const res = await authSignIn(n.trim().toLowerCase(), pass);
      if (!res.ok) {
        setErr(res.err ?? "ورود انجام نشد");
        return;
      }
      await finishAuth("login");
    } finally {
      setBusy(false);
    }
  };

  const googleSubmit = async () => {
    setErr("");
    setBusy(true);
    try {
      const res = await authGoogle();
      if (!res.ok) setErr(res.err ?? "ورود با گوگل ممکن نشد");
      // اگر اوکی بود مرورگر به صفحهٔ گوگل می‌رود و برگشتش با onAuthStateChange مدیریت می‌شود
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center px-4 py-10 min-[480px]:px-6">
      {/* برند — کلیک روی لوگو → صفحهٔ اصلی سایت */}
      <header className="mb-8 text-center">
        <div className="mb-3 flex items-center justify-center">
          <a
            href="#/"
            title="بازگشت به صفحهٔ اصلی"
            aria-label="FilmFolio — بازگشت به صفحهٔ اصلی"
            className="rounded-xl transition hover:opacity-80"
          >
            <Logo height={52} />
          </a>
        </div>
        <h1 className="bg-gradient-to-l from-accent via-[#ffb08f] to-accent bg-clip-text text-[clamp(1.25rem,4.5vw,1.9rem)] font-extrabold leading-relaxed text-transparent">
          پروندهٔ فیلم‌هایی که دیدی — با نظرت، برای دوستانت
        </h1>
        <a href="#/" className="mt-1.5 inline-block text-[12px] text-faint transition hover:text-accent">
          → بازگشت به صفحهٔ اصلی
        </a>
      </header>

      {/* کارت ورود/ثبت‌نام/بازیابی رمز */}
      <div className="mx-auto w-full max-w-md rounded-2xl border border-line bg-panel p-5 min-[480px]:p-7">
        {tab !== "forgot" ? (
          <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-card p-1.5">
            <button
              type="button"
              onClick={() => switchTab("login")}
              className={`rounded-lg py-2.5 text-[13.5px] font-bold transition ${
                tab === "login" ? "bg-accent text-accent-ink" : "text-mute hover:text-ink"
              }`}
            >
              ورود
            </button>
            <button
              type="button"
              onClick={() => switchTab("signup")}
              className={`rounded-lg py-2.5 text-[13.5px] font-bold transition ${
                tab === "signup" ? "bg-accent text-accent-ink" : "text-mute hover:text-ink"
              }`}
            >
              ثبت‌نام
            </button>
          </div>
        ) : (
          <div className="mb-5">
            <div className="text-[15px] font-bold text-ink">بازیابی رمز عبور</div>
            <p className="mt-1 text-[12.5px] leading-6 text-faint">
              ایمیلت را بنویس — لینک بازیابی رمز به همان ایمیل ارسال می‌شود.
            </p>
          </div>
        )}

        <form onSubmit={submit} className="flex flex-col gap-3">
          <label className="block text-[12.5px] text-mute">
            {tab === "signup" ? "نام نمایشی" : "ایمیل"}
            <input
              dir={tab === "signup" ? "auto" : "ltr"}
              type={tab === "signup" ? "text" : "email"}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tab === "signup" ? "مثلاً علی" : "you@gmail.com"}
              maxLength={60}
              className={`mt-1 ${inputCls}`}
            />
          </label>

          {tab === "signup" && (
            <label className="block text-[12.5px] text-mute">
              ایمیل
              <input
                dir="ltr"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className={`mt-1 ${inputCls}`}
              />
            </label>
          )}

          <label className="block text-[12.5px] text-mute">
            {tab === "forgot" ? "رمز جدید" : "رمز عبور"}
            <input
              dir="ltr"
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder={tab === "forgot" ? "رمز تازه‌ات" : "****"}
              className={`mt-1 ${inputCls}`}
            />
          </label>

          {tab === "signup" && (
            <label className="block text-[12.5px] text-mute">
              تکرار رمز عبور
              <input
                dir="ltr"
                type="password"
                value={pass2}
                onChange={(e) => setPass2(e.target.value)}
                placeholder="****"
                className={`mt-1 ${inputCls}`}
              />
            </label>
          )}

          {err && (
            <p className="rounded-xl border border-danger/33 bg-danger/8 px-3.5 py-2.5 text-[12.5px] text-danger-soft">
              {err}
            </p>
          )}
          {ok && (
            <p className="rounded-xl border border-success/33 bg-success/8 px-3.5 py-2.5 text-[12.5px] leading-6 text-success">
              {ok}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-1 rounded-xl bg-accent px-5 py-3 text-[14px] font-bold text-accent-ink transition hover:brightness-110 disabled:opacity-60"
          >
            {busy
              ? "لطفاً صبر کن…"
              : tab === "login"
                ? "ورود به FilmFolio"
                : tab === "signup"
                  ? "ساخت پروفایل جدید"
                  : "ارسال لینک بازیابی"}
          </button>
        </form>

        {/* ورود با گوگل + لینک بازیابی */}
        {tab !== "forgot" && (
          <>
            <div className="my-4 flex items-center gap-3 text-[11.5px] text-faint">
              <span className="h-px flex-1 bg-line" />
              یا
              <span className="h-px flex-1 bg-line" />
            </div>
            <button
              type="button"
              onClick={googleSubmit}
              disabled={busy}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-card px-5 py-3 text-[13.5px] font-bold text-ink transition hover:border-accent disabled:opacity-60"
            >
              {GOOGLE_LOGO}
              ورود با گوگل
            </button>
            {tab === "login" && (
              <button
                type="button"
                onClick={() => switchTab("forgot")}
                className="mt-3.5 w-full text-center text-[12px] text-accent hover:underline"
              >
                رمز عبورت را فراموش کردی؟
              </button>
            )}
          </>
        )}
        {tab === "forgot" && (
          <button
            type="button"
            onClick={() => switchTab("login")}
            className="mt-4 w-full text-center text-[12px] text-accent hover:underline"
          >
            → بازگشت به ورود
          </button>
        )}

        <p className="mt-4 text-center text-[11.5px] leading-6 text-faint">
          اکانت‌ها و لیست‌ها در دیتابیس امن ذخیره می‌شوند و از هر دستگاهی در دسترس‌اند؛
          رمزها رمزنگاری‌شده نگهداری می‌شوند.
        </p>
      </div>

      {/* قابلیت‌ها */}
      <div className="mx-auto mt-8 grid w-full max-w-md grid-cols-2 gap-2 text-center text-[12px] text-mute min-[480px]:grid-cols-4">
        <span className="rounded-xl border border-line bg-panel px-2 py-3"><FilmStrip size={15} aria-hidden className="ph" /> لیست دیده‌شده‌ها</span>
        <span className="rounded-xl border border-line bg-panel px-2 py-3"><ChatCircleText size={15} aria-hidden className="ph" /> نظر و لایک</span>
        <span className="rounded-xl border border-line bg-panel px-2 py-3"><Headphones size={15} aria-hidden className="ph" /> نظر صوتی</span>
        <span className="rounded-xl border border-line bg-panel px-2 py-3"><LinkSimple size={15} aria-hidden className="ph" /> اشتراک لیست</span>
      </div>
    </div>
  );
}
