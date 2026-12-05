"use client";

import { useState } from "react";
import { loadUsers, saveUsers, logActivity, type AppUser } from "@/lib/storage";

type Tab = "login" | "signup" | "forgot";

const GOOGLE_LOGO = (
  <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden>
    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.5 6.1 29.5 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.5 6.1 29.5 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.7l6.2 5.2C36.9 40.4 44 35 44 24c0-1.3-.1-2.7-.4-3.9z" />
  </svg>
);

/* صفحهٔ ورود/ثبت‌نام FilmFolio — نسخهٔ نمایشی (بدون سرور)
   شامل: ورود با نام کاربری و رمز، ثبت‌نام، بازیابی رمز فراموش‌شده و ورود با گوگل (شبیه‌سازی OAuth) */
export default function AuthScreen({ onAuth }: { onAuth: (u: AppUser) => void }) {
  const [tab, setTab] = useState<Tab>("login");
  const [name, setName] = useState("");
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  /* مودال شبیه‌سازی ورود با گوگل */
  const [googleOpen, setGoogleOpen] = useState(false);
  const [gEmail, setGEmail] = useState("");

  const inputCls =
    "w-full rounded-xl border border-line bg-panel px-4 py-3 text-[14px] outline-none placeholder:text-faint focus:border-accent";

  const switchTab = (t: Tab) => {
    setTab(t);
    setErr("");
    setOk("");
  };

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const n = name.trim();
    setErr("");
    setOk("");
    if (tab === "forgot") {
      const u = loadUsers().find((x) => x.name.toLowerCase() === n.toLowerCase());
      if (!u) {
        setErr("کاربری با این نام پیدا نشد");
        return;
      }
      if (u.provider === "google") {
        setErr("این اکانت با گوگل ساخته شده — از دکمهٔ «ورود با گوگل» استفاده کن");
        return;
      }
      if (pass.length < 4) {
        setErr("رمز جدید حداقل ۴ کاراکتر باشد");
        return;
      }
      if (pass2 !== pass) {
        setErr("تکرار رمز با رمز جدید یکی نیست");
        return;
      }
      const users = loadUsers().map((x) => (x.id === u.id ? { ...x, pass } : x));
      saveUsers(users);
      logActivity("reset-password", u.id, u.name);
      setOk("رمز عوض شد ✔ حالا وارد شو");
      setPass("");
      setPass2("");
      setTab("login");
      return;
    }
    if (n.length < 2) {
      setErr("نام کاربری حداقل ۲ حرف باشد");
      return;
    }
    if (pass.length < 4) {
      setErr("رمز عبور حداقل ۴ کاراکتر باشد");
      return;
    }
    const users = loadUsers();
    if (tab === "signup") {
      if (users.some((u) => u.name.toLowerCase() === n.toLowerCase())) {
        setErr("این نام قبلاً ثبت شده — وارد شو یا نام دیگری انتخاب کن");
        return;
      }
      const u: AppUser = {
        id: "usr-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        name: n,
        pass,
        provider: "local",
        email: null,
        role: "user",
        createdAt: Date.now(),
      };
      saveUsers([...users, u]);
      logActivity("signup", u.id, n);
      onAuth(u);
    } else {
      const u = users.find((x) => x.name.toLowerCase() === n.toLowerCase());
      if (!u) {
        setErr("کاربری با این نام پیدا نشد");
        return;
      }
      if (u.provider === "google") {
        setErr("این اکانت با گوگل ساخته شده — از دکمهٔ «ورود با گوگل» استفاده کن");
        return;
      }
      if (u.pass !== pass) {
        setErr("رمز عبور درست نیست — فراموشش کردی؟ از «بازیابی رمز» استفاده کن");
        return;
      }
      logActivity("login", u.id, n);
      onAuth(u);
    }
  };

  /* ورود با گوگل — شبیه‌سازی انتخاب‌گر گوگل (نسخهٔ واقعی: OAuth) */
  const googleSubmit = () => {
    const email = gEmail.trim().toLowerCase();
    setErr("");
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setErr("ایمیل معتبر نیست");
      return;
    }
    const users = loadUsers();
    const existing = users.find((u) => u.provider === "google" && u.email === email);
    if (existing) {
      logActivity("google-login", existing.id, existing.name, email);
      setGoogleOpen(false);
      onAuth(existing);
      return;
    }
    const name = email.split("@")[0].slice(0, 24) || "کاربر گوگل";
    if (users.some((u) => u.name.toLowerCase() === name.toLowerCase())) {
      setErr(`نام کاربری «${name}» قبلاً گرفته شده — با ایمیل دیگری ادامه بده`);
      return;
    }
    const u: AppUser = {
      id: "usr-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name,
      pass: "",
      provider: "google",
      email,
      role: "user",
      createdAt: Date.now(),
    };
    saveUsers([...users, u]);
    logActivity("google-login", u.id, name, email);
    setGoogleOpen(false);
    onAuth(u);
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center px-4 py-10 min-[480px]:px-6">
      {/* برند */}
      <header className="mb-8 text-center">
        <div className="mb-3 flex items-center justify-center gap-2.5">
          <span className="text-3xl">🎬</span>
          <span className="text-[clamp(1.6rem,6vw,2.4rem)] font-extrabold tracking-wide text-ink" dir="ltr">
            FilmFolio
          </span>
        </div>
        <h1 className="bg-gradient-to-l from-accent via-[#f6d98a] to-accent bg-clip-text text-[clamp(1.25rem,4.5vw,1.9rem)] font-extrabold leading-relaxed text-transparent">
          پروندهٔ فیلم‌هایی که دیدی — با نظرت، برای دوستانت
        </h1>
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
              نام کاربری‌ات را بزن و یک رمز جدید بگذار. (در نسخهٔ واقعی لینک بازیابی به ایمیل‌تان ارسال می‌شود؛
              اینجا شبیه‌سازی شده است.)
            </p>
          </div>
        )}

        <form onSubmit={submit} className="flex flex-col gap-3">
          <label className="block text-[12.5px] text-mute">
            نام کاربری
            <input
              dir="auto"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tab === "signup" ? "مثلاً علی" : "نامی که با آن ثبت‌نام کردی"}
              maxLength={30}
              className={`mt-1 ${inputCls}`}
            />
          </label>

          {tab !== "signup" && (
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
          )}

          {tab === "signup" && (
            <label className="block text-[12.5px] text-mute">
              رمز عبور
              <input
                dir="ltr"
                type="password"
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                placeholder="****"
                className={`mt-1 ${inputCls}`}
              />
            </label>
          )}

          {tab !== "login" && (
            <label className="block text-[12.5px] text-mute">
              {tab === "forgot" ? "تکرار رمز جدید" : "تکرار رمز عبور"}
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
            <p className="rounded-xl border border-[#f8717155] bg-[#f8717114] px-3.5 py-2.5 text-[12.5px] text-[#f8a1a1]">
              {err}
            </p>
          )}
          {ok && (
            <p className="rounded-xl border border-[#34d39955] bg-[#34d39914] px-3.5 py-2.5 text-[12.5px] text-[#5eead4]">
              {ok}
            </p>
          )}

          <button
            type="submit"
            className="mt-1 rounded-xl bg-accent px-5 py-3 text-[14px] font-bold text-accent-ink transition hover:brightness-110"
          >
            {tab === "login" ? "ورود به FilmFolio" : tab === "signup" ? "ساخت پروفایل جدید" : "ثبت رمز جدید"}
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
              onClick={() => {
                setGEmail("");
                setErr("");
                setGoogleOpen(true);
              }}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-card px-5 py-3 text-[13.5px] font-bold text-ink transition hover:border-[#39415a]"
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
          نسخهٔ نمایشی: کاربران و لیست‌ها فقط در حافظهٔ همین مرورگر ساخته و ذخیره می‌شوند؛
          «ورود با گوگل» هم شبیه‌سازی‌شده است (در نسخهٔ واقعی OAuth گوگل لازم است).
        </p>
      </div>

      {/* قابلیت‌ها */}
      <div className="mx-auto mt-8 grid w-full max-w-md grid-cols-2 gap-2 text-center text-[12px] text-mute min-[480px]:grid-cols-4">
        <span className="rounded-xl border border-line bg-panel px-2 py-3">🎞 لیست دیده‌شده‌ها</span>
        <span className="rounded-xl border border-line bg-panel px-2 py-3">💬 نظر و لایک</span>
        <span className="rounded-xl border border-line bg-panel px-2 py-3">🎧 نظر صوتی</span>
        <span className="rounded-xl border border-line bg-panel px-2 py-3">🔗 اشتراک لیست</span>
      </div>

      {/* مودال شبیه‌سازی ورود با گوگل */}
      {googleOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-[rgba(5,7,12,0.7)] backdrop-blur-[2px]"
            onClick={() => setGoogleOpen(false)}
          />
          <dialog
            open
            className="fixed inset-0 z-50 m-auto h-fit w-[min(92vw,400px)] rounded-2xl border border-line bg-panel p-6 text-ink"
          >
            <div className="flex items-center justify-center gap-2.5 text-[18px] font-extrabold" dir="ltr">
              {GOOGLE_LOGO}
              <span className="text-ink">Sign in with Google</span>
            </div>
            <p className="mt-3 text-center text-[12px] leading-6 text-faint">
              شبیه‌سازی صفحهٔ گوگل — ایمیل گوگل‌ات را وارد کن تا با آن اکانت ساخته/وارد شوی.
            </p>
            <label className="mt-4 block text-[12.5px] text-mute">
              ایمیل گوگل
              <input
                dir="ltr"
                type="email"
                value={gEmail}
                onChange={(e) => setGEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="mt-1 w-full rounded-xl border border-line bg-card px-4 py-3 text-[14px] outline-none placeholder:text-faint focus:border-accent"
              />
            </label>
            {err && (
              <p className="mt-2.5 rounded-xl border border-[#f8717155] bg-[#f8717114] px-3.5 py-2.5 text-[12.5px] text-[#f8a1a1]">
                {err}
              </p>
            )}
            <div className="mt-4 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setGoogleOpen(false)}
                className="rounded-xl border border-line px-4 py-2.5 text-[13px] text-mute hover:border-[#39415a]"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={googleSubmit}
                className="rounded-xl bg-accent px-5 py-2.5 text-[13px] font-bold text-accent-ink"
              >
                ادامه
              </button>
            </div>
          </dialog>
        </>
      )}
    </div>
  );
}
