"use client";

import { BookOpen, CalendarBlank, ChatCircleText, FilmSlate, LinkSimple, Microphone, PencilSimple, PlayCircle, Play, Star, ThumbsDown, ThumbsUp, Trash } from "@phosphor-icons/react"; // v6.14 — فسفر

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
import { cn, trailerSearchUrl } from "@/lib/utils";
import {
  fetchTmdbDetails,
  tmdbConfigured,
  tmdbErrorText,
} from "@/lib/tmdb"; // v6.24 — خلاصه/تریلر فقط با شناسهٔ رکورد TMDB؛ بدون فال‌بک عنوانی
import {
  manualTrailer,
  staticTrailer,
  ytThumb,
  ytThumbProxy,
  ytEmbedUrl,
} from "@/lib/trailers"; // v6.21 — زنجیرهٔ تریلر: دستی > TMDB-by-ID > نقشهٔ ثابت کاتالوگ

/* مودال جزئیات عنوان — v6.26 (بازطراحی ساختاری):
   · ساختار سه‌لایه: هدرِ قهرمانِ ثابت (بدون اسکرول) + بدنهٔ مستقلِ اسکرول‌شونده +
     نوار عملیاتِ همیشه در دسترس در پایین. دیگر کل مودال یک اسکرول بلند نیست.
   · هدرِ قهرمان: پوستر با نسبت ۲:۳ در عرض مهارشده (تسلط بر مودال ندارد)،
     عنوان، عنوان بومی TMDB (فقط وقتی از «همان رکورد ذخیره‌شده» بیاید و با عنوان فرق کند —
     از واکشیِ موجود خلاصه/تریلر می‌آید؛ هیچ درخواست تازه‌ای اضافه نمی‌شود)،
     نشان‌های کشور/نوع/سال/ژانر و امتیاز IMDb — با گرادیانِ ملایمِ رنگِ کشور.
   · بدنه: در دسکتاپ دو ستونِ متعادل (خلاصهٔ داستان + تریلر کناری)؛ موبایل/تبلت تک‌ستونه.
     خلاصهٔ بلند با دکمهٔ «نمایش کل» باز می‌شود تا کل مودال را نبلعد.
   · «نظر من» کارت مستقل با هویت بنفش (وضعیت + امتیاز من + تاریخ تماشا + متن + ویس)؛
     بازخورد بینندگان (رأی + کامنت‌ها) بخش مستقل خودش است — هر دو دست‌نخورده.
   · v6.24 — منطق خلاصه/تریلر دست‌نخورده: خلاصه فقط از رکورد TMDB ذخیره‌شده
     (فارسی > انگلیسی > خالی)؛ زنجیرهٔ تریلر: لینک دستی صاحب لیست > endpoint videos رکورد TMDB
     (با شناسهٔ ذخیره‌شده) > نقشهٔ ثابت کاتالوگ > حالت ناموجود با لینک جست‌وجوی دستی.
     هیچ سرچ متنی یوتیوب به‌عنوان جایگزین خودکار اجرا نمی‌شود.
     فال‌بک ویکی‌پدیا/جست‌وجوی عنوانی کامل حذف شد: «تطبیق قطعی» از راه عنوان قابل اثبات نیست؛
     نتیجهٔ خالی بهتر از خلاصهٔ فیلمِ دیگر است. برای رکوردهای قدیمیِ بدون شناسه، راه درست
     انتخاب صریح رکورد TMDB در فرم ویرایش است.
   · v6.16.4 — بندانگشتی از پروکسی تصویر wsrv.nl هم می‌آید (شبکه‌های بدون دسترسی به ytimg)،
     فال‌بک‌ها گرادیانی و خوش‌ظاهرند و ارتفاع باکس با max-h مهار می‌شود. */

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
  /* خلاصهٔ خودکار — فقط از رکورد TMDB ذخیره‌شده
     v6.24 — undefined = در حال دریافت، null = پیدا نشد/شناسه‌ای ذخیره نشده.
     بدون شناسه هیچ واکشی عنوانی انجام نمی‌شود (ویکی‌پدیا حذف شد) — فیلد خالی می‌ماند. */
  const [tmdbSummary, setTmdbSummary] = useState<{ text: string; fa: boolean } | null | undefined>(undefined);
  /* v6.21 — تریلر TMDB با شناسهٔ رکورد: undefined = در حال واکشی، null = نداشت */
  const [tmdbVid, setTmdbVid] = useState<string | null | undefined>(undefined);
  /* v6.26 — عنوان بومی TMDB (از همان واکشیِ موجود؛ بدون درخواست تازه) — برای هدرِ قهرمان */
  const [tmdbOrig, setTmdbOrig] = useState<string | null>(null);
  /* v6.26 — خلاصهٔ بلند باز باشد؟ (با تغییر رکورد جمع می‌شود) */
  const [summaryOpen, setSummaryOpen] = useState(false);
  /* v6.16 — ورود لینک تریلر از داخل مودال (فقط صاحب لیست) */
  const [trailerDraft, setTrailerDraft] = useState("");
  const [trailerMsg, setTrailerMsg] = useState("");
  const [trailerForm, setTrailerForm] = useState(false); // فرم تغییر لینک باز باشد؟
  const itemId = item?.id ?? null;
  const hasManualSummary = !!item?.summary;
  const tmdbRef = item?.tmdbId != null && (item?.tmdbKind === "movie" || item?.tmdbKind === "tv")
    ? { id: item.tmdbId, kind: item.tmdbKind }
    : null;
  /* v6.26 — با تغییر رکورد: خلاصهٔ باز جمع شود و عنوان بومیِ رکورد قبلی دور ریخته شود */
  useEffect(() => {
    setSummaryOpen(false);
    setTmdbOrig(null);
  }, [itemId]);
  useEffect(() => {
    if (!itemId || hasManualSummary) return;
    /* v6.24 — فقط مسیر TMDB با شناسهٔ رکورد (دقیق)؛ اگر شناسه نباشد هیچ واکشی عنوانی نیست */
    if (!tmdbRef) {
      setTmdbSummary(null);
      return;
    }
    setTmdbSummary(undefined);
    let dead = false;
    fetchTmdbDetails(tmdbRef.kind, tmdbRef.id)
      .then((d) => {
        if (!dead) {
          setTmdbSummary(d.overview ? { text: d.overview, fa: d.isFa } : null);
          setTmdbOrig(d.originalTitle || null);
        }
      })
      .catch(() => {
        if (!dead) setTmdbSummary(null); // خطا/شناسهٔ نامعتبر → خالی — جایگزینِ فیلمِ دیگر وارد نمی‌شود
      });
    return () => {
      dead = true;
    };
    // شناسهٔ رکورد و عنوان در طول عمر یک مودال ثابت‌اند
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId, hasManualSummary, tmdbRef?.id]);
  useEffect(() => {
    setTrailerDraft(item?.trailer ?? "");
    setTrailerMsg("");
    setTrailerForm(false);
  }, [itemId, item?.trailer]);
  /* v6.21 — تریلر TMDB فقط وقتی نه لینک دستی است و نه نقشهٔ ثابت کاتالوگ دارد —
     همیشه با endpoint videos خودِ رکورد؛ هیچ سرچ متنی یوتیوب دیگری اجرا نمی‌شود */
  useEffect(() => {
    const it = item;
    setTmdbVid(undefined);
    if (!it || manualTrailer(it)) return; // لینک دستی صاحب لیست بالاترین اولویت دارد
    const ref = it.tmdbId != null && (it.tmdbKind === "movie" || it.tmdbKind === "tv")
      ? { id: it.tmdbId, kind: it.tmdbKind }
      : null;
    if (!ref || !tmdbConfigured()) {
      setTmdbVid(null);
      return;
    }
    let dead = false;
    fetchTmdbDetails(ref.kind, ref.id)
      .then((d) => {
        if (dead) return;
        setTmdbOrig(d.originalTitle || null);
        const m = d.trailerUrl?.match(/(?:v=|youtu\.be\/)([\w-]{11})/);
        setTmdbVid(m ? m[1] : null);
      })
      .catch((e) => {
        if (!dead) {
          console.warn("tmdb-trailer:", tmdbErrorText(e));
          setTmdbVid(null);
        }
      });
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId, item?.trailer, item?.tmdbId]);

  if (!item) return null;

  const oc = ORIGIN_COLORS[item.origin] ?? "#8f8bc0";
  const sc = item.state ? stateColor(item.state, customStates) : null;
  const canVote = readOnly && !!viewer && !!ownerUid && ownerUid !== viewer.id;
  const stats = canVote ? movieVotes(ownerUid!, item.id, viewer!.id) : null;
  /* کامنت‌های منتشرشده (تأییدشدهٔ صاحب لیست) + کامنتِ خودِ بیننده حتی اگر منتظر تأیید باشد */
  const comments = ownerUid ? movieComments(ownerUid, item.id, viewer?.id ?? null) : [];
  /* v6.21 — زنجیرهٔ تریلر: لینک دستی صاحب لیست > endpoint videos رکورد TMDB (با tmdbId)
     > نقشهٔ ثابت کاتالوگ > حالت ناموجود. هیچ جست‌وجوی متنی یوتیوب اجرا نمی‌شود. */
  const manual = manualTrailer(item);
  const manualVid = manual && "vid" in manual ? manual.vid : null;
  const staticVid = staticTrailer(item);
  const trailer = manual; // برای لینک external زیر فاساد — فقط لینک دستی
  const tmdbLoading = !manual && tmdbVid === undefined;
  const autoVid = manualVid ?? tmdbVid ?? staticVid ?? null;
  /* v6.24 — خلاصهٔ خودکار فقط از رکورد TMDB ذخیره‌شده؛ منبع همیشه دیده می‌شود */
  const autoSummary = tmdbRef ? tmdbSummary : null;
  const summaryLoadingText = "در حال گرفتن خلاصه از TMDB (همان رکورد ذخیره‌شده)…";
  const summaryLabel = tmdbSummary?.fa
    ? `(TMDB رکورد #${tmdbRef?.id} — فارسی)`
    : `(TMDB رکورد #${tmdbRef?.id} — زبان اصلی)`;
  const isOwner = !readOnly && !!onPatch;

  /* v6.26 — هدرِ قهرمان: عنوان بومی فقط وقتی با عنوان اصلی فرق دارد نمایش داده می‌شود */
  const origTitle =
    tmdbOrig && tmdbOrig.trim().toLocaleLowerCase() !== item.t.trim().toLocaleLowerCase()
      ? tmdbOrig
      : null;
  /* v6.26 — متن خلاصهٔ فعال (دستی مقدم است) + مهارِ متن بلند */
  const summaryText = item.summary ?? (autoSummary ? autoSummary.text : "");
  const summaryLong = summaryText.length > 560;
  const summaryClamped = summaryLong && !summaryOpen;
  /* بخش خلاصه چه وقت نشان داده می‌شود؟ (مثل قبل: بینندهٔ رکوردِ بی‌خلاصه و بی‌شناسه، بخش را نمی‌بیند) */
  const synopsisVisible = !!item.summary || !!tmdbRef || !readOnly;
  /* برچسب منبع خلاصه — دستی یا رکورد TMDB */
  const summarySourceLabel = item.summary
    ? "(ثبت‌شده)"
    : autoSummary
      ? summaryLabel
      : "";

  const saveTrailer = () => {
    const url = trailerDraft.trim();
    if (!url) return;
    if (!/^(https?:\/\/|www\.)/i.test(url)) {
      setTrailerMsg("لینک را کامل بچسبان — مثلاً https://youtu.be/…");
      return;
    }
    onPatch?.(item, { trailer: url });
    setTrailerMsg("ذخیره شد ✔ — لینک دستی تو از هر منبع خودکارساز بالاتر است.");
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[min(96vw,960px)] max-h-[92dvh] overflow-hidden p-0 min-[480px]:p-0">
        {/* ─── هدرِ قهرمان — ثابت، بدون اسکرول: پوستر + شناسه‌ها + IMDb ───
            گرادیانِ رنگِ کشور از سمت پوستر؛ پوستر ۲:۳ و عرض مهارشده تا بر مودال تسلط نکند */}
        <div
          className="relative shrink-0 border-b border-line px-4 pb-4 pt-4 min-[640px]:px-6 min-[640px]:pb-5 min-[640px]:pt-5"
          style={{ background: `linear-gradient(to left, ${oc}2e, transparent 62%)` } as CSSProperties}
        >
          <div className="flex items-center gap-3.5 min-[480px]:gap-4 min-[640px]:gap-5">
            <div className="w-20 shrink-0 min-[480px]:w-24 min-[760px]:w-28">
              <Poster src={item.poster} title={item.t} origin={item.origin} />
            </div>
            <div className="min-w-0 flex-1 pe-9 min-[640px]:pe-14">
              <DialogTitle
                className="text-right text-[clamp(1.15rem,3.2vw,1.6rem)] font-extrabold leading-snug"
                dir="auto"
              >
                {item.t}
              </DialogTitle>
              {origTitle && (
                <p className="mt-1 truncate text-right text-[12px] text-faint" dir="ltr" title={origTitle}>
                  {origTitle}
                </p>
              )}

              {/* نشان‌ها: کشور + نوع + سال + ژانر */}
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px]">
                <span
                  className="rounded-full border px-2.5 py-0.5 font-medium"
                  style={{ borderColor: oc + "66", background: oc + "26", color: oc } as CSSProperties}
                >
                  {originFa(item.origin, customOrigins)}
                </span>
                <span
                  className="rounded-full px-2.5 py-0.5 font-medium"
                  style={{ background: typeColor(item.type) + "1f", color: typeColor(item.type) } as CSSProperties}
                >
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

              {/* امتیاز IMDb — اگر موجود باشد */}
              {item.imdb != null && (
                <div className="mt-2.5 flex flex-wrap items-center">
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
                </div>
              )}
            </div>
          </div>

          {/* ضربدر بستن — گوشهٔ پایانی هدر */}
          <div className="absolute end-4 top-4 min-[640px]:end-6 min-[640px]:top-5">
            <DialogCloseX onClose={onClose} />
          </div>
        </div>

        {/* ─── بدنهٔ اسکرول‌شونده ─── */}
        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 min-[640px]:px-6 min-[640px]:py-5">
          <div className="flex flex-col gap-3 min-[760px]:gap-4">

            {/* ردیف اصلی: خلاصهٔ داستان + تریلر — دسکتاپ دو ستونِ متعادل، موبایل تک‌ستونه */}
            <div className="grid grid-cols-1 gap-3 min-[760px]:grid-cols-2 min-[760px]:gap-4">

              {/* خلاصهٔ داستان — متن با ارتفاع مهارشده؛ بلندها با دکمه باز می‌شوند
                  v6.21 — رکورد دارای tmdbId: خلاصه از endpoint خود همان رکورد؛ قدیمی‌ها: دستی */}
              {synopsisVisible && (
                <section className="min-w-0 rounded-2xl border border-line bg-card p-4">
                  <h3 className="mb-2.5 flex flex-wrap items-center gap-1.5 border-b border-line pb-2 text-[12.5px] font-extrabold text-ink">
                    <BookOpen size={15} aria-hidden className="ph text-accent" />
                    خلاصهٔ داستان
                    {summarySourceLabel && (
                      <span className="ms-auto text-[10.5px] font-normal text-faint">{summarySourceLabel}</span>
                    )}
                  </h3>

                  {item.summary ? (
                    <div>
                      <p
                        dir="auto"
                        className={`whitespace-pre-wrap text-[13px] leading-7 text-ink/90 ${summaryClamped ? "line-clamp-6" : ""}`}
                      >
                        {item.summary}
                      </p>
                      {summaryLong && (
                        <button
                          type="button"
                          onClick={() => setSummaryOpen((v) => !v)}
                          className="mt-1.5 cursor-pointer text-[11.5px] font-bold text-accent transition hover:brightness-110"
                        >
                          {summaryOpen ? "نمایش کمتر" : "نمایش کل خلاصه…"}
                        </button>
                      )}
                    </div>
                  ) : autoSummary === undefined ? (
                    <p className="flex items-center gap-2 text-[11.5px] text-faint">
                      <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
                      {summaryLoadingText}
                    </p>
                  ) : autoSummary ? (
                    <div>
                      <p
                        dir="auto"
                        className={`whitespace-pre-wrap text-[13px] leading-7 text-ink/90 ${summaryClamped ? "line-clamp-6" : ""}`}
                      >
                        {autoSummary.text}
                      </p>
                      {summaryLong && (
                        <button
                          type="button"
                          onClick={() => setSummaryOpen((v) => !v)}
                          className="mt-1.5 cursor-pointer text-[11.5px] font-bold text-accent transition hover:brightness-110"
                        >
                          {summaryOpen ? "نمایش کمتر" : "نمایش کل خلاصه…"}
                        </button>
                      )}
                    </div>
                  ) : tmdbRef ? (
                    <p className="text-[11.5px] leading-6 text-faint">
                      در TMDB همین رکورد خلاصه‌ای ثبت نشده — فیلد خالی ماند (بهتر از خلاصهٔ فیلمِ دیگر). {isOwner ? "با «ویرایش» دستی بنویس یا رکورد TMDB را اصلاح کن." : ""}
                    </p>
                  ) : (
                    !readOnly && (
                      <p className="text-[11.5px] leading-6 text-faint">
                        این رکورد شناسهٔ TMDB ندارد و خلاصهٔ خودکار از منبع نامطمئن (جست‌وجوی عنوانی) حذف شده —
                        با «ویرایش» و دکمهٔ TMDB رکورد درست را انتخاب کن تا خلاصهٔ دقیق وارد شود.
                      </p>
                    )
                  )}
                </section>
              )}

              {/* تریلر — فاساد بندانگشتی (زنجیرهٔ دستی > TMDB-by-ID > نقشهٔ ثابت — v6.21)
                  وقتی بخش خلاصه نمایش داده نمی‌شود، تریلر کل عرض را می‌گیرد */}
              <section className={cn("min-w-0", !synopsisVisible && "min-[760px]:col-span-2")}>
                <div className="overflow-hidden rounded-2xl border border-line bg-black shadow-lg">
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
                  ) : tmdbLoading ? (
                    <div className="flex flex-col items-center justify-center gap-2.5 bg-card px-4 py-7 text-center">
                      <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
                      <p className="text-[12.5px] text-mute">در حال گرفتن تریلر رسمی از TMDB…</p>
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
                        <LinkSimple size={14} aria-hidden className="ph" /> {trailer || staticVid || autoVid ? "تغییر تریلر" : "افزودن لینک تریلر"}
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
                      لینک یوتیوب را بچسبان و ذخیره کن — لینک دستی تو همیشه بالاترین اولویت را دارد.
                    </p>
                  </div>
                ) : isOwner ? (
                  <div className="mt-2 text-center">
                    <button onClick={() => setTrailerForm(true)} className="cursor-pointer text-[11.5px] text-faint transition hover:text-accent">
                      <PencilSimple size={12} aria-hidden className="ph" /> تغییر تریلر با لینک خودم
                    </button>
                  </div>
                ) : null}
              </section>
            </div>

            {/* ─── نظر شخصی — کارت مستقل با هویت بنفش؛ این دیگر با اطلاعات فیلم قاطی نمی‌شود ─── */}
            <section
              className="rounded-2xl border p-4"
              style={{ borderColor: "#a855f740", background: "#a855f70d" } as CSSProperties}
            >
              <h3
                className="mb-2.5 flex items-center gap-1.5 border-b pb-2 text-[12.5px] font-extrabold"
                style={{ borderColor: "#a855f730", color: "#d8b4fe" } as CSSProperties}
              >
                <ChatCircleText size={15} aria-hidden className="ph" /> {readOnly ? "نظر صاحب لیست" : "نظر من"}
              </h3>

              {/* وضعیت + امتیاز من + تاریخ تماشا — یک‌جای قابل‌یافتن، بالای متن نظر */}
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

              {item.voice && (
                <div className="mt-2.5">
                  <VoicePlayer
                    src={item.voice}
                    voiceText={item.voiceText}
                    /* v6.21 — ترنسکریپتِ سروری صاحب لیست در رکورد ذخیره می‌شود (بدون بازنویسی ویس) */
                    onSaveText={isOwner ? (t) => onPatch?.(item, { voiceText: t }) : undefined}
                  />
                </div>
              )}
              {!item.note && !item.voice && !item.state && item.myRating == null && (
                <div className="mt-2 flex items-center gap-1.5 text-[11.5px] text-faint">
                  <Microphone size={13} aria-hidden className="ph" /> نظر متنی یا صوتی ثبت نشده است
                </div>
              )}
            </section>

            {/* ─── بازخورد بینندگان — بخش مستقل (فقط بینندهٔ دیگران) ─── */}
            {stats && (
              <section className="rounded-2xl border border-line bg-card p-4">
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
              </section>
            )}
          </div>
        </div>

        {/* ─── نوار عملیات — ثابت و همیشه در دسترس (بدون اسکرول) ─── */}
        {(!readOnly || canVote) && (
          <div className="shrink-0 border-t border-line bg-panel px-4 py-3 min-[640px]:px-6">
            {!readOnly ? (
              <div className="grid grid-cols-2 gap-2.5 min-[480px]:flex min-[480px]:justify-end">
                <Button variant="outlineDanger" onClick={() => onDelete(item)}>
                  <Trash size={15} aria-hidden className="ph" /> حذف
                </Button>
                <Button onClick={() => onEdit(item)}><PencilSimple size={15} aria-hidden className="ph" /> ویرایش</Button>
              </div>
            ) : (
              <div className="text-center">
                <Button onClick={() => onFeedback?.(item)}><ChatCircleText size={15} aria-hidden className="ph" /> ثبت رأی و پرسش‌وپاسخ</Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
