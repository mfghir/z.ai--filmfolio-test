"use client";

import { useEffect, useMemo, useState } from "react";
import {
  activityFa,
  deleteUser,
  loadActivity,
  loadUsers,
  logActivity,
  userStats,
  ADMIN_ID,
  type ActivityEntry,
  type AppUser,
} from "@/lib/storage";
import { faNum } from "@/lib/constants";

const fmtDate = (ts: number) => {
  try {
    return new Date(ts).toLocaleDateString("fa-IR");
  } catch {
    return "—";
  }
};
const fmtTime = (ts: number) => {
  try {
    return new Date(ts).toLocaleString("fa-IR");
  } catch {
    return "—";
  }
};

/* پنل ادمین — فقط برای حساب ادمین (نگهبانی در router) */
export default function AdminPanel({ me, onHome, onLogout }: { me: AppUser; onHome: () => void; onLogout: () => void }) {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [tick, setTick] = useState(0); // برای به‌روز شدن «آخرین فعالیت» بعد از بازدید پنل

  useEffect(() => {
    setUsers(loadUsers());
    setActivity(loadActivity());
    logActivity("admin-open", me.id, me.name);
    setTick((t) => t + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    const all = users.map((u) => ({ u, st: userStats(u.id) }));
    const total = all.reduce((s, x) => s + x.st.total, 0);
    const noted = all.reduce((s, x) => s + x.st.noted, 0);
    const liked = all.reduce((s, x) => s + x.st.liked, 0);
    const voices = all.reduce((s, x) => s + x.st.voices, 0);
    return { all, total, noted, liked, voices };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, tick]);

  /* آخرین فعالیت هر کاربر از لاگ */
  const lastSeen = useMemo(() => {
    const map = new Map<string, { ts: number; a: string }>();
    for (const e of activity) {
      if (e.uid && !map.has(e.uid)) map.set(e.uid, { ts: e.ts, a: e.a });
    }
    return map;
  }, [activity]);

  const handleDelete = (u: AppUser) => {
    if (u.id === ADMIN_ID) return;
    if (!confirm(`کاربر «${u.name}» و کل لیستش حذف شود؟ این کار برگشت‌پذیر نیست.`)) return;
    deleteUser(u.id);
    logActivity("user-deleted", null, me.name, u.name);
    setUsers(loadUsers());
    setActivity(loadActivity());
  };

  const statCard = (label: string, value: string, accent?: boolean) => (
    <div
      className={`rounded-2xl border px-4 py-4 text-center ${
        accent ? "border-accent/60 bg-accent/5" : "border-line bg-panel"
      }`}
    >
      <div className={`text-[clamp(1.3rem,4vw,1.7rem)] font-extrabold ${accent ? "text-accent" : "text-ink"}`}>
        {value}
      </div>
      <div className="mt-1 text-[12px] text-mute">{label}</div>
    </div>
  );

  return (
    <div className="mx-auto min-h-dvh max-w-6xl px-4 py-6 min-[480px]:px-6">
      {/* هدر */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="text-2xl">🎬</span>
          <span className="text-[16px] font-extrabold tracking-wide text-ink" dir="ltr">
            FilmFolio
          </span>
          <span className="rounded-full border border-[#f6a12c55] bg-[#f6a12c14] px-3 py-1 text-[11.5px] font-bold text-[#f6b76c]">
            پنل ادمین
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onHome}
            className="rounded-xl border border-line bg-panel px-3.5 py-2 text-[13px] text-mute transition hover:border-[#39415a] hover:text-ink"
          >
            → صفحهٔ اصلی
          </button>
          <button
            onClick={onLogout}
            className="rounded-xl border border-line bg-panel px-3.5 py-2 text-[13px] text-mute transition hover:border-[#f87171] hover:text-[#f87171]"
          >
            خروج
          </button>
        </div>
      </header>

      <h1 className="mt-7 text-[clamp(1.4rem,5vw,2rem)] font-extrabold leading-relaxed">
        دید کلی سایت
      </h1>

      {/* آمار کلی */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 min-[640px]:grid-cols-3 min-[860px]:grid-cols-6">
        {statCard("کاربران", faNum(users.length), true)}
        {statCard("عنوان‌های ثبت‌شده", faNum(stats.total))}
        {statCard("نظرهای ثبت‌شده", faNum(stats.noted))}
        {statCard("لایک‌ها", faNum(stats.liked))}
        {statCard("نظرهای صوتی", faNum(stats.voices))}
        {statCard("رویدادهای لاگ", faNum(activity.length))}
      </div>

      {/* جدول کاربران */}
      <section className="mt-10">
        <h2 className="text-[1.25rem] font-extrabold">کاربران سایت ({faNum(users.length)} نفر)</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-line" style={{ WebkitOverflowScrolling: "touch" }}>
          <table className="w-full min-w-[760px] border-collapse text-[13px]">
            <thead>
              <tr className="bg-card text-mute">
                <th className="px-3.5 py-3 text-right font-bold">کاربر</th>
                <th className="px-3.5 py-3 text-right font-bold">نوع اکانت</th>
                <th className="px-3.5 py-3 text-right font-bold">عضویت</th>
                <th className="px-3.5 py-3 text-center font-bold">عنوان‌ها</th>
                <th className="px-3.5 py-3 text-center font-bold">نظرها</th>
                <th className="px-3.5 py-3 text-center font-bold">لایک</th>
                <th className="px-3.5 py-3 text-right font-bold">آخرین فعالیت</th>
                <th className="px-3.5 py-3 text-center font-bold">مدیریت</th>
              </tr>
            </thead>
            <tbody>
              {stats.all.map(({ u, st }) => {
                const ls = lastSeen.get(u.id);
                return (
                  <tr key={u.id} className="border-t border-line/70">
                    <td className="px-3.5 py-3">
                      <span className="flex items-center gap-2">
                        <b dir="auto">{u.name}</b>
                        {u.id === me.id && (
                          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-accent">شما</span>
                        )}
                        {u.role === "admin" && (
                          <span className="rounded-full bg-[#f6a12c1f] px-2 py-0.5 text-[10px] font-bold text-[#f6b76c]">مدیر</span>
                        )}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-mute">
                      {u.provider === "google" ? (
                        <span dir="ltr">{u.email ?? "google"}</span>
                      ) : (
                        "ایمیل/رمز"
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-mute">{fmtDate(u.createdAt)}</td>
                    <td className="px-3.5 py-3 text-center">{faNum(st.total)}</td>
                    <td className="px-3.5 py-3 text-center">{faNum(st.noted)}</td>
                    <td className="px-3.5 py-3 text-center">{faNum(st.liked)}</td>
                    <td className="px-3.5 py-3 text-mute">
                      {ls ? `${activityFa[ls.a] ?? ls.a} · ${fmtTime(ls.ts)}` : "—"}
                    </td>
                    <td className="px-3.5 py-3 text-center">
                      {u.id === ADMIN_ID ? (
                        <span className="text-faint">—</span>
                      ) : (
                        <button
                          onClick={() => handleDelete(u)}
                          className="rounded-lg border border-line px-3 py-1.5 text-[12px] text-[#f8a1a1] transition hover:border-[#f87171]"
                        >
                          حذف کاربر
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* لاگ فعالیت */}
      <section className="mt-10">
        <h2 className="text-[1.25rem] font-extrabold">فعالیت‌های داخل سایت</h2>
        <p className="mt-1.5 text-[12.5px] text-faint">
          {faNum(activity.length)} رویداد اخیر (جدیدترین اول) — ورود، ثبت‌نام، افزودن/ویرایش عنوان‌ها و…
        </p>
        <div className="mt-3 rounded-2xl border border-line bg-panel px-4 py-2">
          {activity.length ? (
            activity.slice(0, 60).map((e, i) => (
              <div
                key={e.ts + "-" + i}
                className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 border-b border-line/50 py-2.5 text-[12.5px] last:border-b-0"
              >
                <span className="shrink-0 text-[11.5px] text-faint">{fmtTime(e.ts)}</span>
                <b className="text-ink" dir="auto">{e.un}</b>
                <span className="text-mute">{activityFa[e.a] ?? e.a}</span>
                {e.d && <span className="text-faint" dir="auto">({e.d})</span>}
              </div>
            ))
          ) : (
            <p className="py-6 text-center text-[13px] text-mute">هنوز فعالیتی ثبت نشده.</p>
          )}
        </div>
      </section>

      <footer className="pb-10 pt-10 text-center text-[12.5px] text-faint">
        پنل ادمین FilmFolio — نسخهٔ نمایشی؛ داده‌ها از حافظهٔ همین مرورگر خوانده می‌شوند.
      </footer>
    </div>
  );
}
