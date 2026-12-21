"use client";

import { BookOpen, CalendarBlank, ChatCircleText, LinkSimple, Microphone, PencilSimple, PlayCircle, ThumbsDown, ThumbsUp, Trash } from "@phosphor-icons/react"; // v6.14 — فسفر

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
import { trailerSearchUrl, youtubeEmbed } from "@/lib/utils"; // v6.15 — تریلر

/* مودال جزئیات عنوان بر پایهٔ Dialog شادcn — مثل صفحهٔ جزئیات سایت‌های دانلود.
   v6.16 — بازطراحی: مودال بزرگ‌تر (۸۴۰px)، تریلرِ پخش‌شده مستقیم بالای مودال،
   افزودن/به‌روزرسانی لینک تریلر از خود مودال برای صاحب لیست، و چیدمان تمیزتر:
   هدر عنوان ← پخش‌کننده ← پوستر و شناسه‌ها ← خلاصه ← نظر من ← ویس ← رأی و کامنت‌ها
   - لیست خودم: نمایش + ویرایش/حذف (بدون لایک/دیس‌لایک — رأی مال ویژگی بیننده‌هاست)
   - لیست دیگران: همان جزئیات + رأی بیننده با شمارنده + کامنت‌های ثبت‌شده
   - خلاصهٔ داستان: اول خلاصهٔ دستی کاربر؛ نبود → خودکار از ویکی‌پدیا (فارسی اگر مقاله داشت، وگرنه انگلیسی) */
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
  /* v6.16 — ورود لینک تریلر از داخل مودال (فقط صاحب لیست) */
  const [trailerDraft, setTrailerDraft] = useState("");
  const [trailerMsg, setTrailerMsg] = useState("");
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
  }, [itemId, item?.trailer]);

  if (!item) return null;

  const oc = ORIGIN_COLORS[item.origin] ?? "#8f8bc0";
  const tc = typeColor(item.type);
  const sc = item.state ? stateColor(item.state, customStates) : null;
  const canVote = readOnly && !!viewer && !!ownerUid && ownerUid !== viewer.id;
  const stats = canVote ? movieVotes(ownerUid!, item.id, viewer!.id) : null;
  /* کامنت‌های منتشرشده (تأییدشدهٔ صاحب لیست) + کامنتِ خودِ بیننده حتی اگر منتظر تأیید باشد.
     برای صاحب لیست هم نشان داده می‌شود تا نتیجهٔ تأییدش را زیر فیلم خودش ببیند (فیکس v4.7.1) */
  const comments = ownerUid ? movieComments(ownerUid, item.id, viewer?.id ?? null) : [];
  /* v6.15/6.16 — تریلر: لینک یوتیوب ذخیره‌شده → پخش مستقیم داخل مودال؛ نبود → افزودن لینک یا جست‌وجو */
  const embedUrl = item.trailer ? youtubeEmbed(item.trailer) : null;

  const saveTrailer = () => {
    const url = trailerDraft.trim();
    if (!url) return;
    if (!/^(https?:\/\/|www\.)/i.test(url)) {
      setTrailerMsg("لینک را کامل بچسبان — مثلاً https://youtu.be/…");
      return;
    }
    onPatch?.(item, { trailer: url });
    setTrailerMsg(youtubeEmbed(url) ? "ذخیره شد ✔ پخش‌کننده همین‌جا باز شد." : "ذخیره شد ✔ (این لینک embed نمی‌شود؛ فقط دکمهٔ تماشا می‌ماند)");
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[min(96vw,840px)] min-[480px]:p-6">
        {/* هدر چسبان: عنوان + ضربدر */}
        <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
          <DialogTitle className="min-w-0 text-[clamp(1.1rem,3.6vw,1.5rem)] leading-relaxed" dir="auto">
            {item.t}
          </DialogTitle>
          <DialogCloseX onClose={onClose} />
        </div>

        {/* تریلر — پخش مستقیم داخل مودال (v6.16): وقتی لینک یوتیوب ذخیره شده، پخش‌کننده بالای مودال می‌آید */}
        {embedUrl ? (
          <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-black shadow-lg">
            <iframe
              src={embedUrl}
              title={`تریلر ${item.t}`}
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
              className="aspect-video w-full"
            />
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-line bg-card px-3.5 py-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="text-[11.5px] font-bold text-faint">
                <PlayCircle size={15} aria-hidden className="ph" /> تریلر
              </div>
              <a
                href={item.trailer || trailerSearchUrl(item.t, item.year)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-bold text-accent transition hover:brightness-110"
                dir="ltr"
              >
                یافتن تریلر در یوتیوب ↗
              </a>
            </div>
            {!readOnly && onPatch ? (
              /* صاحب لیست — لینک را همین‌جا بچسبان تا از دفعهٔ بعد داخل مودال پخش شود */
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
                  ذخیرهٔ تریلر
                </button>
              </div>
            ) : (
              <a
                href={item.trailer || trailerSearchUrl(item.t, item.year)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl border border-line bg-panel px-4 py-2.5 text-[13px] font-bold text-accent transition hover:border-accent"
              >
                <PlayCircle size={16} aria-hidden className="ph" />
                {item.trailer ? "تماشای تریلر" : "یافتن تریلر در یوتیوب"}
              </a>
            )}
            {trailerMsg && <p className="mt-1.5 text-[11.5px] text-success">{trailerMsg}</p>}
            {!readOnly && !trailerMsg && (
              <p className="mt-1.5 text-[11px] leading-5 text-faint">
                لینک یوتیوب را بچسبان و ذخیره کن — از دفعهٔ بعد تریلر مستقیم همین‌جا داخل مودال پخش می‌شود.
              </p>
            )}
          </div>
        )}

        {/* پوستر + شناسه‌ها */}
        <div className="mt-4 flex flex-col gap-4 min-[430px]:flex-row">
          <div className="w-28 shrink-0 self-center min-[430px]:self-start min-[480px]:w-32">
            <Poster src={item.poster} title={item.t} origin={item.origin} />
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
              <span
                className="chip-tint rounded-full border px-2.5 py-0.5 font-medium"
                style={{ "--c": oc, borderColor: oc + "66", background: oc + "26" } as CSSProperties}
              >
                {originFa(item.origin, customOrigins)}
              </span>
              <span className="chip-tint rounded-full px-2.5 py-0.5 font-medium" style={{ "--c": tc, background: tc + "1f" } as CSSProperties}>
                {typeFa(item.type, customTypes)}
              </span>
              <span className="rounded-full bg-card px-2.5 py-0.5 text-mute">
                {item.year ? faNum(item.year) : "سال نامشخص"}
              </span>
              {item.genre && (
                <span
                  className="chip-tint rounded-full px-2.5 py-0.5 font-medium"
                  style={{ "--c": genreColor(item.genre, customGenres), background: genreColor(item.genre, customGenres) + "1f" } as CSSProperties}
                >
                  {genreFa(item.genre, customGenres)}
                </span>
              )}
              {item.voice && (
                <span className="rounded-full border border-accent/60 px-2.5 py-0.5 text-accent"><Microphone size={15} aria-hidden className="ph" /> نظر صوتی</span>
              )}
            </div>

            {/* نوار اطلاعات فیلم — شبیه صفحهٔ جزئیات سایت‌های دانلود (v5.0) */}
            {(item.imdb != null || item.imdbVotes != null || item.state || item.myRating != null || item.watchedDate) && (
              <div className="flex flex-wrap items-center gap-2">
                {item.imdb != null && (
                  <span
                    className="chip-tint inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-extrabold"
                    style={{ "--c": "#facc15", background: "#facc151f" } as CSSProperties}
                    title={item.imdbVotes ? `تعداد رأی ثبت‌شده در IMDb: ${faBig(item.imdbVotes)}` : "امتیاز کاربران IMDb"}
                  >
                    <span aria-hidden className="text-[14px]">★</span>
                    {faRate(item.imdb)}
                    <span className="text-[11px] font-bold opacity-90">IMDb</span>
                    {item.imdbVotes != null && (
                      <span className="text-[10.5px] font-bold opacity-75">({faBig(item.imdbVotes)} رأی)</span>
                    )}
                  </span>
                )}
                {item.state && sc && (
                  <div
                    className="chip-tint inline-block rounded-full px-3 py-1 text-[13px] font-medium"
                    style={{ "--c": sc, background: sc + "1c", border: `1px solid ${sc}55` } as CSSProperties}
                  >
                    {stateFa(item.state, customStates)}
                  </div>
                )}
                {/* امتیاز شخصی من — بنفش امضای v6، متمایز از زرد IMDb (v6.0) */}
                {item.myRating != null && (
                  <span
                    className="chip-tint inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-extrabold"
                    style={{ "--c": "#c34dff", background: "#c34dff1f" } as CSSProperties}
                    title="امتیاز شخصی من برای این عنوان"
                  >
                    <span aria-hidden className="text-[14px]">★</span>
                    {faRate(item.myRating)}
                    <span className="text-[11px] font-bold opacity-90">امتیاز من</span>
                  </span>
                )}
                {item.watchedDate && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 text-[12.5px] font-medium text-mute">
                    <span aria-hidden><CalendarBlank size={17} aria-hidden className="ph" /></span>
                    تماشا: {new Date(item.watchedDate).toLocaleDateString("fa-IR")}
                  </span>
                )}
              </div>
            )}

            {/* رأی بیننده — فقط در لیست دیگران */}
            {stats && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onFeedback?.(item)}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-[12.5px] transition ${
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
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-[12.5px] transition ${
                    stats.my === -1
                      ? "border-danger bg-danger/12 font-bold text-danger-soft"
                      : "border-line text-mute hover:border-danger"
                  }`}
                >
                  <ThumbsDown size={15} aria-hidden className="ph" /> {faNum(stats.dislikes)}
                </button>
                <span className="text-[11.5px] text-faint">رأی و نظرت را با هم ثبت کن</span>
              </div>
            )}
          </div>
        </div>

        {/* خلاصهٔ داستان — اول خلاصهٔ دستی، وگرنه خودکار از ویکی‌پدیا (v5.1) */}
        <div className="mt-4">
          {item.summary ? (
            <div className="rounded-xl border border-line bg-card px-3.5 py-3">
              <div className="mb-1 text-[11.5px] font-bold text-faint"><BookOpen size={15} aria-hidden className="ph" /> خلاصهٔ داستان</div>
              <p className="whitespace-pre-wrap text-[13px] leading-7 text-ink/90" dir="auto">
                {item.summary}
              </p>
            </div>
          ) : wiki === undefined ? (
            <p className="flex items-center gap-2 text-[12px] text-faint">
              <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
              در حال گرفتن خلاصه از ویکی‌پدیا…
            </p>
          ) : wiki ? (
            <div className="rounded-xl border border-line bg-card px-3.5 py-3">
              <div className="mb-1 text-[11.5px] font-bold text-faint">
                <BookOpen size={15} aria-hidden className="ph" /> خلاصهٔ داستان <span className="font-normal">{wiki.fa ? "(ویکی‌پدیا — فارسی)" : "(ویکی‌پدیا — انگلیسی)"}</span>
              </div>
              <p className="whitespace-pre-wrap text-[13px] leading-7 text-ink/90" dir="auto">
                {wiki.text}
              </p>
            </div>
          ) : (
            !readOnly && (
              <p className="text-[12px] text-faint">
                خلاصه‌ای پیدا نشد — با دکمهٔ «ویرایش» می‌توانی دو سه جملهٔ داستان را خودت بنویسی تا این‌جا نشان داده شود.
              </p>
            )
          )}
        </div>

        {/* نظر صاحب لیست — برجسته‌تر از قبل (v6.16) */}
        {item.note && (
          <div className="mt-3 rounded-xl border border-accent/25 bg-accent/5 px-3.5 py-3">
            <div className="mb-1 text-[11.5px] font-bold text-accent">
              <ChatCircleText size={15} aria-hidden className="ph" /> نظر {readOnly ? "صاحب لیست" : "من"}
            </div>
            <p className="whitespace-pre-wrap text-[13.5px] leading-7 text-ink/90" dir="auto">
              {item.note}
            </p>
          </div>
        )}
        {!item.note && !item.voice && !item.state && (
          <p className="mt-3 text-[13px] text-faint">
            {readOnly ? "صاحب لیست هنوز نظری برایش ننوشته." : "هنوز نظری برایش ننوشتی — با «ویرایش» اضافه کن."}
          </p>
        )}

        {item.voice && <div className="mt-3"><VoicePlayer src={item.voice} voiceText={item.voiceText} /></div>}

        {/* کامنت‌های بینندگان */}
        {comments.length > 0 && (
          <div className="mt-4 border-t border-line pt-3">
            <div className="mb-2 text-[12px] font-bold text-mute">بازخورد بینندگان ({faNum(comments.length)})</div>
            <div className="flex max-h-[34dvh] flex-col gap-2 overflow-y-auto thin-scroll pe-1">
              {comments.slice(-8).map((c) => (
                <div key={`${c.voter}-${c.ts}`} className="flex items-start gap-2.5 rounded-xl border border-line bg-card px-3 py-2.5">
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
