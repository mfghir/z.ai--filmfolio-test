"use client";

import { CalendarBlank, Cards, FilmSlate, FilmStrip, User, Users } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useState, type ReactNode } from "react";
import Avatar from "@/components/Avatar";
import { faNum, genreFa } from "@/lib/constants";
import { fetchUserOpenRoom, type PartyRoom } from "@/lib/party";
import { fetchListsForOwner } from "@/lib/lists";
import {
  deriveItems,
  followersOf,
  followingOf,
  followUser,
  isFollowing,
  loadStore,
  logActivity,
  unfollowUser,
  type AppUser,
} from "@/lib/storage";
import type { Item, MovieList } from "@/lib/types";

/* ============================================================================
   هدر اختصاصی پروفایل عمومی + تب‌ها (v6.2 — §۴٫۳ سند design.me)
   کارت هدر: آواتار بزرگ، نام، آمار فالو، تاریخ عضویت، نشان نقش و دکمهٔ فالو —
   زیر آن دو تب: «<FilmStrip size={15} aria-hidden className="ph" /> دیوار عنوان‌ها» (همان Watchlist با hideHeader) و «<Cards size={15} aria-hidden className="ph" /> لیست‌های عمومی».
   ============================================================================ */

const faJoinDate = (ts: number) =>
  new Date(ts).toLocaleDateString("fa-IR", { year: "numeric", month: "long" });

export default function ProfilePublicTabs({
  target,
  viewer,
  watchlist, // همان Watchlist کامل — با hideHeader از page.tsx می‌آید
}: {
  target: AppUser;
  viewer: AppUser | null;
  watchlist: ReactNode;
}) {
  const [tab, setTab] = useState<"diary" | "lists">("diary");
  const [lists, setLists] = useState<MovieList[] | null>(null);
  const [, setFTick] = useState(0); // بعد از فالو/آنفالو دکمه به‌روز شود

  /* لیست‌ها با اولین باز شدن تب خوانده می‌شوند (lazy) — RLS عمومی‌ها را برمی‌گرداند
     v6.16 — لیست‌های «فقط با لینک» از تب پروفایل حذف می‌شوند (مگر بیننده خود صاحب لیست باشد) */
  useEffect(() => {
    if (tab !== "lists" || lists) return;
    void (async () => {
      const rows = await fetchListsForOwner(target.id);
      const isOwn = viewer?.id === target.id;
      setLists(isOwn ? rows : rows.filter((l) => l.visibility === "public" || l.visibility === "followers"));
    })();
  }, [tab, lists, target.id, viewer?.id]);

  /* v6.6 — بنر «هم‌تماشایی در جریان»: اتاق بازِ میزبانی‌شدهٔ این کاربر */
  const [openRoom, setOpenRoom] = useState<PartyRoom | null>(null);
  useEffect(() => {
    if (!viewer) return;
    let dead = false;
    void (async () => {
      const r = await fetchUserOpenRoom(target.id);
      if (!dead) setOpenRoom(r);
    })();
    return () => {
      dead = true;
    };
  }, [viewer, target.id]);

  const own = viewer?.id === target.id;
  const toggleFollow = () => {
    if (!viewer) return;
    if (isFollowing(viewer.id, target.id)) {
      unfollowUser(viewer.id, target.id);
      logActivity("unfollow", viewer.id, viewer.name, target.name);
    } else {
      followUser(viewer.id, target.id);
      logActivity("follow", viewer.id, viewer.name, target.name);
    }
    setFTick((t) => t + 1);
  };

  const tabCls = (on: boolean) =>
    `rounded-xl px-4 py-2 text-[13px] font-bold transition ${
      on ? "bg-accent text-accent-ink" : "border border-line bg-panel text-mute hover:text-ink"
    }`;

  return (
    <div>
      {/* کارت هدر پروفایل — v6.2 */}
      <div className="mt-6 flex flex-wrap items-center gap-4 rounded-3xl border border-line bg-panel p-4 min-[480px]:p-4">
        <Avatar uid={target.id} name={target.name} size={88} />
        <div className="min-w-0 flex-1">
          <h1
            className="flex flex-wrap items-center gap-2 text-[clamp(1.3rem,4.5vw,1.9rem)] font-extrabold leading-relaxed"
            dir="auto"
          >
            {target.name}
            {own && <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-bold text-accent">شما</span>}
            {target.role === "admin" && (
              <span className="rounded-full bg-accent/12 px-2.5 py-0.5 text-[11px] font-bold text-admin">ادمین سایت</span>
            )}
            {target.role === "moderator" && (
              <span className="rounded-full bg-success/12 px-2.5 py-0.5 text-[11px] font-bold text-success">ناظر محتوا</span>
            )}
          </h1>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[12px]">
            <span className="rounded-full bg-card px-3 py-1 text-mute">
              <Users size={15} aria-hidden className="ph" /> {faNum(followersOf(target.id).length)} فالوکننده
            </span>
            <span className="rounded-full bg-card px-3 py-1 text-mute">
              <User size={15} aria-hidden className="ph" /> {faNum(followingOf(target.id).length)} فالو‌شده
            </span>
            <span className="rounded-full bg-card px-3 py-1 text-mute">
              <CalendarBlank size={15} aria-hidden className="ph" /> عضویت از {faJoinDate(target.createdAt)}
            </span>
            {target.location && (
              <span className="rounded-full bg-card px-3 py-1 text-mute" dir="auto">📍 {target.location}</span>
            )}
          </div>
          {/* v6.19 — بایو + ژانرهای محبوب (spec §۳٫۷) */}
          {target.bio && (
            <p className="mt-2.5 max-w-[60ch] text-[12.5px] leading-6 text-mute" dir="auto">
              {target.bio}
            </p>
          )}
          {target.favGenres.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {target.favGenres.slice(0, 8).map((g) => (
                <span key={g} className="rounded-full bg-accent/12 px-2.5 py-1 text-[11px] font-bold text-accent">
                  {genreFa(g)}
                </span>
              ))}
            </div>
          )}
          {target.favMovies.length > 0 && (
            <div className="mt-2">
              <b className="text-[11.5px] text-faint">محبوب‌هایش:</b>
              <span className="ms-1 text-[12px] text-mute" dir="auto">
                {(deriveItems(loadStore(target.id)) as Item[])
                  .filter((it) => target.favMovies.includes(it.id))
                  .slice(0, 6)
                  .map((it) => it.t)
                  .join(" · ") || "—"}
              </span>
            </div>
          )}
        </div>
        {/* فالو/آنفالو برای بینندهٔ لاگین‌شده */}
        {viewer && !own && (
          <button
            onClick={toggleFollow}
            className={`rounded-xl px-4 py-2.5 text-[13px] font-bold transition ${
              isFollowing(viewer.id, target.id)
                ? "border border-line bg-card text-mute hover:border-danger hover:text-danger"
                : "bg-accent text-accent-ink hover:brightness-110"
            }`}
          >
            {isFollowing(viewer.id, target.id) ? "✓ فالو‌شده — لغو" : "+ فالو"}
          </button>
        )}
        {!viewer && (
          <a
            href="/#/auth"
            className="rounded-xl border border-line bg-card px-4 py-2.5 text-[13px] text-mute transition hover:border-accent hover:text-ink"
          >
            ورود برای فالو و رأی
          </a>
        )}
      </div>

      {/* v6.6 — بنر «هم‌تماشایی در جریان» */}
      {viewer && openRoom && (
        <div className={`mt-3 flex flex-wrap items-center gap-2.5 rounded-2xl border px-4 py-3 ${
          openRoom.watchState === "running" ? "border-accent/50 bg-accent/5" : "border-line bg-panel"
        }`}>
          <span className="text-[18px]" aria-hidden><FilmSlate size={17} aria-hidden className="ph" /></span>
          <div className="min-w-0 flex-1">
            <b className="block text-[13px]">
              {openRoom.watchState === "running"
                ? "هم‌تماشایی در جریان است"
                : openRoom.watchState === "scheduled"
                  ? "هم‌تماشایی زمان‌بندی‌شده دارد"
                  : "اتاق تماشای باز دارد"}
            </b>
            <span className="block truncate text-[11.5px] leading-6 text-mute" dir="auto">
              «{openRoom.movieTitle || "فیلم هنوز انتخاب نشده"}» · میزبان: {target.name} · کد{" "}
              <b dir="ltr">{openRoom.code}</b>
            </span>
          </div>
          <button
            onClick={() => {
              window.location.hash = `#/party?c=${encodeURIComponent(openRoom.code)}`;
            }}
            className="rounded-xl bg-accent px-3.5 py-2 text-[12.5px] font-bold text-accent-ink transition hover:brightness-110"
          >
            پیوستن به اتاق
          </button>
        </div>
      )}

      {/* تب‌ها */}
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => setTab("diary")} className={tabCls(tab === "diary")} aria-pressed={tab === "diary"}>
          <FilmStrip size={15} aria-hidden className="ph" /> دیوار عنوان‌ها
          {/* v6.16 — نشان حالت قفل لیست برای خود صاحب پروفایل */}
          {own && target.listPrivacy !== "public" && (
            <b className="ms-1.5 rounded-full bg-warn/12 px-2 py-0.5 text-[10.5px] font-bold text-warn">
              {target.listPrivacy === "private" ? "خصوصی" : target.listPrivacy === "link" ? "فقط با لینک" : "فقط فالوها"}
            </b>
          )}
        </button>
        <button onClick={() => setTab("lists")} className={tabCls(tab === "lists")} aria-pressed={tab === "lists"}>
          <Cards size={15} aria-hidden className="ph" /> لیست‌های عمومی
          {lists && lists.length > 0 && <b className="ms-1.5 text-[11px] opacity-80">({faNum(lists.length)})</b>}
        </button>
      </div>

      {/* محتوای تب */}
      {tab === "diary" ? (
        watchlist
      ) : lists === null ? (
        <p className="mt-6">
          <span className="flex items-center gap-2 text-[13px] text-mute">
            <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
            در حال خواندن لیست‌ها…
          </span>
        </p>
      ) : lists.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line px-5 py-8 min-[900px]:py-8 text-center">
          <div className="text-4xl"><Cards size={17} aria-hidden className="ph" /></div>
          <h3 className="mt-3 font-extrabold">هنوز لیست عمومی‌ای ندارد</h3>
          <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
            لیست‌های عمومی مجموعه‌های موضوعی اعضاست؛ اگر بسازد این‌جا می‌آید.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 min-[860px]:grid-cols-3">
          {lists.map((l) => (
            <a
              key={l.id}
              href={`/lists?l=${encodeURIComponent(l.id)}`}
              className="rounded-2xl border border-line bg-panel p-4 transition hover:border-accent"
            >
              <div className="flex items-center gap-2">
                <Avatar uid={l.owner} name={l.ownerName ?? target.name} size={26} />
                <b className="min-w-0 flex-1 truncate text-[14px]" dir="auto">{l.title}</b>
                {/* v6.16 — نشان حالت‌های غیرعمومی (فقط برای خود صاحب لیست نشان داده می‌شوند) */}
                {own && l.visibility !== "public" && (
                  <span className="shrink-0 rounded-full bg-warn/12 px-2 py-0.5 text-[10px] font-bold text-warn">
                    {l.visibility === "private" ? "خصوصی" : l.visibility === "link" ? "با لینک" : "فالوها"}
                  </span>
                )}
              </div>
              {l.description && (
                <p className="mt-1.5 line-clamp-2 text-[12px] leading-6 text-mute" dir="auto">{l.description}</p>
              )}
              <div className="mt-3 flex gap-1.5">
                {l.items.slice(0, 6).map((row) =>
                  row.poster ? (
                    <img key={row.id} src={row.poster} alt="" referrerPolicy="no-referrer" loading="lazy" className="aspect-2/3 h-[52px] w-[35px] rounded-md border border-line object-cover" />
                  ) : (
                    <div key={row.id} className="grid aspect-2/3 h-[52px] w-[35px] place-items-center rounded-md border border-line bg-card text-sm"><FilmSlate size={17} aria-hidden className="ph" /></div>
                  )
                )}
                {l.items.length === 0 && <span className="text-[11.5px] text-faint">خالی</span>}
              </div>
              <div className="mt-2.5 text-[11.5px] text-faint">{faNum(l.items.length)} عنوان · باز کردن در صفحهٔ لیست‌ها ←</div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
