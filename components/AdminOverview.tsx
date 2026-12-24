"use client";

import { useEffect, useMemo, useState } from "react";
import { faNum, genreFa } from "@/lib/constants";
import { fetchPublicLists } from "@/lib/lists";
import { fetchReports } from "@/lib/reports";
import {
  activityFa,
  catalogBase,
  deriveItems,
  followersOf,
  loadActivity,
  loadFeedback,
  loadStore,
  loadUsers,
  type AppUser,
} from "@/lib/storage";
import type { Item } from "@/lib/types";

/* ============================================================================
   نمای کلی سایت (v6.19 — بازنویسی طبق §۴٫۱ spec پنل ادمین)
   متریک‌های واقعی از کِش boot + دو شمارندهٔ async (لیست‌های عمومی و گزارش‌های
   در انتظار) + چهار نمودار سبک بدون دپندنسی:
   · روند ثبت‌نام (از profiles.created_at)
   · روند ثبت عنوان (رویداد add در activity)
   · محبوب‌ترین ژانرها (از استورهای واقعی اعضا)
   · پرثبت‌نام‌ترین عنوان‌ها (شمار حضور در استورهای اعضا)
   فیلتر بازهٔ زمانی روی دو نمودار روند اعمال می‌شود. هیچ عددی ساختگی نیست.
   ============================================================================ */

type Range = 7 | 30 | 90;

const RANGE_FA: Record<Range, string> = { 7: "۷ روز", 30: "۳۰ روز", 90: "۹۰ روز" };

/* نمودار خطی/سطحی سبک SVG — ورودی: شمار روزانه */
function TrendChart({ data, color }: { data: number[]; color: string }) {
  const max = Math.max(1, ...data);
  const W = 300, H = 90, N = Math.max(1, data.length - 1);
  const pt = (i: number, v: number) => `${(i / N) * W},${H - (v / max) * (H - 12) - 4}`;
  const line = data.map((v, i) => pt(i, v)).join(" ");
  const area = `0,${H} ${line} ${W},${H}`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[90px] w-full" preserveAspectRatio="none" role="img" aria-label="نمودار روند">
      <polygon points={area} fill={color + "22"} />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

/* نمودار میلهٔ افقی — ورودی: برچسب + مقدار (نرمال ۰ تا ۱۰۰) */
function HBars({ rows, color }: { rows: { label: string; v: number }[]; color: string }) {
  const max = Math.max(1, ...rows.map((r) => r.v));
  return (
    <div className="flex flex-col gap-2">
      {rows.length === 0 && <p className="py-3 text-center text-[12.5px] text-faint">داده‌ای برای نمایش نیست.</p>}
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2.5 text-[12px]">
          <span className="w-[110px] min-w-0 shrink-0 truncate text-mute" dir="auto" title={r.label}>
            {r.label}
          </span>
          <div className="h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-card">
            <div className="h-full rounded-full" style={{ width: `${(r.v / max) * 100}%`, background: color }} />
          </div>
          <b className="w-[42px] shrink-0 text-left text-[11.5px] text-ink">{faNum(r.v)}</b>
        </div>
      ))}
    </div>
  );
}

export default function AdminOverview({
  me,
  onNav,
  onOpenProfile,
}: {
  me: AppUser;
  onNav: (hash: string) => void;
  onOpenProfile: (uid: string) => void;
}) {
  const [range, setRange] = useState<Range>(30);
  const [publicListCount, setPublicListCount] = useState<number | null>(null);
  const [pendingReports, setPendingReports] = useState<number | null>(null);

  /* شمارنده‌های دیتابیسی — با خطای امن (مهاجرت اجرا نشده باشد صفر نشان داده می‌شود) */
  useEffect(() => {
    void (async () => {
      const lists = await fetchPublicLists(500);
      setPublicListCount(lists.length);
      const reps = await fetchReports();
      setPendingReports(reps.filter((r) => r.status === "open" || r.status === "reviewing").length);
    })();
  }, []);

  const data = useMemo(() => {
    const users = loadUsers();
    const activity = loadActivity();
    const feedback = loadFeedback();
    const now = Date.now();
    const from = now - range * 86400_000;

    /* متریک‌های اصلی */
    let diaryEntries = 0, noted = 0, likes = 0, dislikes = 0, comments = 0;
    const itemPresences: Record<string, number> = {};
    const genreCounts: Record<string, number> = {};
    for (const u of users) {
      for (const it of deriveItems(loadStore(u.id)) as Item[]) {
        diaryEntries++;
        if (it.state) noted++;
        if (it.genre) genreCounts[it.genre] = (genreCounts[it.genre] ?? 0) + 1;
        itemPresences[it.id] = (itemPresences[it.id] ?? 0) + 1;
      }
    }
    for (const f of feedback) {
      if (f.vote === 1) likes++;
      else if (f.vote === -1) dislikes++;
      if (f.comment) comments++;
    }
    const active7 = new Set(activity.filter((e) => e.ts >= now - 7 * 86400_000 && e.uid).map((e) => e.uid)).size;
    const new7 = users.filter((u) => u.createdAt >= now - 7 * 86400_000).length;

    /* روند روزانه در بازهٔ انتخابی */
    const days = range;
    const regs = Array.from({ length: days }, () => 0);
    const adds = Array.from({ length: days }, () => 0);
    for (const u of users) {
      const d = Math.floor((now - u.createdAt) / 86400_000);
      if (d >= 0 && d < days) regs[days - 1 - d]++;
    }
    for (const e of activity) {
      if (e.a !== "add") continue;
      const d = Math.floor((now - e.ts) / 86400_000);
      if (d >= 0 && d < days) adds[days - 1 - d]++;
    }

    /* برترین‌ها */
    const topGenres = Object.entries(genreCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([k, v]) => ({ label: genreFa(k), v }));
    const titleOf = (id: string) => catalogBase().find((x) => x.id === id)?.t ?? id;
    const topMovies = Object.entries(itemPresences)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([id, v]) => ({ label: titleOf(id), v }));

    return {
      users,
      active7,
      new7,
      diaryEntries,
      noted,
      likes,
      dislikes,
      comments,
      regs,
      adds,
      topGenres,
      topMovies,
      followEdges: users.reduce((s, u) => s + followersOf(u.id).length, 0),
      latestUsers: [...users].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5),
      activity,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  const card = (label: string, value: string, accent?: boolean, hint?: string, onClick?: () => void) => {
    const cls = `rounded-2xl border px-4 py-3.5 text-center ${
      accent ? "border-accent/60 bg-accent/5" : "border-line bg-panel"
    } ${onClick ? "cursor-pointer transition hover:border-accent/60" : ""}`;
    const body = (
      <>
        <div className={`text-[clamp(1.2rem,3.5vw,1.6rem)] font-extrabold ${accent ? "text-accent" : "text-ink"}`}>{value}</div>
        <div className="mt-0.5 text-[11.5px] text-mute">{label}</div>
        {hint && <div className="mt-0.5 text-[10.5px] text-faint">{hint}</div>}
      </>
    );
    return onClick ? (
      <button key={label} onClick={onClick} className={cls}>{body}</button>
    ) : (
      <div key={label} className={cls}>{body}</div>
    );
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">نمای کلی سایت</h1>
          <p className="mt-1 text-[13px] text-mute">سلام {me.name} — خلاصهٔ واقعی FilmFolio از دیتابیس.</p>
        </div>
        {/* فیلتر بازهٔ زمانی — روی دو نمودار روند (spec §۴٫۱) */}
        <div className="flex gap-1 rounded-xl border border-line bg-panel p-1">
          {(Object.keys(RANGE_FA) as unknown as Range[]).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`rounded-lg px-3 py-1.5 text-[12px] transition ${
                range === r ? "bg-accent font-bold text-accent-ink" : "text-mute hover:text-ink"
              }`}
            >
              {RANGE_FA[r]}
            </button>
          ))}
        </div>
      </div>

      {/* متریک‌های اصلی */}
      <div className="mt-5 grid grid-cols-2 gap-2.5 min-[640px]:grid-cols-4">
        {card("کاربران ثبت‌شده", faNum(data.users.length), true)}
        {card("کاربران فعال (۷ روز)", faNum(data.active7), true)}
        {card("ثبت‌نام‌های ۷ روز", faNum(data.new7), false, "اخیر")}
        {card("عنوان‌های کاتالوگ", faNum(catalogBase().length), false, "پایه + ویرایش‌های ادمین")}
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5 min-[640px]:grid-cols-4">
        {card("ورودی‌های دیاری", faNum(data.diaryEntries))}
        {card("نظر و نقد ثبت‌شده", faNum(data.noted))}
        {card("کامنت‌های بازخورد", faNum(data.comments))}
        {card("لایک / دیس‌لایک", `${faNum(data.likes)} / ${faNum(data.dislikes)}`)}
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5 min-[640px]:grid-cols-4">
        {card(
          "لیست‌های عمومی اعضا",
          publicListCount == null ? "…" : faNum(publicListCount),
          false,
          undefined,
          () => onNav("#/site-lists")
        )}
        {card(
          "گزارش‌های در انتظار",
          pendingReports == null ? "…" : faNum(pendingReports),
          pendingReports ? true : false,
          pendingReports ? "نیاز به رسیدگی" : undefined,
          () => onNav("#/site-reports")
        )}
        {card("لینک‌های فالو", faNum(data.followEdges))}
        {card("ناظران محتوا", faNum(data.users.filter((u) => u.role === "moderator").length), false, undefined, () => onNav("#/site-roles"))}
      </div>

      {/* نمودارهای روند */}
      <div className="mt-6 grid grid-cols-1 gap-4 min-[900px]:grid-cols-2">
        <section className="rounded-2xl border border-line bg-panel p-4">
          <b className="text-[13.5px]">روند ثبت‌نام — {RANGE_FA[range]}</b>
          <div className="mt-2">
            <TrendChart data={data.regs} color="#a855f7" />
          </div>
        </section>
        <section className="rounded-2xl border border-line bg-panel p-4">
          <b className="text-[13.5px]">روند ثبت عنوان در دیاری‌ها — {RANGE_FA[range]}</b>
          <div className="mt-2">
            <TrendChart data={data.adds} color="#38bdf8" />
          </div>
        </section>

        {/* برترین‌ها */}
        <section className="rounded-2xl border border-line bg-panel p-4">
          <b className="text-[13.5px]">محبوب‌ترین ژانرها (مجموع استورهای اعضا)</b>
          <div className="mt-3">
            <HBars rows={data.topGenres} color="#a855f7" />
          </div>
        </section>
        <section className="rounded-2xl border border-line bg-panel p-4">
          <b className="text-[13.5px]">پرثبت‌ترین عنوان‌ها (در لیست اعضا)</b>
          <div className="mt-3">
            <HBars rows={data.topMovies} color="#38bdf8" />
          </div>
        </section>
      </div>

      {/* جدیدترین کاربران + آخرین رویدادها */}
      <div className="mt-6 grid grid-cols-1 gap-4 min-[900px]:grid-cols-2">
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
                  {u.status === "suspended" && <span className="shrink-0 rounded-full bg-danger/12 px-2 py-0.5 text-[10px] font-bold text-danger-soft">معلق</span>}
                </span>
                <span className="shrink-0 text-[11px] text-faint">
                  {new Date(u.createdAt).toLocaleDateString("fa-IR")}
                </span>
              </button>
            ))}
          </div>
        </section>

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
