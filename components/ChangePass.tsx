"use client";

import { useState } from "react";
import { authChangePassword } from "@/lib/db";
import { logActivity, type AppUser } from "@/lib/storage";

/* صفحهٔ تغییر رمز عبور — رمزها در Supabase Auth (هش‌شده روی سرور) نگهداری می‌شوند
   برای اکانت گوگل: گذاشتن رمز برای اولین بار */
export default function ChangePass({ me }: { me: AppUser }) {
  const isGoogle = me.provider === "google";
  const [cur, setCur] = useState("");
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setOk("");
    if (p1.length < 6) {
      setErr("رمز جدید حداقل ۶ کاراکتر باشد");
      return;
    }
    if (p1 !== p2) {
      setErr("تکرار رمز با رمز جدید یکی نیست");
      return;
    }
    if (!me.email) {
      setErr("ایمیلی به این اکانت وصل نیست — از پنل Supabase رمز را عوض کن");
      return;
    }
    setBusy(true);
    try {
      // برای اکانت رمزدار: اول رمز فعلی تأیید می‌شود؛ برای اکانت گوگل: مستقیم رمز گذاشته می‌شود
      const res = await authChangePassword(me.email, isGoogle ? null : cur, p1);
      if (!res.ok) {
        setErr(res.err ?? "تغییر رمز انجام نشد");
        return;
      }
      logActivity("password-change", me.id, me.name, isGoogle ? "گذاشتن رمز برای اکانت گوگل" : undefined);
      setOk(isGoogle ? "رمز ثبت شد ✔ حالا می‌توانی با ایمیل و رمز هم وارد شوی" : "رمز عبور عوض شد ✔");
      setCur("");
      setP1("");
      setP2("");
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    "mt-1 w-full rounded-xl border border-line bg-panel px-4 py-3 text-[14px] outline-none placeholder:text-faint focus:border-accent";

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">
        {isGoogle ? "گذاشتن رمز عبور" : "تغییر رمز عبور"}
      </h1>
      <p className="mt-1 text-[13px] leading-7 text-mute">
        {isGoogle
          ? "اکانت تو با گوگل ساخته شده و رمز ندارد — اگر رمز بگذاری، ورود با ایمیل و رمز هم برایت فعال می‌شود."
          : "برای امنیت بیشتر، رمز فعلی‌ات را تأیید کن و رمز تازه بگذار."}
      </p>

      <form onSubmit={submit} className="mt-5 flex flex-col gap-3 rounded-2xl border border-line bg-panel p-5">
        {!isGoogle && (
          <label className="block text-[12.5px] text-mute">
            رمز فعلی
            <input dir="ltr" type="password" value={cur} onChange={(e) => setCur(e.target.value)} placeholder="****" className={inputCls} />
          </label>
        )}
        <label className="block text-[12.5px] text-mute">
          رمز جدید
          <input dir="ltr" type="password" value={p1} onChange={(e) => setP1(e.target.value)} placeholder="****" className={inputCls} />
        </label>
        <label className="block text-[12.5px] text-mute">
          تکرار رمز جدید
          <input dir="ltr" type="password" value={p2} onChange={(e) => setP2(e.target.value)} placeholder="****" className={inputCls} />
        </label>

        {err && (
          <p className="rounded-xl border border-[#f8717155] bg-[#f8717114] px-3.5 py-2.5 text-[12.5px] text-danger-soft">{err}</p>
        )}
        {ok && (
          <p className="rounded-xl border border-[#34d39955] bg-[#34d39914] px-3.5 py-2.5 text-[12.5px] text-[#5eead4]">{ok}</p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-1 rounded-xl bg-accent px-5 py-3 text-[14px] font-bold text-accent-ink transition hover:brightness-110 disabled:opacity-60"
        >
          {busy ? "لطفاً صبر کن…" : isGoogle ? "ثبت رمز" : "ذخیرهٔ رمز جدید"}
        </button>
      </form>

      <p className="mt-3 text-[11.5px] leading-6 text-faint">
        رمزها به‌صورت رمزنگاری‌شده روی سرور (Supabase Auth) نگهداری می‌شوند و هیچ‌وقت به‌صورت خام ذخیره نمی‌شوند.
      </p>
    </div>
  );
}
