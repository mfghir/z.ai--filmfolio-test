"use client";

import { useMemo } from "react";
import { faNum } from "@/lib/constants";
import { activityFa, followersOf, loadActivity, loadUsers, userStats, type AppUser } from "@/lib/storage";

/* نمای کلی سایت — آمار کل + جدیدترین کاربران و رویدادها */
export default function AdminOverview({
  me,
  onNav,
  onOpenProfile,
}: {
  me: AppUser;
  onNav: (hash: string) => void;
  onOpenProfile: (uid: string) => void;
}) {
  const data = useMemo(() => {
    const users = loadUsers();
    const all = users.map((u) => ({ u, st: userStats(u.id) }));
    const sum = (k: "total" | "noted" | "liked" | "voices") => all.reduce((s, x) => s + x.st[k], 0);
    const activity = loadActivity();
    return {
      users,
      total: sum("total"),
      noted: sum("noted"),
      liked: sum("liked"),
      voices: sum("voices"),
      activity,
      latestUsers: [...users].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5),
      followEdges: users.reduce((s, u) => s + followersOf(u.id).length, 0),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const card = (label: string, value: string, accent?: boolean) => (
    <div
      key={label}
      className={`rounded-2xl border px-4 py-3.5 text-center ${
        accent ? "border-accent/60 bg-accent/5" : "border-line bg-panel"
      }`}
    >
      <div className={`text-[clamp(1.2rem,3.5vw,1.6rem)] font-extrabold ${accent ? "text-accent" : "text-ink"}`}>
        {value}
      </div>
      <div className="mt-0.5 text-[11.5px] text-mute">{label}</div>
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">نمای کلی سایت</h1>
      <p className="mt-1 text-[13px] text-mute">
        سلام ادمین — خلاصهٔ وضعیت FilmFolio: کاربران، محتوا و فعالیت.
      </p>

      <div className="mt-5 grid grid-cols-2 gap-2.5 min-[640px]:grid-cols-4">
        {card("کاربران", faNum(data.users.length), true)}
        {card("عنوان‌های ثبت‌شده", faNum(data.total))}
        {card("نظرها", faNum(data.noted))}
        {card("لایک‌ها", faNum(data.liked))}
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5 min-[640px]:grid-cols-4">
        {card("نظرهای صوتی", faNum(data.voices))}
        {card("لینک‌های فالو", faNum(data.followEdges))}
        {card("رویدادهای لاگ", faNum(data.activity.length))}
        {card("ادمین‌ها", faNum(data.users.filter((u) => u.role === "admin").length))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 min-[900px]:grid-cols-2">
        {/* جدیدترین کاربران */}
        <section className="rounded-2xl border border-line bg-panel p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-extrabold">جدیدترین کاربران</h2>
            <button onClick={() => onNav("#/site-users")} className="text-[12px] text-accent hover:underline">
              همهٔ کاربران →
            </button>
          </div>
          <div className="mt-3 flex flex-col gap-1.5">
            {data.latestUsers.map((u) => (
              <button
                key={u.id}
                onClick={() => onOpenProfile(u.id)}
                className="flex items-center justify-between gap-2 rounded-xl bg-card px-3 py-2 text-[12.5px] text-right transition hover:border hover:border-accent/50"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <b className="truncate" dir="auto">{u.name}</b>
                  {u.role === "admin" && <span className="shrink-0 rounded-full bg-accent/12 px-2 py-0.5 text-[10px] font-bold text-admin">مدیر</span>}
                </span>
                <span className="shrink-0 text-[11px] text-faint">
                  {u.role === "admin" ? "—" : new Date(u.createdAt).toLocaleDateString("fa-IR")}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* آخرین رویدادها */}
        <section className="rounded-2xl border border-line bg-panel p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-extrabold">آخرین رویدادهای سایت</h2>
            <button onClick={() => onNav("#/site-activity")} className="text-[12px] text-accent hover:underline">
              لاگ کامل →
            </button>
          </div>
          <div className="mt-3 flex flex-col">
            {data.activity.slice(0, 6).map((e, i) => (
              <div key={e.ts + "-" + i} className="flex flex-wrap items-baseline gap-x-2 border-b border-line/50 py-2 text-[12.5px] last:border-b-0">
                <b className="text-ink" dir="auto">{e.un}</b>
                <span className="text-mute">{activityFa[e.a] ?? e.a}</span>
                {e.d && <span className="text-faint" dir="auto">({e.d})</span>}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
