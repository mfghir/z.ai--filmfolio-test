"use client";

import { ChatCircleText, MagnifyingGlass, PencilSimple, Star, TrashSimple, FilmStrip } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useMemo, useState } from "react";
import ConfirmModal from "@/components/ConfirmModal";
import Poster from "@/components/Poster";
import { faNum, faRate, stateColor, stateFa } from "@/lib/constants";
import {
  catalogBase,
  commentsSent,
  deriveItems,
  loadStore,
  loadUsers,
  setFeedback,
  type AppUser,
} from "@/lib/storage";
import type { Item } from "@/lib/types";

/* ============================================================================
   نقد و نظرهای من (v6.19 — صفحهٔ تازه؛ §۳٫۴ spec پنل‌ها)
   دو بخش:
   ۱) نقد و امتیازهای دیاری خودم — هر ردیف: پوستر، عنوان، سال، امتیاز من، وضعیت،
      متن نقد، تاریخ تماشا + ویرایش (در دیاری) و رفتن به صفحهٔ عنوان
   ۲) کامنت‌های من روی فیلم‌های دیگران — با وضعیت انتشار و امکان حذف
   جلوگیری از نقد تکراری ذاتی مدل است: هر عنوان یک ردیف نقد دارد؛ هر (فیلم، بیننده)
   هم حداکثر یک کامنت در جدول feedback (unique constraint).
   ============================================================================ */

type SortKey = "recent" | "rateDesc" | "rateAsc";
type KindFilter = "all" | "rated" | "text" | "state";

export default function MyReviews({ me, onNav }: { me: AppUser; onNav: (hash: string) => void }) {
  const [tick, setTick] = useState(0); // بعد از حذف کامنت
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<KindFilter>("all");
  const [sort, setSort] = useState<SortKey>("recent");
  const [tab, setTab] = useState<"notes" | "comments">("notes");
  const [delComment, setDelComment] = useState<{ movieUid: string; movieId: string; text: string } | null>(null);
  const [msg, setMsg] = useState("");

  const catalogIds = useMemo(() => new Set(catalogBase().map((it) => it.id)), []);

  const reviews = useMemo(() => {
    let arr = deriveItems(loadStore(me.id)).filter(
      (it) => (it.note && it.note.trim()) || it.state || it.myRating != null
    );
    const query = q.trim().toLowerCase();
    if (query) {
      arr = arr.filter(
        (it) =>
          it.t.toLowerCase().includes(query) ||
          (it.note ?? "").toLowerCase().includes(query)
      );
    }
    if (kind === "rated") arr = arr.filter((it) => it.myRating != null);
    if (kind === "text") arr = arr.filter((it) => it.note && it.note.trim());
    if (kind === "state") arr = arr.filter((it) => it.state);
    if (sort === "rateDesc") arr = [...arr].sort((a, b) => (b.myRating ?? -1) - (a.myRating ?? -1));
    else if (sort === "rateAsc") arr = [...arr].sort((a, b) => (a.myRating ?? 11) - (b.myRating ?? 11));
    else arr = [...arr].reverse(); // تازه‌ها اول — ترتیب اضافه‌شدن
    return arr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.id, q, kind, sort]);

  const comments = useMemo(() => commentsSent(me.id), [me.id, tick]);

  /* متن و صاحبِ فیلمِ هر کامنت — از استور صاحب (اگر عنوان حذف شده باشد پیام امن) */
  const commentCtx = (movieUid: string, movieId: string) => {
    const owner = loadUsers().find((u) => u.id === movieUid);
    const it = (deriveItems(loadStore(movieUid)) as Item[]).find((x) => x.id === movieId);
    return { ownerName: owner?.name ?? "عضو", title: it?.t ?? "عنوان حذف‌شده" };
  };

  const removeComment = (movieUid: string, movieId: string) => {
    setFeedback(movieUid, movieId, me.id, me.name, null, null);
    setDelComment(null);
    setMsg("کامنت حذف شد.");
    setTick((t) => t + 1);
  };

  /* ویرایش نقد در دیاری — همان دیالوگ ویرایشِ Watchlist باز می‌شود */
  const editReview = (it: Item) => {
    try {
      sessionStorage.setItem("ff-open-item", it.id);
    } catch {
      /* حافظهٔ خصوصی — بی‌اهمیت */
    }
    onNav("#/my-list");
  };

  const tabBtn = (key: "notes" | "comments", label: string, count: number) => (
    <button
      onClick={() => setTab(key)}
      className={`rounded-lg px-3 py-2 text-[12.5px] transition sm:px-4 ${
        tab === key ? "bg-accent font-bold text-accent-ink" : "text-mute hover:text-ink"
      }`}
    >
      {label} ({faNum(count)})
    </button>
  );

  const chip = (key: KindFilter, label: string) => (
    <button
      onClick={() => setKind(key)}
      className={`rounded-full px-3 py-1.5 text-[11.5px] transition ${
        kind === key ? "bg-accent font-bold text-accent-ink" : "bg-card text-mute hover:text-ink"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">نقد و نظرهای من</h1>
      <p className="mt-1 text-[13px] text-mute">
        همهٔ نقد و امتیازهایی که در دیاری‌ات ثبت کرده‌ای + کامنت‌هایی که روی فیلم‌های دیگران گذاشته‌ای — یک‌جا.
      </p>

      {/* تب‌ها */}
      <div className="mt-4 flex gap-1.5">
        {tabBtn("notes", "نقد و امتیازهای من", reviews.length)}
        {tabBtn("comments", "کامنت‌های ارسالی", comments.length)}
      </div>

      {tab === "notes" && (
        <>
          {/* سرچ + فیلتر + ترتیب */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <div className="flex min-w-[180px] flex-1 items-center gap-2 rounded-xl border border-line bg-card px-3 py-2">
              <MagnifyingGlass size={15} aria-hidden className="ph text-faint" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="جست‌وجو در عنوان یا متن نقد…"
                aria-label="جست‌وجو در نقد‌ها"
                className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none"
                dir="auto"
              />
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label="ترتیب نمایش"
              className="cursor-pointer rounded-xl border border-line bg-card px-3 py-2 text-[12.5px] text-mute"
            >
              <option value="recent">تازه‌ترین ثبت</option>
              <option value="rateDesc">بالاترین امتیاز</option>
              <option value="rateAsc">پایین‌ترین امتیاز</option>
            </select>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {chip("all", "همه")}
            {chip("rated", "دارای امتیاز")}
            {chip("text", "دارای متن نقد")}
            {chip("state", "دارای وضعیت")}
          </div>

          {/* فهرست نقد‌ها */}
          {reviews.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-line bg-panel px-5 py-10 text-center">
              <div className="text-3xl"><Star size={30} aria-hidden className="ph" /></div>
              <p className="mt-2 text-[13px] text-mute">
                {q || kind !== "all"
                  ? "چیزی با این فیلتر پیدا نشد — فیلتر را «همه» بگذار."
                  : "هنوز نقد یا امتیازی ثبت نکرده‌ای — از «ثبت سریع تماشا» شروع کن."}
              </p>
              <button
                onClick={() => {
                  try {
                    sessionStorage.setItem("ff-quick-add", "1");
                  } catch {
                    /* بی‌اهمیت */
                  }
                  onNav("#/my-list");
                }}
                className="mt-4 rounded-xl bg-accent px-4 py-2.5 text-[13px] font-bold text-accent-ink"
              >
                <FilmStrip size={15} aria-hidden className="ph" /> رفتن به دیاری من
              </button>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-2.5">
              {reviews.map((it) => (
                <article key={it.id} className="flex gap-3 rounded-2xl border border-line bg-panel p-3">
                  <div className="w-[54px] shrink-0 overflow-hidden rounded-xl">
                    <Poster src={it.poster} title={it.t} origin={it.origin} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {catalogIds.has(it.id) ? (
                        <a href={`/movie/${it.id}`} className="text-[13.5px] font-extrabold text-ink hover:text-accent" dir="auto">
                          {it.t}
                        </a>
                      ) : (
                        <b className="text-[13.5px] text-ink" dir="auto">{it.t}</b>
                      )}
                      {it.year != null && <span className="text-[11px] text-faint">{faNum(it.year)}</span>}
                      {it.myRating != null && (
                        <span className="rounded-full bg-warn/12 px-2 py-0.5 text-[11px] font-bold text-warn">
                          ★ {faRate(it.myRating)}
                        </span>
                      )}
                      {it.state && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                          style={{ background: `${stateColor(it.state, undefined)}22`, color: stateColor(it.state, undefined) }}
                        >
                          {stateFa(it.state)}
                        </span>
                      )}
                    </div>
                    {it.note && it.note.trim() && (
                      <p className="mt-1.5 line-clamp-3 text-[12.5px] leading-6 text-mute" dir="auto">
                        {it.note}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-faint">
                      {it.watchedDate && <span>تاریخ تماشا: {faNum(it.watchedDate)}</span>}
                      {it.voice && <span>🎤 نظر صوتی دارد</span>}
                      <button
                        onClick={() => editReview(it)}
                        className="ms-auto rounded-lg border border-line px-2.5 py-1 text-[11.5px] text-mute transition hover:border-accent/60 hover:text-accent"
                      >
                        <PencilSimple size={13} aria-hidden className="ph" /> ویرایش در دیاری
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "comments" && (
        <div className="mt-4">
          {comments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-panel px-5 py-10 text-center">
              <div className="text-3xl"><ChatCircleText size={30} aria-hidden className="ph" /></div>
              <p className="mt-2 text-[13px] text-mute">
                هنوز روی فیلم‌های دیگران کامنت ننوشته‌ای — از صفحهٔ هر عنوان می‌توانی لایک و کامنت بگذاری.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {comments.map((c) => {
                const ctx = commentCtx(c.movieUid, c.movieId);
                return (
                  <article key={c.movieUid + "/" + c.movieId} className="rounded-2xl border border-line bg-panel p-3">
                    <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                      <b className="text-ink" dir="auto">{ctx.title}</b>
                      <span className="text-faint">— لیست {ctx.ownerName}</span>
                      {c.approved ? (
                        <span className="rounded-full bg-success/12 px-2 py-0.5 text-[10.5px] font-bold text-success">منتشرشده</span>
                      ) : (
                        <span className="rounded-full bg-warn/12 px-2 py-0.5 text-[10.5px] font-bold text-warn">در انتظار تأیید صاحب لیست</span>
                      )}
                      {c.vote === 1 && <span className="text-[11px] text-accent">👍 لایک</span>}
                      {c.vote === -1 && <span className="text-[11px] text-faint">👎 دیس‌لایک</span>}
                      <span className="ms-auto text-[10.5px] text-faint">{new Date(c.ts).toLocaleDateString("fa-IR")}</span>
                    </div>
                    {c.comment && (
                      <p className="mt-1.5 text-[12.5px] leading-6 text-mute" dir="auto">
                        {c.comment}
                      </p>
                    )}
                    <button
                      onClick={() => setDelComment({ movieUid: c.movieUid, movieId: c.movieId, text: ctx.title })}
                      className="mt-2 rounded-lg border border-line px-2.5 py-1 text-[11.5px] text-danger-soft transition hover:border-danger"
                    >
                      <TrashSimple size={13} aria-hidden className="ph" /> حذف کامنت و رأی
                    </button>
                  </article>
                );
              })}
            </div>
          )}
          {msg && <p className="mt-3 text-[12.5px] text-success">{msg}</p>}
        </div>
      )}

      {/* تأیید حذف کامنت — عمل مخرب با مودال تأیید */}
      <ConfirmModal
        open={!!delComment}
        title="حذف کامنت"
        message={`کامنت و رأی تو روی «${delComment?.text ?? ""}» برای همیشه حذف می‌شود. ادامه می‌دهی؟`}
        confirmLabel="بله، حذف شود"
        danger
        onConfirm={() => delComment && removeComment(delComment.movieUid, delComment.movieId)}
        onCancel={() => setDelComment(null)}
      />
    </div>
  );
}
