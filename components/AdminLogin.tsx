"use client";

import { useState } from "react";
import { loadUsers, logActivity, type AppUser } from "@/lib/storage";

/* صفحهٔ ورود جداگانهٔ ادمین — جدا از صفحهٔ ورود کاربران عادی
   فقط حساب‌هایی که role ادمین دارند از این صفحه وارد پنل می‌شوند */
export default function AdminLogin({
  onAuth,
  onHome,
  onUserLogin,
}: {
  onAuth: (u: AppUser) => void;
  onHome: () => void;
  onUserLogin: () => void;
}) {
  const [name, setName] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const n = name.trim();
    setErr("");
    if (!n || !pass) {
      setErr("نام کاربری و رمز عبور ادمین را وارد کن");
      return;
    }
    const u = loadUsers().find((x) => x.name.toLowerCase() === n.toLowerCase());
    if (!u) {
      setErr("حسابی با این نام پیدا نشد");
      return;
    }
    if (u.role !== "admin") {
      setErr("این حساب ادمین نیست — از صفحهٔ ورود کاربران استفاده کن");
      return;
    }
    if (u.pass !== pass) {
      setErr("رمز عبور ادمین درست نیست");
      return;
    }
    logActivity("login", u.id, u.name, "ورود از صفحهٔ ادمین");
    onAuth(u);
  };

  const inputCls =
    "w-full rounded-xl border border-line bg-panel px-4 py-3 text-[14px] outline-none placeholder:text-faint focus:border-accent";

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center px-4 py-10 min-[480px]:px-6">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-[#f6a12c40] bg-panel p-5 shadow-[0_0_60px_rgba(246,161,44,0.06)] min-[480px]:p-7">
        {/* سربرگ مخصوص پنل */}
        <div className="mb-6 text-center">
          <span className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl border border-[#f6a12c55] bg-[#f6a12c14] text-[26px]">
            🔒
          </span>
          <h1 className="text-[clamp(1.2rem,4.5vw,1.6rem)] font-extrabold leading-relaxed">
            پنل مدیریت <span dir="ltr">FilmFolio</span>
          </h1>
          <p className="mt-1.5 text-[12.5px] leading-6 text-faint">
            ورود مخصوص ادمین — جدا از ورود کاربران عادی
          </p>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-3">
          <label className="block text-[12.5px] text-mute">
            نام کاربری ادمین
            <input
              dir="auto"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="نام کاربری ادمین"
              maxLength={30}
              className={`mt-1 ${inputCls}`}
            />
          </label>
          <label className="block text-[12.5px] text-mute">
            رمز عبور ادمین
            <input
              dir="ltr"
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="****"
              className={`mt-1 ${inputCls}`}
            />
          </label>

          {err && (
            <p className="rounded-xl border border-[#f8717155] bg-[#f8717114] px-3.5 py-2.5 text-[12.5px] text-[#f8a1a1]">
              {err}
            </p>
          )}

          <button
            type="submit"
            className="mt-1 rounded-xl bg-accent px-5 py-3 text-[14px] font-bold text-accent-ink transition hover:brightness-110"
          >
            ورود به پنل مدیریت
          </button>
        </form>

        {/* راهنمای نسخهٔ نمایشی — در نسخهٔ واقعی حذف می‌شود */}
        <details className="mt-4 rounded-xl border border-line bg-card px-3.5 py-2.5 text-[11.5px] text-faint">
          <summary className="cursor-pointer select-none font-bold">راهنمای نسخهٔ نمایشی</summary>
          <p className="mt-2 leading-6">
            ادمین پیش‌فرض: نام کاربری{" "}
            <code dir="ltr" className="rounded bg-panel px-1.5 py-0.5 text-ink">
              admin
            </code>{" "}
            و رمز{" "}
            <code dir="ltr" className="rounded bg-panel px-1.5 py-0.5 text-ink">
              admin1234
            </code>{" "}
            — در نسخهٔ واقعی این راهنما و رمز پیش‌فرض باید حذف/تغییر کند.
          </p>
        </details>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[12px]">
          <button
            type="button"
            onClick={onHome}
            className="text-accent hover:underline"
          >
            → بازگشت به صفحهٔ اصلی
          </button>
          <button
            type="button"
            onClick={onUserLogin}
            className="text-faint hover:text-ink hover:underline"
          >
            ورود کاربران عادی
          </button>
        </div>
      </div>
    </div>
  );
}
