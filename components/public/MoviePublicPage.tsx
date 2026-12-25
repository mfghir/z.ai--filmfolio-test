"use client";

import { BookOpen, Check, FilmSlate, Plus, ThumbsDown, ThumbsUp, Warning } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useState, type CSSProperties } from "react";
import Avatar from "@/components/Avatar";
import Poster from "@/components/Poster";
import { Button } from "@/components/ui/button";
import { DEFAULT_GENRES, DEFAULT_ORIGINS, DEFAULT_TYPES, faBig, faNum, faRate, genreFa, genreColor, originFa, STATES, typeFa } from "@/lib/constants";
import { aggregateMovie, catalog, ensureBooted, type MovieAggregate } from "@/lib/publicData";
import type { AppUser } from "@/lib/storage";
import type { Item } from "@/lib/types";

/* ============================================================================
   صفحهٔ عمومی عنوان (v6.1 — §۴٫۵ و §۴٫۶ سند design.me)
   URL مستقل /movie/[id] برای هر عنوان کاتالوگ — قابل اشتراک‌گذاری:
   اطلاعات رسمی + تجمیع اعضا (چه کسانی دارند، وضعیت‌ها، میانگین امتیاز شخصی،
   رأی‌ها و کامنت‌های تأییدشده). متن شخصی noteها نمایش داده نمی‌شود.
   ============================================================================ */

export default function MoviePublicPage({ id }: { id: string }) {
  const [me, setMe] = useState<AppUser | null>(null);
  const [bootErr, setBootErr] = useState("");
  const [agg, setAgg] = useState<MovieAggregate | null>(null);

  useEffect(() => {
    void (async () => {
      const r = await ensureBooted();
      setMe(r.me);
      if (r.setupMissing || r.offline) setBootErr("اتصال به دیتابیس برقرار نشد — تجمیع اعضا فعلاً در دسترس نیست.");
      /* v6.16 — بیننده هم پاس داده می‌شود تا اعضای لیست‌قفل (خصوصی/لینکی/فالوییِ‌غیرمرتبط) در تجمیع نیایند */
      else setAgg(aggregateMovie(id, r.me));
    })();
  }, [id]);

  const movie: Item | undefined = catalog().find((x) => x.id === id);

  if (!movie) {
    return (
      <div className="rounded-2xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
        <div className="text-4xl"><FilmSlate size={17} aria-hidden className="ph" /></div>
        <h1 className="mt-3 font-extrabold">این عنوان در کاتالوگ رسمی نیست</h1>
        <p className="mt-2 text-[13px] leading-7 text-mute">
          عنوان‌های دستی اعضا فقط داخل پروفایل خودشان دیده می‌شوند؛ این صفحه برای کاتالوگ رسمی سایت است.
        </p>
        <Button className="mt-4" variant="outline" asChild>
          <a href="/discover">→ بازگشت به کشف عنوان‌ها</a>
        </Button>
      </div>
    );
  }

  const summary = agg?.presences.find((p) => p.item.summary)?.item.summary ?? null;
  const mine = me ? agg?.presences.find((p) => p.user.id === me.id) : undefined;

  return (
    <div>
      <a href="/discover" className="text-[12.5px] text-mute transition hover:text-ink">
        → کشف عنوان‌ها
      </a>

      <div className="mt-4 flex flex-col gap-5 min-[640px]:flex-row">
        <div className="w-40 shrink-0 self-center min-[640px]:self-start">
          <Poster src={movie.poster} title={movie.t} origin={movie.origin} />
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.3rem,4.5vw,1.9rem)] font-extrabold leading-relaxed" dir="auto">
            {movie.t}
          </h1>

          {/* چیپ‌های مشخصات */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className="rounded-full bg-card px-2.5 py-0.5 text-mute">{originFa(movie.origin, DEFAULT_ORIGINS)}</span>
            <span className="rounded-full bg-card px-2.5 py-0.5 text-mute">{typeFa(movie.type, DEFAULT_TYPES)}</span>
            {movie.year && <span className="rounded-full bg-card px-2.5 py-0.5 text-mute">{faNum(movie.year)}</span>}
            {movie.genre && (
              <span
                className="chip-tint rounded-full px-2.5 py-0.5 font-medium"
                style={{ "--c": genreColor(movie.genre, DEFAULT_GENRES), background: genreColor(movie.genre, DEFAULT_GENRES) + "1f" } as CSSProperties}
              >
                {genreFa(movie.genre, DEFAULT_GENRES)}
              </span>
            )}
          </div>

          {/* نوار امتیازها */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {movie.imdb != null && (
              <span
                className="chip-tint inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-extrabold"
                style={{ "--c": "#facc15", background: "#facc151f" } as CSSProperties}
              >
                <span aria-hidden>★</span> {faRate(movie.imdb)}
                <span className="text-[11px] font-bold opacity-90">IMDb</span>
                {movie.imdbVotes != null && (
                  <span className="text-[10.5px] font-bold opacity-75">({faBig(movie.imdbVotes)} رأی)</span>
                )}
              </span>
            )}
            {agg?.avgMyRating != null && (
              <span
                className="chip-tint inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-extrabold"
                style={{ "--c": "#a855f7", background: "#a855f71f" } as CSSProperties}
                title="میانگین «امتیاز من»ی اعضایی که این عنوان را ثبت کرده‌اند"
              >
                <span aria-hidden>★</span> {faRate(agg.avgMyRating)}
                <span className="text-[11px] font-bold opacity-90">امتیاز اعضا</span>
              </span>
            )}
            {agg && (
              <>
                <span className="rounded-xl border border-line bg-card px-3 py-1.5 text-[12.5px] font-bold text-mute">
                  <ThumbsUp size={15} aria-hidden className="ph" /> {faNum(agg.likes)}
                </span>
                <span className="rounded-xl border border-line bg-card px-3 py-1.5 text-[12.5px] font-bold text-mute">
                  <ThumbsDown size={15} aria-hidden className="ph" /> {faNum(agg.dislikes)}
                </span>
              </>
            )}
          </div>

          {/* خلاصهٔ داستان — اگر عضوی خلاصه نوشته باشد */}
          {summary && (
            <div className="mt-4 rounded-xl border border-line bg-card px-3.5 py-3">
              <div className="mb-1 text-[11.5px] font-bold text-faint"><BookOpen size={15} aria-hidden className="ph" /> خلاصهٔ داستان</div>
              <p className="whitespace-pre-wrap text-[13px] leading-7 text-mute" dir="auto">{summary}</p>
            </div>
          )}

          {/* کنش ورود/ثبت */}
          <div className="mt-4 flex flex-wrap gap-2.5">
            {!me && (
              <Button asChild>
                <a href="/#/auth">ورود / ثبت‌نام برای ثبت در لیست من</a>
              </Button>
            )}
            {me && (
              <>
                <Button asChild>
                  <a href="/#/my-list">{mine ? <><Check size={13} aria-hidden className="ph" /> در لیست من هست — دیدن لیست</> : <><Plus size={13} aria-hidden className="ph" /> ثبت در لیست من</>}</a>
                </Button>
                <Button variant="outline" asChild>
                  <a href={`/#/u/${encodeURIComponent(me.id)}`}>پروفایل من</a>
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {bootErr && (
        <p className="mt-5 rounded-2xl border border-line bg-panel px-4 py-3 text-[13px] text-mute"><Warning size={15} aria-hidden className="ph" /> {bootErr}</p>
      )}

      {/* تجمیع اعضا */}
      {agg && (
        <>
          <section className="mt-6">
            <h2 className="text-[15px] font-extrabold">
              در لیست {faNum(agg.presences.length)} عضو
            </h2>
            {agg.presences.length === 0 ? (
              <p className="mt-2 text-[13px] leading-7 text-mute">
                هنوز هیچ عضوی این عنوان را ثبت نکرده — اولین نفر باش!
              </p>
            ) : (
              <>
                {/* وضعیت‌های اعضا */}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {Object.entries(agg.stateCounts).map(([k, n]) => {
                    const st = STATES.find((s) => s.key === k);
                    if (!st) return null;
                    return (
                      <span
                        key={k}
                        className="chip-tint rounded-full px-2.5 py-1 text-[11.5px] font-bold"
                        style={{ "--c": st.color, background: st.color + "1c", border: `1px solid ${st.color}55` } as CSSProperties}
                      >
                        {st.fa}: {faNum(n)}
                      </span>
                    );
                  })}
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 min-[560px]:grid-cols-2">
                  {agg.presences.map((p) => (
                    <a
                      key={p.user.id}
                      href={`/#/u/${encodeURIComponent(p.user.id)}`}
                      className="flex items-center gap-2.5 rounded-2xl border border-line bg-panel p-2.5 transition hover:border-accent"
                    >
                      <Avatar uid={p.user.id} name={p.user.name} size={36} />
                      <div className="min-w-0 flex-1">
                        <b className="block truncate text-[13px]" dir="auto">{p.user.name}</b>
                        <span className="text-[11px] text-faint">
                          {p.item.myRating != null ? `امتیازش: ${faRate(p.item.myRating)}` : "بدون امتیاز شخصی"}
                          {p.item.state ? ` · ${STATES.find((s) => s.key === p.item.state)?.fa ?? ""}` : ""}
                        </span>
                      </div>
                      <span className="shrink-0 text-[11.5px] text-faint">دیدن پروفایل ←</span>
                    </a>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="mt-6">
            <h2 className="text-[15px] font-extrabold">
              کامنت‌های اعضا {agg.comments.length > 0 && <span className="text-faint">({faNum(agg.comments.length)})</span>}
            </h2>
            {agg.comments.length === 0 ? (
              <p className="mt-2 text-[13px] leading-7 text-mute">
                کامنت منتشرشده‌ای روی این عنوان نیست — کامنت‌ها بعد از تأیید صاحب لیست این‌جا می‌آیند.
              </p>
            ) : (
              <div className="mt-3 flex flex-col gap-2.5">
                {agg.comments.map((c, i) => (
                  <div key={`${c.voter}-${c.ts}-${i}`} className="rounded-2xl border border-line bg-panel p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px]" dir="auto">
                        <b>{c.voterName}</b> روی لیست{" "}
                        <a className="text-accent hover:underline" href={`/#/u/${encodeURIComponent(c.ownerUid)}`}>
                          صاحب عنوان
                        </a>{" "}
                        نوشت:
                      </span>
                      <span className="shrink-0 text-[11px] text-faint">
                        {new Date(c.ts).toLocaleDateString("fa-IR")}
                      </span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-7 text-mute" dir="auto">{c.text}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
