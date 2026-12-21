"use client";

import { Eye, FilmStrip, HandWaving, Plus, Users } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useMemo } from "react";
import { faNum } from "@/lib/constants";
import {
  activityFa,
  deriveItems,
  followersOf,
  followingOf,
  loadActivity,
  loadStore,
  type AppUser,
} from "@/lib/storage";

/* صفحهٔ اول حساب — خلاصهٔ فعالیت این کاربر */
export default function UserDash({
  me,
  onNav,
  onOpenProfile,
}: {
  me: AppUser;
  onNav: (hash: string) => void;
  onOpenProfile: (uid: string) => void;
}) {
  const st = useMemo(() => {
    const items = deriveItems(loadStore(me.id));
    return {
      total: items.length,
      noted: items.filter((it) => it.state).length,
      liked: items.filter((it) => it.vote === 1).length,
      disliked: items.filter((it) => it.vote === -1).length,
      voices: items.filter((it) => it.voice).length,
      recent: [...items].reverse().slice(0, 5), // آخرین عنوان‌های اضافه‌شده
      activity: loadActivity().filter((e) => e.uid === me.id).slice(0, 7),
      followers: followersOf(me.id).length,
      following: followingOf(me.id).length,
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
    <div className="mx-auto max-w-3xl">
      <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">
        سلام <span className="text-accent" dir="auto">{me.name}</span> <HandWaving size={17} aria-hidden className="ph" />
      </h1>
      <p className="mt-1 text-[13px] text-mute">
        خلاصهٔ فعالیت‌هایت در FilmFolio — برای دیدن جزئیات از منوی کنار استفاده کن.
      </p>

      {/* راهنمای کاربر تازه‌وارد با لیست خالی */}
      {st.total === 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-accent/50 bg-accent/5 px-4 py-4">
          <p className="max-w-[58ch] text-[13px] leading-7 text-mute">
            <b className="text-ink">لیستت هنوز خالی است.</b> از منوی کنار «لیست فیلم و سریال من» را
            باز کن و اولین فیلم یا سریالی که دیدی را اضافه کن — با نظر، لایک و حتی نظر صوتی.
          </p>
          <button
            onClick={() => onNav("#/my-list")}
            className="rounded-xl bg-accent px-4 py-2.5 text-[13px] font-bold text-accent-ink transition hover:brightness-110"
          >
            <Plus size={15} aria-hidden className="ph" /> شروع لیست من
          </button>
        </div>
      )}

      {/* آمار کاربر */}
      <div className="mt-5 grid grid-cols-2 gap-2.5 min-[640px]:grid-cols-4">
        {card("عنوان دیده‌شده", faNum(st.total), true)}
        {card("نظر ثبت‌شده", faNum(st.noted))}
        {card("لایک", faNum(st.liked))}
        {card("نظر صوتی", faNum(st.voices))}
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5 min-[640px]:grid-cols-4">
        <button onClick={() => onNav("#/follows")} className="rounded-2xl border border-line bg-panel px-4 py-3.5 text-center transition hover:border-accent/60">
          <div className="text-[clamp(1.1rem,3vw,1.4rem)] font-extrabold text-ink">{faNum(st.following)}</div>
          <div className="mt-0.5 text-[11.5px] text-mute">دنبال‌شده</div>
        </button>
        <button onClick={() => onNav("#/follows")} className="rounded-2xl border border-line bg-panel px-4 py-3.5 text-center transition hover:border-accent/60">
          <div className="text-[clamp(1.1rem,3vw,1.4rem)] font-extrabold text-ink">{faNum(st.followers)}</div>
          <div className="mt-0.5 text-[11.5px] text-mute">فالوکننده</div>
        </button>
        {card("دیس‌لایک", faNum(st.disliked))}
        {card("رویدادهای من", faNum(st.activity.length ? loadActivity().filter((e) => e.uid === me.id).length : 0))}
      </div>

      {/* دو ستون: آخرین عنوان‌ها + فعالیت‌های من */}
      <div className="mt-6 grid grid-cols-1 gap-4 min-[900px]:grid-cols-2">
        <section className="rounded-2xl border border-line bg-panel p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-extrabold">آخرین عنوان‌های لیست من</h2>
            <button onClick={() => onNav("#/my-list")} className="text-[12px] text-accent hover:underline">
              لیست کامل →
            </button>
          </div>
          <div className="mt-3 flex flex-col gap-1.5">
            {st.recent.length ? (
              st.recent.map((it) => (
                <div key={it.id} className="flex items-center justify-between gap-2 rounded-xl bg-card px-3 py-2 text-[12.5px]">
                  <b className="truncate" dir="auto">{it.t}</b>
                  <span className="shrink-0 text-[11px] text-faint">{it.year ? faNum(it.year) : "—"}</span>
                </div>
              ))
            ) : (
              <p className="py-3 text-center text-[12.5px] text-faint">هنوز چیزی اضافه نکردی — از «لیست فیلم و سریال من» شروع کن.</p>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-panel p-4">
          <h2 className="text-[14.5px] font-extrabold">فعالیت‌های اخیر من</h2>
          <div className="mt-3 flex flex-col">
            {st.activity.length ? (
              st.activity.map((e, i) => (
                <div key={e.ts + "-" + i} className="flex flex-wrap items-baseline gap-x-2 border-b border-line/50 py-2 text-[12.5px] last:border-b-0">
                  <span className="text-mute">{activityFa[e.a] ?? e.a}</span>
                  {e.d && <span className="text-faint" dir="auto">({e.d})</span>}
                </div>
              ))
            ) : (
              <p className="py-3 text-center text-[12.5px] text-faint">هنوز فعالیتی ثبت نشده.</p>
            )}
          </div>
        </section>
      </div>

      {/* لینک‌های سریع */}
      <div className="mt-6 flex flex-wrap gap-2.5 text-[13px]">
        <button onClick={() => onNav("#/my-list")} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-accent-ink">
          <FilmStrip size={15} aria-hidden className="ph" /> لیست من
        </button>
        <button onClick={() => onNav("#/follows")} className="rounded-xl border border-line bg-panel px-4 py-2.5 text-mute hover:border-accent/60 hover:text-ink">
          <Users size={15} aria-hidden className="ph" /> فالوها
        </button>
        <button onClick={() => onOpenProfile(me.id)} className="rounded-xl border border-line bg-panel px-4 py-2.5 text-mute hover:border-accent/60 hover:text-ink">
          <Eye size={15} aria-hidden className="ph" /> پروفایل عمومی من
        </button>
      </div>
    </div>
  );
}
