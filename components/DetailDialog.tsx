"use client";

import { BookOpen, CalendarBlank, ChatCircleText, FilmSlate, Info, LinkSimple, Microphone, PencilSimple, PlayCircle, Play, Star, ThumbsDown, ThumbsUp, Trash } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useState, type CSSProperties } from "react";
import Poster from "./Poster";
import VoicePlayer from "./VoicePlayer";
import Avatar from "./Avatar";
import { Dialog, DialogCloseX, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Item, Label } from "@/lib/types";
import {
  faBig,
  faNum,
  faRate,
  genreColor,
  genreFa,
  originFa,
  ORIGIN_COLORS,
  stateColor,
  stateFa,
  typeColor,
  typeFa,
} from "@/lib/constants";
import { movieComments, movieVotes, loadUsers, type AppUser } from "@/lib/storage";
import { renderWithMentions } from "@/lib/mentions";
import { wikiSummary, type WikiSummary } from "@/lib/wiki";
import { trailerSearchUrl } from "@/lib/utils";
import { trailerVideo, ytThumb, ytThumbProxy, ytEmbedUrl, cachedAutoTrailer, fetchAutoTrailer } from "@/lib/trailers"; // v6.16.1+2+4 — تریلر خودکار کاتالوگ، زمان اجرا و بندانگشتی پروکسی‌شده

/* مودال جزئیات عنوان — v6.16.2:
   · تریلر به‌صورت «فاساد» (بندانگشتی یوتیوب + دکمهٔ پخش) — با کلیک پخش‌کننده جایگزین می‌شود؛
     منبع تریلر به‌ترتیب: لینک دستی صاحب لیست > نقشهٔ ثابت کاتالوگ (data/trailers.json) >
     جست‌وجوی خودکار زمانِ اجرا (مثل خلاصهٔ ویکی — برای هر عنوانی کار می‌کند و کش می‌شود).
     v6.16.4 — بندانگشتی از پروکسی تصویر wsrv.nl هم می‌آید (شبکه‌های بدون دسترسی به ytimg)،
     فال‌بک‌ها گرادیانی و خوش‌ظاهرند و ارتفاع باکس با max-h مهار می‌شود.
   · «اطلاعات فیلم» و «نظر من» دو کارت تمام‌عرض زیر هم‌اند (بان‌های افقی) — v6.16.3.
   · بازخورد بینندگان (رأی + کامنت‌ها) بخش مستقل خودش است. */

/* فاساد پخش‌کنندهٔ تریلر — بندانگشتی با دکمهٔ پخش؛ کلیک → iframe با پخش خودکار
   v6.16.4 — زنجیرهٔ بندانگشتی: maxres مستقیم → hq مستقیم → hq از پروکسی wsrv.nl
   (برای شبکه‌هایی که ytimg فیلتر است) → در نهایت یک جعبهٔ گرادیانی خوش‌ظاهر با
   لینک تماشا؛ دیگر هیچ‌وقت باکس سیاه/خالی یا خاکستری نمی‌ماند. ارتفاع هم با
   max-h مهار می‌شود. export برای استفادهٔ مودال «شانسی». */
export function TrailerFacade({ vid }: { vid: string }) {
  const [playing, setPlaying] = useState(false);
  const [thumb, setThumb] = useState(0); // 0=maxres مستقیم 1=hq مستقیم 2=hq پروکسی 3=فال‌بک
  if (thumb >= 3)
    return (
      <div className="relative flex aspect-video min-h-[170px] max-h-[430px] w-full shrink-0 flex-col items-center justify-center gap-3 bg-gradient-to-bl from-accent/25 via-card to-warn/15 text-mute">
        <PlayCircle size={34} aria-hidden className="ph text-accent" />
        <span className="text-[12px]">بندانگشتی تریلر در دسترس نیست — ولی می‌توانی ببینی:</span>
        <a
          href={`https://www.youtube.com/watch?v=${vid}`}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl bg-accent px-4 py-2 text-[12.5px] font-bold text-accent-ink transition hover:brightness-110"
          dir="ltr"
        >
          تماشا در یوتیوب ↗
        </a>
      </div>
    );
  return (
    <div className="relative aspect-video min-h-[170px] max-h-[430px] w-full shrink-0 overflow-hidden bg-black">
      {playing ? (
        <iframe
          src={ytEmbedUrl(vid, true)}
          title="تریلر"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; autoplay"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={thumb === 2 ? ytThumbProxy(vid) : ytThumb(vid, thumb === 0)}
            onError={() => setThumb((t) => t + 1)}
            alt="بندانگشتی تریلر"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <button
            onClick={() => setPlaying(true)}
            aria-label="پخش تریلر"
            className="group absolute inset-0 grid cursor-pointer place-items-center bg-black/10 transition hover:bg-black/25"
          >
            <span className="grid size-16 place-items-center rounded-full bg-accent text-accent-ink shadow-2xl transition group-hover:scale-110">
              <Play size={30} weight="fill" aria-hidden className="ph" />
            </span>
          </button>
          <span className="absolute bottom-2 left-2 rounded-full bg-black/65 px-2.5 py-1 text-[10.5px] font-bold text-white">
            تریلر · یوتیوب
          </span>
        </>
      )}
    </div>
  );
}

export default function DetailDialog({
  item,
  customOrigins,
  customTypes,
  customStates,
  customGenres,
  readOnly = false,
  ownerUid,
  viewer = null,
  onPatch,
  onClose,
  onFeedback,
  onEdit,
  onDelete,
}: {
  item: Item | null;
  customOrigins: Label[];
  customTypes: Label[];
  customStates?: Label[];
  customGenres?: Label[];
  readOnly?: boolean;
  ownerUid?: string;
  viewer?: AppUser | null;
  onPatch?: (it: Item, patch: Partial<Item>) => void; // v6.16 — ذخیرهٔ لینک تریلر از خود مودال
  onClose: () => void;
  onFeedback?: (it: Item) => void;
  onEdit: (it: Item) => void;
  onDelete: (it: Item) => void;
}) {
  /* خلاصهٔ خودکار — undefined = در حال دریافت، null = پیدا نشد */
  const [wiki, setWiki] = useState<WikiSummary | undefined>(undefined);
  /* v6.16.2 — تریلر خودکار زمان اجرا (مثل خلاصهٔ ویکی): undefined = در حال
     جست‌وجو، null = پیدا نشد، string = videoId کش‌شده/تازه */
  const [rtVid, setRtVid] = useState<string | null | undefined>(undefined);
  /* v6.16 — ورود لینک تریلر از داخل مودال (فقط صاحب لیست) */
  const [trailerDraft, setTrailerDraft] = useState("");
  const [trailerMsg, setTrailerMsg] = useState("");
  const [trailerForm, setTrailerForm] = useState(false); // فرم تغییر لینک باز باشد؟
  const itemId = item?.id ?? null;
  const hasManualSummary = !!item?.summary;
  const wikiTitle = item?.t ?? "";
  const wikiYear = item?.year ?? null;
  useEffect(() => {
    if (!itemId || hasManualSummary) return;
    setWiki(undefined);
    let dead = false;
    wikiSummary(wikiTitle, wikiYear).then((w) => {
      if (!dead) setWiki(w);
    });
    return () => {
      dead = true;
    };
    // عنوان و سال در طول عمر یک مودال ثابت‌اند
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId, hasManualSummary]);
  useEffect(() => {
    setTrailerDraft(item?.trailer ?? "");
    setTrailerMsg("");
    setTrailerForm(false);
  }, [itemId, item?.trailer]);
  /* v6.16.2 — تریلر خودکار زمان اجرا برای عنوان‌های بیرون از منابع ثابت */
  useEffect(() => {
    setRtVid(undefined);
    const it = item;
    if (!it) return;
    const base = trailerVideo(it);
    if (base && "vid" in base) return; // لینک دستی یا نقشهٔ کاتالوگ داریم
    const cached = cachedAutoTrailer(it.t, it.year);
    if (cached) {
      setRtVid(cached); // از کش محلی — آنی
      return;
    }
    let dead = false;
    fetchAutoTrailer(it.t, it.year).then((v) => {
      if (!dead) setRtVid(v);
    });
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId, item?.t, item?.year]);

  if (!item) return null;

  const oc = ORIGIN_COLORS[item.origin] ?? "#8f8bc0";
  const sc = item.state ? stateColor(item.state, customStates) : null;
  const canVote = readOnly && !!viewer && !!ownerUid && ownerUid !== viewer.id;
  const stats = canVote ? movieVotes(ownerUid!, item.id, viewer!.id) : null;
  /* کامنت‌های منتشرشده (تأییدشدهٔ صاحب لیست) + کامنتِ خودِ بیننده حتی اگر منتظر تأیید باشد */
  const comments = ownerUid ? movieComments(ownerUid, item.id, viewer?.id ?? null) : [];
  /* تریلر: لینک دستی صاحب لیست > تریلر خودکار کاتالوگ > جست‌وجوی زمان اجرا (v6.16.2) */
  const trailer = trailerVideo(item);
  const rtLoading = rtVid === undefined && !(trailer && "vid" in trailer);
  const autoVid = trailer && "vid" in trailer ? trailer.vid : rtVid || null;
  const isOwner = !readOnly && !!onPatch;

  const saveTrailer = () => {
    const url = trailerDraft.trim();
    if (!url) return;
    if (!/^(https?:\/\/|www\.)/i.test(url)) {
      setTrailerMsg("لینک را کامل بچسبان — مثلاً https://youtu.be/…");
      return;
    }
    onPatch?.(item, { trailer: url });
    setTrailerMsg("ذخیره شد ✔ لینک دستی از تریلر خودکار کاتالوگ اولویت دارد.");
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[min(96vw,860px)] min-[480px]:p-6">
        {/* هدر: عنوان + ضربدر */}
        <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
          <DialogTitle className="min-w-0 text-[clamp(1.1rem,3.6vw,1.5rem)] leading-relaxed" dir="auto">
            {item.t}
          </DialogTitle>
          <DialogCloseX onClose={onClose} />
        </div>

        {/* تریلر — فاساد بندانگشتی (بالای مودال، همه‌عرض، ارتفاع مهارشده)
            v6.16.4b — shrink-0 چون DialogContent یک flex ستونی با max-h است؛ بدون آن،
            این باکسِ بدون محتوای in-flow توسط flex-shrink له می‌شد و نوار باریک می‌شد */}
        <div className="mt-4 shrink-0 overflow-hidden rounded-2xl border border-line bg-black shadow-lg">
          {autoVid ? (
            <>
              <TrailerFacade vid={autoVid} />
              {trailer && "external" in trailer && (
                <a
                  href={trailer.external}
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="ltr"
                  className="block bg-card px-4 py-2.5 text-center text-[12px] font-bold text-accent"
                >
                  تماشا با لینک ثبت‌شدهٔ من ↗
                </a>
              )}
            </>
          ) : rtLoading ? (
            <div className="flex flex-col items-center justify-center gap-2.5 bg-card px-4 py-7 text-center">
              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
              <p className="text-[12.5px] text-mute">در حال پیدا کردن تریلر از یوتیوب…</p>
            </div>
          ) : (
            /* v6.16.4 — وقتی هیچ ویدیویی پیدا نشد، جعبهٔ خالی نمی‌ماند؛ فاساد جست‌وجوی تریلر */
            <a
              href={trailerSearchUrl(item.t, item.year)}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative flex aspect-video max-h-[280px] w-full flex-col items-center justify-center gap-2.5 bg-gradient-to-bl from-accent/20 via-card to-warn/10 text-center"
            >
              <span className="grid size-14 place-items-center rounded-full bg-accent text-accent-ink shadow-xl transition group-hover:scale-110">
                <Play size={26} weight="fill" aria-hidden className="ph" />
              </span>
              <p className="text-[12.5px] text-mute">تریلر این عنوان این‌جا نیست — در یوتیوب ببین</p>
              <span className="text-[11.5px] font-bold text-accent">«{item.t} trailer» ↗</span>
            </a>
          )}
        </div>

        {/* فرم تغییر/افزودن لینک تریلر — فقط صاحب لیست؛ وقتی تریلر خودکار هست جمع است */}
        {isOwner && (!trailer || trailerForm) ? (
          <div className="mt-2.5 rounded-xl border border-line bg-card px-3.5 py-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-bold text-faint">
                <LinkSimple size={14} aria-hidden className="ph" /> {trailer ? "تغییر تریلر" : "افزودن لینک تریلر"}
                {trailer?.auto && <span className="ms-1 font-normal">(فعلاً تریلر خودکار کاتالوگ نشان داده می‌شود)</span>}
              </span>
              {trailer && (
                <button onClick={() => setTrailerForm(false)} className="cursor-pointer text-[11px] text-faint hover:text-mute">
                  بستن
                </button>
              )}
            </div>
            <div className="flex flex-col gap-1.5 min-[560px]:flex-row">
              <div className="relative min-w-0 flex-1">
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-faint" aria-hidden>
                  <LinkSimple size={14} aria-hidden className="ph" />
                </span>
                <input
                  dir="ltr"
                  value={trailerDraft}
                  onChange={(e) => {
                    setTrailerDraft(e.target.value);
                    setTrailerMsg("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveTrailer();
                  }}
                  placeholder="https://youtu.be/…"
                  className="w-full rounded-xl border border-line bg-panel py-2.5 pe-3 ps-9 text-[12.5px] text-ink outline-none placeholder:text-faint focus:border-accent"
                />
              </div>
              <button
                onClick={saveTrailer}
                disabled={!trailerDraft.trim()}
                className="shrink-0 rounded-xl bg-accent px-4 py-2.5 text-[12.5px] font-bold text-accent-ink transition hover:brightness-110 disabled:opacity-50"
              >
                ذخیره
              </button>
            </div>
            {trailerMsg && <p className="mt-1.5 text-[11.5px] text-success">{trailerMsg}</p>}
            <p className="mt-1.5 text-[11px] leading-5 text-faint">
              لینک یوتیوب را بچسبان و ذخیره کن — این لینک از تریلر خودکار کاتالوگ اولویت دارد.
            </p>
          </div>
        ) : isOwner ? (
          <div className="mt-1.5 text-center">
            <button onClick={() => setTrailerForm(true)} className="cursor-pointer text-[11.5px] text-faint transition hover:text-accent">
              <PencilSimple size={12} aria-hidden className="ph" /> تغییر تریلر با لینک خودم
            </button>
          </div>
        ) : null}

        {/* دو کارت زیر هم — هر کارت یک بانِ افقی تمام‌عرض (v6.16.3):
            اطلاعات فیلم با پوستر و شناسه‌ها در یک ردیف، خلاصه زیرش؛ نظر من هم تمام‌عرض */}
        <div className="mt-4 flex flex-col gap-3">
          {/* کارت اطلاعات فیلم */}
          <section className="rounded-2xl border border-line bg-card p-3.5">
            <h3 className="mb-2.5 flex items-center gap-1.5 border-b border-line pb-2 text-[12.5px] font-extrabold text-ink">
              <Info size={15} aria-hidden className="ph text-accent" /> اطلاعات فیلم
            </h3>
            <div className="flex gap-3">
              <div className="w-24 shrink-0 min-[480px]:w-28">
                <Poster src={item.poster} title={item.t} origin={item.origin} />
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                  <span
                    className="rounded-full border px-2.5 py-0.5 font-medium"
                    style={{ borderColor: oc + "66", background: oc + "26", color: oc } as CSSProperties}
                  >
                    {originFa(item.origin, customOrigins)}
                  </span>
                  <span className="rounded-full px-2.5 py-0.5 font-medium" style={{ background: typeColor(item.type) + "1f", color: typeColor(item.type) } as CSSProperties}>
                    {typeFa(item.type, customTypes)}
                  </span>
                  <span className="rounded-full bg-panel px-2.5 py-0.5 text-mute">
                    {item.year ? faNum(item.year) : "سال نامشخص"}
                  </span>
                  {item.genre && (
                    <span
                      className="rounded-full px-2.5 py-0.5 font-medium"
                      style={{ background: genreColor(item.genre, customGenres) + "1f", color: genreColor(item.genre, customGenres) } as CSSProperties}
                    >
                      {genreFa(item.genre, customGenres)}
                    </span>
                  )}
                </div>
                {item.imdb != null && (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-extrabold"
                    style={{ background: "#facc151f", color: "#facc15" } as CSSProperties}
                    title={item.imdbVotes ? `تعداد رأی ثبت‌شده در IMDb: ${faBig(item.imdbVotes)}` : "امتیاز کاربران IMDb"}
                  >
                    <Star size={14} weight="fill" aria-hidden className="ph" />
                    {faRate(item.imdb)}
                    <span className="text-[11px] font-bold opacity-90">IMDb</span>
                    {item.imdbVotes != null && (
                      <span className="text-[10.5px] font-bold opacity-75">({faBig(item.imdbVotes)} رأی)</span>
                    )}
                  </span>
                )}
              </div>
            </div>

            {/* خلاصهٔ رسمی داستان — بخشی از اطلاعات فیلم، نه نظر شخصی */}
            <div className="mt-3">
              {item.summary ? (
                <div>
                  <div className="mb-1 text-[11px] font-bold text-faint"><BookOpen size={14} aria-hidden className="ph" /> خلاصهٔ داستان <span className="font-normal">(ثبت‌شده)</span></div>
                  <p className="whitespace-pre-wrap text-[12.5px] leading-6 text-ink/90" dir="auto">
                    {item.summary}
                  </p>
                </div>
              ) : wiki === undefined ? (
                <p className="flex items-center gap-2 text-[11.5px] text-faint">
                  <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
                  در حال گرفتن خلاصه از ویکی‌پدیا…
                </p>
              ) : wiki ? (
                <div>
                  <div className="mb-1 text-[11px] font-bold text-faint">
                    <BookOpen size={14} aria-hidden className="ph" /> خلاصهٔ داستان <span className="font-normal">{wiki.fa ? "(ویکی‌پدیا — فارسی)" : "(ویکی‌پدیا — انگلیسی)"}</span>
                  </div>
                  <p className="whitespace-pre-wrap text-[12.5px] leading-6 text-ink/90" dir="auto">
                    {wiki.text}
                  </p>
                </div>
              ) : (
                !readOnly && (
                  <p className="text-[11.5px] text-faint">
                    خلاصه‌ای پیدا نشد — با «ویرایش» می‌توانی دو سه جملهٔ داستان را ثبت کنی.
                  </p>
                )
              )}
            </div>
          </section>

          {/* کارت نظر شخصی — رنگ و جای جدا؛ این دیگر با اطلاعات فیلم قاطی نمی‌شود */}
          <section
            className="rounded-2xl border p-3.5"
            style={{ borderColor: "#a855f740", background: "#a855f70d" } as CSSProperties}
          >
            <h3
              className="mb-2.5 flex items-center gap-1.5 border-b pb-2 text-[12.5px] font-extrabold"
              style={{ borderColor: "#a855f730", color: "#d8b4fe" } as CSSProperties}
            >
              <ChatCircleText size={15} aria-hidden className="ph" /> {readOnly ? "نظر صاحب لیست" : "نظر من"}
            </h3>

            {/* وضعیت + امتیاز من + تاریخ تماشا — همه در همین کارت */}
            <div className="flex flex-wrap items-center gap-2">
              {item.state && sc && (
                <div
                  className="inline-block rounded-full px-3 py-1 text-[12.5px] font-medium"
                  style={{ background: sc + "1c", color: sc, border: `1px solid ${sc}55` } as CSSProperties}
                >
                  {stateFa(item.state, customStates)}
                </div>
              )}
              {item.myRating != null && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-extrabold"
                  style={{ background: "#a855f71f", color: "#d8b4fe" } as CSSProperties}
                  title="امتیاز شخصی من برای این عنوان"
                >
                  <Star size={14} weight="fill" aria-hidden className="ph" />
                  {faRate(item.myRating)}
                  <span className="text-[11px] font-bold opacity-90">امتیاز من</span>
                </span>
              )}
              {item.watchedDate && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-panel px-3 py-1 text-[12px] font-medium text-mute">
                  <CalendarBlank size={14} aria-hidden className="ph" />
                  تماشا: {new Date(item.watchedDate).toLocaleDateString("fa-IR")}
                </span>
              )}
              {!item.state && item.myRating == null && !item.watchedDate && (
                <span className="text-[12px] text-faint">هنوز وضعیت یا امتیازی ثبت نشده.</span>
              )}
            </div>

            {/* متن نظر */}
            {item.note ? (
              <p className="mt-2.5 whitespace-pre-wrap text-[13px] leading-7 text-ink/90" dir="auto">
                {item.note}
              </p>
            ) : (
              <p className="mt-2.5 text-[12.5px] text-faint">
                {readOnly ? "صاحب لیست هنوز متن نظری ننوشته." : "هنوز متن نظری ننوشتی — با «ویرایش» اضافه کن."}
              </p>
            )}

            {item.voice && <div className="mt-2.5"><VoicePlayer src={item.voice} voiceText={item.voiceText} /></div>}
            {!item.note && !item.voice && !item.state && item.myRating == null && (
              <div className="mt-2 flex items-center gap-1.5 text-[11.5px] text-faint">
                <Microphone size={13} aria-hidden className="ph" /> نظر متنی یا صوتی ثبت نشده است
              </div>
            )}
          </section>
        </div>

        {/* بازخورد بینندگان — بخش مستقل */}
        {stats && (
          <div className="mt-4 rounded-2xl border border-line bg-card p-3.5">
            <h3 className="mb-2.5 flex items-center gap-1.5 border-b border-line pb-2 text-[12.5px] font-extrabold text-ink">
              <FilmSlate size={15} aria-hidden className="ph text-accent" /> بازخورد بینندگان
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onFeedback?.(item)}
                className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-[12.5px] transition ${
                  stats.my === 1
                    ? "border-success bg-success/12 font-bold text-success"
                    : "border-line text-mute hover:border-success"
                }`}
              >
                <ThumbsUp size={15} aria-hidden className="ph" /> {faNum(stats.likes)}
              </button>
              <button
                type="button"
                onClick={() => onFeedback?.(item)}
                className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-[12.5px] transition ${
                  stats.my === -1
                    ? "border-danger bg-danger/12 font-bold text-danger-soft"
                    : "border-line text-mute hover:border-danger"
                }`}
              >
                <ThumbsDown size={15} aria-hidden className="ph" /> {faNum(stats.dislikes)}
              </button>
              <button onClick={() => onFeedback?.(item)} className="cursor-pointer text-[11.5px] font-bold text-accent transition hover:brightness-110">
                رأی و پرسش‌وپاسخ تو
              </button>
            </div>
            {comments.length > 0 && (
              <div className="mt-3 flex max-h-[30dvh] flex-col gap-2 overflow-y-auto thin-scroll pe-1">
                {comments.slice(-8).map((c) => (
                  <div key={`${c.voter}-${c.ts}`} className="flex items-start gap-2.5 rounded-xl border border-line bg-panel px-3 py-2.5">
                    <Avatar uid={c.voter} name={c.voterName} size={26} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11.5px]">
                        <b className="truncate text-ink" dir="auto">{c.voterName}</b>
                        <span>{c.vote === 1 ? <ThumbsUp size={13} aria-hidden className="ph" /> : c.vote === -1 ? <ThumbsDown size={13} aria-hidden className="ph" /> : ""}</span>
                        <span className="text-faint">
                          {new Date(c.ts).toLocaleDateString("fa-IR", { day: "numeric", month: "short" })}
                        </span>
                        {!c.approved && (
                          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10.5px] font-bold text-accent">
                            در انتظار تأیید
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 whitespace-pre-wrap text-[12.5px] leading-6 text-mute" dir="auto">
                        {renderWithMentions(c.comment ?? "", loadUsers().map((u) => u.name))}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {!readOnly && (
          <div className="mt-5 grid grid-cols-2 gap-2.5 min-[480px]:flex min-[480px]:justify-end">
            <Button variant="outlineDanger" onClick={() => onDelete(item)}>
              <Trash size={15} aria-hidden className="ph" /> حذف
            </Button>
            <Button onClick={() => onEdit(item)}><PencilSimple size={15} aria-hidden className="ph" /> ویرایش</Button>
          </div>
        )}
        {canVote && (
          <div className="mt-5 text-center">
            <Button onClick={() => onFeedback?.(item)}><ChatCircleText size={15} aria-hidden className="ph" /> ثبت رأی و پرسش‌وپاسخ</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
