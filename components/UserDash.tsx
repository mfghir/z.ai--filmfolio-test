"use client";

import { Eye, FilmStrip, HandWaving, Plus, Sparkle, Star, ThumbsUp, Users } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useMemo, useState } from "react";
import Avatar from "@/components/Avatar";
import Poster from "@/components/Poster";
import { faNum, genreFa, originFa } from "@/lib/constants";
import { fetchListsForOwner } from "@/lib/lists";
import {
  activityFa,
  catalogBase,
  deriveItems,
  followersOf,
  followUser,
  followingOf,
  isFollowing,
  loadActivity,
  loadStore,
  loadUsers,
  type AppUser,
} from "@/lib/storage";
import type { Item, MovieList } from "@/lib/types";

/* ============================================================================
   داشبورد کاربر (v6.19 — بازنویسی طبق §۳٫۱ spec پنل‌ها)
   خوش‌آمد با نام و آواتار · آمار واقعی (دیاری، لیست‌ها، میانگین امتیاز من، فالوها) ·
   آخرین دیاری با پوستر · آخرین لیست‌ها · پیشنهاد فیلم بر اساس ژانرهای محبوب خودت ·
   پیشنهاد عضو (پرفالوکننده‌هایی که هنوز فالو نکردی) · افزودن سریع عنوان.
   همهٔ اعداد از دادهٔ واقعی همین کاربر می‌آید — هیچ عددی ساختگی نیست.
   ============================================================================ */

const ROLE_FA: Record<AppUser["role"], string> = {
  user: "عضو",
  moderator: "ناظر محتوا",
  admin: "ادمین سایت",
};

export default function UserDash({
  me,
  onNav,
  onOpenProfile,
}: {
  me: AppUser;
  onNav: (hash: string) => void;
  onOpenProfile: (uid: string) => void;
}) {
  const [lists, setLists] = useState<MovieList[] | null>(null);
  const [followTick, setFollowTick] = useState(0);

  const st = useMemo(() => {
    const items = deriveItems(loadStore(me.id));
    const rated = items.filter((it) => it.myRating != null);
    const avg =
      rated.length
        ? Math.round((rated.reduce((s, it) => s + (it.myRating ?? 0), 0) / rated.length) * 10) / 10
        : null;
    /* ژانرهای محبوب من — برای پیشنهاد فیلم */
    const genreCount: Record<string, number> = {};
    for (const it of items) {
      if (it.genre && it.state) genreCount[it.genre] = (genreCount[it.genre] ?? 0) + 1;
    }
    const myGenres = Object.entries(genreCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([g]) => g);
    const mine = new Set(items.map((it) => it.id));
    const suggestions = catalogBase()
      .filter((it) => !mine.has(it.id) && (myGenres.length ? myGenres.includes(it.genre ?? "") : true))
      .sort((a, b) => (b.imdb ?? 0) - (a.imdb ?? 0))
      .slice(0, 6);
    return {
      total: items.length,
      noted: items.filter((it) => it.state).length,
      voices: items.filter((it) => it.voice).length,
      avg,
      recent: [...items].reverse().slice(0, 6),
      suggestions,
      myGenres,
      followers: followersOf(me.id).length,
      following: followingOf(me.id).length,
      activity: loadActivity().filter((e) => e.uid === me.id).slice(0, 6),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.id, followTick]);

  /* آخرین لیست‌های من — واقعی از دیتابیس */
  useEffect(() => {
    void (async () => setLists(await fetchListsForOwner(me.id)))();
  }, [me.id]);

  /* پیشنهاد عضو: پرفالوکننده‌ترین‌هایی که هنوز فالو نکردم */
  const memberSuggest = useMemo(() => {
    const following = followingOf(me.id);
    return loadUsers()
      .filter((u) => u.id !== me.id && !following.includes(u.id) && u.status === "active")
      .sort((a, b) => followersOf(b.id).length - followersOf(a.id).length)
      .slice(0, 4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.id, followTick]);

  const toggleFollow = (u: AppUser) => {
    if (isFollowing(me.id, u.id)) {
      return; // در پیشنهادها فقط «فالو نکرده‌ها» می‌آیند
    }
    followUser(me.id, u.id);
    setFollowTick((t) => t + 1);
  };

  /* افزودن سریع: پرچم را می‌گذاریم و «لیست فیلم من» بلافاصله دیالوگ افزودن را باز می‌کند */
  const quickAdd = () => {
    try {
      sessionStorage.setItem("ff-quick-add", "1");
    } catch {
      /* حافظهٔ خصوصی — بی‌اهمیت */
    }
    onNav("#/my-list");
  };

  const visFa: Record<string, string> = { public: "عمومی", followers: "فالوها", link: "با لینک", private: "خصوصی" };

  const cardBody = (value: string, label: string, accent?: boolean) => (
    <>
      <div className={`text-[clamp(1.2rem,3.5vw,1.6rem)] font-extrabold ${accent ? "text-accent" : "text-ink"}`}>
        {value}
      </div>
      <div className="mt-0.5 text-[11.5px] text-mute">{label}</div>
    </>
  );

  const card = (label: string, value: string, accent?: boolean, onClick?: () => void) => {
    const cls = `rounded-2xl border px-4 py-3.5 text-center ${
      accent ? "border-accent/60 bg-accent/5" : "border-line bg-panel"
    } ${onClick ? "cursor-pointer transition hover:border-accent/60" : ""}`;
    return onClick ? (
      <button key={label} onClick={onClick} className={cls}>
        {cardBody(value, label, accent)}
      </button>
    ) : (
      <div key={label} className={cls}>
        {cardBody(value, label, accent)}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-5xl">
      {/* خوش‌آمد + آواتار + نقش */}
      <div className="flex flex-wrap items-center gap-3">
        <Avatar uid={me.id} name={me.name} size={52} />
        <div className="min-w-0">
          <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">
            سلام <span className="text-accent" dir="auto">{me.name}</span> <HandWaving size={17} aria-hidden className="ph" />
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11.5px] text-faint">
            <span className={`rounded-full px-2 py-0.5 font-bold ${me.role === "admin" ? "bg-accent/12 text-admin" : me.role === "moderator" ? "bg-success/12 text-success" : "bg-card text-mute"}`}>
              {ROLE_FA[me.role]}
            </span>
            {me.location && <span dir="auto">📍 {me.location}</span>}
            {me.bio && (
              <span className="max-w-[46ch] truncate text-mute" dir="auto" title={me.bio}>
                {me.bio}
              </span>
            )}
          </div>
        </div>
        <button
          onClick={quickAdd}
          className="ms-auto rounded-xl bg-accent px-4 py-2.5 text-[13px] font-bold text-accent-ink transition hover:brightness-110"
        >
          <Plus size={15} aria-hidden className="ph" /> ثبت سریع تماشا
        </button>
      </div>

      {/* راهنمای کاربر تازه‌وارد */}
      {st.total === 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-accent/50 bg-accent/5 px-4 py-4">
          <p className="max-w-[58ch] text-[13px] leading-7 text-mute">
            <b className="text-ink">دیاری‌ات هنوز خالی است.</b> اولین فیلم یا سریالی که دیدی را با نظر،
            امتیاز و حتی نظر صوتی ثبت کن — از همین‌جا یا از «دیاری من».
          </p>
          <button
            onClick={quickAdd}
            className="rounded-xl border border-accent/60 px-4 py-2.5 text-[13px] font-bold text-accent transition hover:bg-accent/10"
          >
            <Plus size={15} aria-hidden className="ph" /> اولین ثبت
          </button>
        </div>
      )}

      {/* آمار واقعی کاربر */}
      <div className="mt-5 grid grid-cols-2 gap-2.5 min-[640px]:grid-cols-4">
        {card("عنوان دیده‌شده", faNum(st.total), true, () => onNav("#/my-list"))}
        {card("نظر/نقد ثبت‌شده", faNum(st.noted), false, () => onNav("#/reviews"))}
        {card("لیست ساخته‌شده", faNum(lists?.length ?? 0), false, () => onNav("#/lists"))}
        {card("میانگین امتیاز من", st.avg != null ? faNum(String(st.avg)) : "—")}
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
        {card("نظر صوتی", faNum(st.voices))}
        <button onClick={() => onOpenProfile(me.id)} className="rounded-2xl border border-line bg-panel px-4 py-3.5 text-center transition hover:border-accent/60">
          <div className="text-[clamp(1.1rem,3vw,1.4rem)] font-extrabold text-ink"><Eye size={20} aria-hidden className="ph inline" /></div>
          <div className="mt-0.5 text-[11.5px] text-mute">پروفایل عمومی من</div>
        </button>
      </div>

      {/* دو ستون: آخرین دیاری · آخرین لیست‌ها */}
      <div className="mt-6 grid grid-cols-1 gap-4 min-[900px]:grid-cols-2">
        <section className="rounded-2xl border border-line bg-panel p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-extrabold">آخرین ثبت‌های دیاری</h2>
            <button onClick={() => onNav("#/my-list")} className="text-[12px] text-accent hover:underline">
              دیاری کامل →
            </button>
          </div>
          <div className="mt-3 flex flex-col gap-1.5">
            {st.recent.length ? (
              st.recent.map((it) => (
                <div key={it.id} className="flex items-center gap-2.5 rounded-xl bg-card px-2.5 py-2 text-[12.5px]">
                  <div className="w-[30px] shrink-0 overflow-hidden rounded-md">
                    <Poster src={it.poster} title={it.t} origin={it.origin} />
                  </div>
                  <b className="min-w-0 flex-1 truncate" dir="auto">{it.t}</b>
                  {it.myRating != null && (
                    <span className="shrink-0 text-[11px] font-bold text-warn">★ {faNum(String(it.myRating))}</span>
                  )}
                  <span className="shrink-0 text-[11px] text-faint">{it.year ? faNum(it.year) : ""}</span>
                </div>
              ))
            ) : (
              <p className="py-3 text-center text-[12.5px] text-faint">هنوز چیزی ثبت نکردی — با «ثبت سریع تماشا» شروع کن.</p>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-panel p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-extrabold">آخرین لیست‌های من</h2>
            <button onClick={() => onNav("#/lists")} className="text-[12px] text-accent hover:underline">
              مدیریت لیست‌ها →
            </button>
          </div>
          <div className="mt-3 flex flex-col gap-1.5">
            {lists == null ? (
              <p className="py-3 text-center text-[12.5px] text-faint">در حال خواندن از دیتابیس…</p>
            ) : lists.length ? (
              lists.slice(0, 4).map((l) => (
                <div key={l.id} className="flex items-center gap-2 rounded-xl bg-card px-3 py-2 text-[12.5px]">
                  <b className="min-w-0 flex-1 truncate" dir="auto">{l.title}</b>
                  <span className="shrink-0 rounded-full bg-card px-2 py-0.5 text-[10px] text-faint">{visFa[l.visibility]}</span>
                  <span className="shrink-0 text-[11px] text-faint">{faNum(l.items.length)} عنوان</span>
                </div>
              ))
            ) : (
              <p className="py-3 text-center text-[12.5px] text-faint">هنوز لیستی نساخته‌ای — از «لیست‌های من» بساز.</p>
            )}
          </div>
        </section>
      </div>

      {/* پیشنهاد فیلم بر اساس ژانرهای محبوب من */}
      {st.suggestions.length > 0 && (
        <section className="mt-6 rounded-2xl border border-line bg-panel p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[14.5px] font-extrabold">
              <Sparkle size={15} aria-hidden className="ph" /> پیشنهاد برای تو
            </h2>
            <span className="text-[11.5px] text-faint">
              بر اساس{" "}
              {st.myGenres.length
                ? `ژانرهای محبوبت: ${st.myGenres.map((g) => genreFa(g)).join("، ")}`
                : "برترین‌های کاتالوگ"}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2.5 min-[560px]:grid-cols-6">
            {st.suggestions.map((it: Item) => (
              <a key={it.id} href={`/movie/${it.id}`} className="group min-w-0">
                <div className="overflow-hidden rounded-xl border border-line transition group-hover:border-accent/60">
                  <Poster src={it.poster} title={it.t} origin={it.origin} />
                </div>
                <b className="mt-1.5 block truncate text-[11.5px]" dir="auto" title={it.t}>
                  {it.t}
                </b>
                <span className="block text-[10.5px] text-faint">
                  {it.year ? faNum(it.year) : originFa(it.origin, [])}
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* پیشنهاد عضو */}
      {memberSuggest.length > 0 && (
        <section className="mt-4 rounded-2xl border border-line bg-panel p-4">
          <h2 className="text-[14.5px] font-extrabold">
            <Users size={15} aria-hidden className="ph" /> اعضایی که شاید بخواهی فالو کنی
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2 min-[640px]:grid-cols-2">
            {memberSuggest.map((u) => (
              <div key={u.id} className="flex items-center gap-2.5 rounded-xl bg-card px-3 py-2">
                <button onClick={() => onOpenProfile(u.id)} className="shrink-0" aria-label={`پروفایل ${u.name}`}>
                  <Avatar uid={u.id} name={u.name} size={36} />
                </button>
                <button onClick={() => onOpenProfile(u.id)} className="min-w-0 flex-1 text-right">
                  <b className="block truncate text-[12.5px]" dir="auto">{u.name}</b>
                  <span className="text-[10.5px] text-faint">{faNum(followersOf(u.id).length)} فالوکننده</span>
                </button>
                <button
                  onClick={() => toggleFollow(u)}
                  className="shrink-0 rounded-lg bg-accent/15 px-3 py-1.5 text-[11.5px] font-bold text-accent transition hover:bg-accent/30"
                >
                  + فالو
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* فعالیت اخیر من */}
      {st.activity.length > 0 && (
        <section className="mt-4 rounded-2xl border border-line bg-panel p-4">
          <h2 className="text-[14.5px] font-extrabold">فعالیت‌های اخیر من</h2>
          <div className="mt-2 flex flex-col">
            {st.activity.map((e, i) => (
              <div key={e.ts + "-" + i} className="flex flex-wrap items-baseline gap-x-2 border-b border-line/50 py-2 text-[12.5px] last:border-b-0">
                <span className="text-mute">{activityFa[e.a] ?? e.a}</span>
                {e.d && <span className="text-faint" dir="auto">({e.d})</span>}
                <span className="ms-auto text-[10.5px] text-faint">
                  {new Date(e.ts).toLocaleDateString("fa-IR")}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* لینک‌های سریع */}
      <div className="mt-6 flex flex-wrap gap-2.5 text-[13px]">
        <button onClick={quickAdd} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-accent-ink">
          <FilmStrip size={15} aria-hidden className="ph" /> ثبت تماشای جدید
        </button>
        <button onClick={() => onNav("#/reviews")} className="rounded-xl border border-line bg-panel px-4 py-2.5 text-mute hover:border-accent/60 hover:text-ink">
          <Star size={15} aria-hidden className="ph" /> نقد و نظرهای من
        </button>
        <button onClick={() => onNav("#/notifications")} className="rounded-xl border border-line bg-panel px-4 py-2.5 text-mute hover:border-accent/60 hover:text-ink">
          <ThumbsUp size={15} aria-hidden className="ph" /> اعلان‌ها
        </button>
      </div>
    </div>
  );
}
