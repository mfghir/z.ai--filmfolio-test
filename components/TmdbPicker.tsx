"use client";

/* ============================================================================
   v6.20 — انتخابگر متادیتای TMDB (بخش «جست‌وجوی دقیق»)
   جریان: جست‌وجو با دیبانس → لیست نتایج با پوستر/عنوان اصلی/سال/زبان/خلاصهٔ کوتاه
   → انتخاب صریحِ ادمین → واکشی «همهٔ» جزئیات با شناسهٔ یکتای TMDB → پیش‌نمایش
   فیلدهایی که وارد فرم می‌شوند (فیلدهای پرشده با نشان «جایگزین می‌شود») → تأیید.
   هیچ تطبیق ضعیفی خودکار وارد نمی‌شود؛ بدون انتخابِ کاربر هیچ چیزی import نمی‌شود.
   ============================================================================ */

import { FilmSlate, FilmStrip, MagnifyingGlass, Star, X } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";

import { Dialog, DialogCloseX, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { DEFAULT_GENRES } from "@/lib/constants";
import { normText, posterUrl } from "@/lib/utils"; // پروکسی تصویر برای شبکه‌های ایران
import {
  fetchTmdbDetails,
  normalizeQuery,
  searchTmdb,
  titleSim,
  tmdbConfigured,
  tmdbErrorText,
  tmdbPosterUrl,
  type TmdbDetails,
  type TmdbHit,
  type TmdbVideoOption,
} from "@/lib/tmdb";

export type TmdbImport = {
  poster: string | null; // URL نهایی پوستر (همان فیلمِ انتخابی)
  summary: string;
  isFaOverview: boolean;
  trailer: string; // لینک یوتیوب رسمی یا "" وقتی پیدا نشد
  trailerFound: boolean;
  year: number | null;
  rating: string | null; // امتیاز ۰..۱۰ به رشتهٔ فرم
  genre: string | null; // نام ژانر فارسی مطابق لیست اپ، اگر خوانده شد
  origin: string | null; // ko | hw | cn | jp | null
  kindLabel: "Cinema" | "Series" | null;
  label: string; // عنوان انتخابی برای پیام تأیید
  replaced: string[]; // فیلدهایی که مقدار قبلیِ فرم را جایگزین می‌کنند
  /* v6.21 — شناسهٔ منبع: با رکورد ذخیره می‌شود تا واکشی‌های بعدی (خلاصه/تریلر)
     همیشه با همین ID از endpointهای خود فیلم انجام شود، نه با جست‌وجوی دوبارهٔ عنوان */
  tmdbId: number;
  tmdbKind: "movie" | "tv";
  /* v6.23 — عنوان اصلی/بومی و زبان اصلی TMDB — فقط برای پرس‌وجوی دقیق‌تر پوستر استفاده می‌شود */
  originalTitle: string;
  lang: string;
};

const LANG_FA: Record<string, string> = {
  ko: "کره‌ای", en: "انگلیسی", ja: "ژاپنی", zh: "چینی", fa: "فارسی", fr: "فرانسوی",
  es: "اسپانیایی", de: "آلمانی", it: "ایتالیایی", tr: "ترکیه‌ای", hi: "هندی", ar: "عربی",
};

/* نگاشت زبان اصلی TMDB → دستهٔ اپ؛ ناشناخته → null (دستهٔ فعلی دست‌نخورده می‌ماند) */
const ORIGIN_OF_LANG: Record<string, string> = { ko: "ko", en: "hw", zh: "cn", ja: "jp" };

/* ژانر فارسی TMDB → کلید ژانر اپ (g-action و…)؛ ناشناخته → null تا ژانر اشتباه وارد نشود */
const genreKeyOf = (tmdbFa: string): string | null =>
  DEFAULT_GENRES.find((g) => normText(g.fa) === normText(tmdbFa) || titleSim(g.fa, tmdbFa) >= 0.8)?.key ?? null;

/* v6.24 — نوع فرم → فیلتر نوع TMDB: فیلم و سریال از یکدیگر تفکیک می‌شوند
   (نوعِ مطابق فرم در رتبه جلوتر است؛ نتایج نوع دیگر هم دیده می‌شوند — فقط پیشنهاد) */
const KIND_WANT: Record<string, "movie" | "tv" | undefined> = {
  Cinema: "movie",
  Series: "tv",
  "Mini series": "tv",
  Anime: "tv",
  Teenage: "tv",
};
/* v6.24 — دستهٔ کشور → زبان اصلی محتمل: امتیاز تطبیق سال/زبان دقیق‌تر می‌شود */
const ORIGIN_LANG: Record<string, string | undefined> = { ko: "ko", hw: "en", cn: "zh", tw: "zh", jp: "ja", fa: "fa" };

const ytUrl = (key: string) => `https://www.youtube.com/watch?v=${key}`;

export default function TmdbPicker({
  current,
  onClose,
  onPick,
}: {
  current: { t: string; year: string; origin: string; genre: string; summary: string; poster: string | null; trailer: string; rating: string; type: string };
  onClose: () => void;
  onPick: (imp: TmdbImport) => void;
}) {
  const [q, setQ] = useState(current.t);
  const [hits, setHits] = useState<TmdbHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [msg, setMsg] = useState("");
  const [detail, setDetail] = useState<TmdbDetails | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  /* v6.21 — پوسترِ انتخابی ادمین از میان گزینه‌های «همان رکورد»؛ null = پیش‌فرضِ خودکار */
  const [posterPick, setPosterPick] = useState<string | null>(null);
  /* v6.24 — تریلر انتخابی ادمین از میان Trailer/Teaserهای «همان رکورد»؛ null = بهترین (اولِ لیست) */
  const [trailerPick, setTrailerPick] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0); // پاسخ‌های کهنهٔ دیبانس را دور می‌ریزد

  const runSearch = async (text: string) => {
    const seq = ++seqRef.current;
    const nq = normalizeQuery(text);
    if (nq.length < 2 || !tmdbConfigured()) {
      setHits([]);
      setMsg(nq.length < 2 ? "" : "");
      return;
    }
    setSearching(true);
    setMsg("");
    try {
      const year = /^\d{4}$/.test(current.year.trim()) ? Number(current.year.trim()) : null;
      /* v6.24 — سال/زبان/نوع فرم در رتبه‌بندی تأثیر دارند؛ هیچ نتیجه‌ای خودکار وارد نمی‌شود */
      const r = await searchTmdb(nq, {
        year,
        lang: ORIGIN_LANG[current.origin],
        want: KIND_WANT[current.type],
      });
      if (seq !== seqRef.current) return; // جواب نوبتِ قدیمی — دور بریز
      setHits(r);
      setMsg(r.length ? "" : "نتیجه‌ای پیدا نشد — عنوان را با املای دیگر بنویس یا سال را بردار.");
    } catch (e) {
      if (seq !== seqRef.current) return;
      setHits([]);
      setMsg(tmdbErrorText(e));
    } finally {
      if (seq === seqRef.current) setSearching(false);
    }
  };

  /* دیبانس ۴۵۰ms + پاک‌سازی تایمر هنگام بستن */
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void runSearch(q), 450);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const openDetails = async (h: TmdbHit) => {
    setLoadingDetail(true);
    setMsg("");
    setPosterPick(null); // انتخاب پوستر پیش‌فرض هر رکورد تازه
    setTrailerPick(null); // انتخاب تریلر پیش‌فرض هر رکورد تازه
    try {
      const d = await fetchTmdbDetails(h.kind, h.id);
      setDetail(d);
    } catch (e) {
      setMsg(tmdbErrorText(e));
    } finally {
      setLoadingDetail(false);
    }
  };

  /* فیلدهایی که در فرم فعلی پرند و با import جایگزین می‌شوند — پیش از تأیید نشان داده می‌شوند */
  const replacedFields = (d: TmdbDetails): string[] => {
    const r: string[] = [];
    if (d.posterPath && current.poster) r.push("پوستر");
    if (d.overview && current.summary.trim()) r.push("خلاصه");
    if (d.trailerUrl && current.trailer.trim()) r.push("تریلر");
    if (d.year && current.year.trim() && String(d.year) !== current.year.trim()) r.push("سال");
    if (d.rating != null && current.rating.trim()) r.push("امتیاز");
    if (current.genre.trim() && d.genresFa.length) r.push("ژانر");
    if (ORIGIN_OF_LANG[d.lang] && ORIGIN_OF_LANG[d.lang] !== current.origin) r.push("دسته");
    return r;
  };

  const confirm = (d: TmdbDetails) => {
    const chosen = posterPick ?? d.posterPath;
    /* v6.24 — تریلر = انتخاب ادمین از گزینه‌های همان رکورد؛ پیش‌فرض بهترین (Trailer رسمی).
       اگر TMDB هیچ Trailer/Teaser نداشت → "" (فیلد خالی — هیچ جست‌وجوی عمومی اجرا نمی‌شود) */
    const vid: TmdbVideoOption | undefined = d.trailerOptions[trailerPick ?? 0];
    const imp: TmdbImport = {
      poster: tmdbPosterUrl(chosen),
      summary: d.overview,
      isFaOverview: d.isFa,
      trailer: vid ? ytUrl(vid.key) : "",
      trailerFound: !!vid,
      year: d.year,
      rating: d.rating != null ? String(d.rating) : null,
      genre: d.genresFa.map(genreKeyOf).find(Boolean) ?? null,
      origin: ORIGIN_OF_LANG[d.lang] ?? null,
      kindLabel: d.kind === "movie" ? "Cinema" : "Series",
      label: `${d.title}${d.year ? ` (${d.year})` : ""}`,
      replaced: replacedFields(d),
      tmdbId: d.id,
      tmdbKind: d.kind,
      originalTitle: d.originalTitle,
      lang: d.lang,
    };
    onPick(imp);
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="w-[min(96vw,640px)]">
        <div className="flex items-center justify-between gap-3">
          <DialogTitle>
            <FilmStrip size={15} aria-hidden className="ph" /> جست‌وجوی دقیق TMDB — انتخاب فیلم درست
          </DialogTitle>
          <DialogCloseX onClose={onClose} />
        </div>
        <p className="mt-1 text-[11.5px] leading-6 text-faint">
          عنوان را بنویس (فارسی، انگلیسی یا زبان اصلی)؛ از لیست، فیلمِ درست را خودت انتخاب کن — پوستر، خلاصه، ژانر، امتیاز و تریلر همه از همان فیلم با شناسهٔ یکتای TMDB وارد می‌شوند.
        </p>

        <div className="relative mt-3">
          <MagnifyingGlass size={15} aria-hidden className="ph pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-faint" />
          <Input
            dir="auto"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="مثلاً Oppenheimer یا داستان اسباب‌بازی یا 선재 업고 튀어"
            aria-label="جست‌وجوی عنوان در TMDB"
            className="ps-9"
            autoFocus
          />
        </div>

        {!tmdbConfigured() && (
          <p className="mt-3 rounded-xl border border-warn/25 bg-warn/5 px-3.5 py-2.5 text-[12px] leading-6 text-warn">
            کلید TMDB تنظیم نشده — در <b dir="ltr">.env</b> مقدار <b dir="ltr">NEXT_PUBLIC_TMDB_ACCESS_TOKEN</b> را بگذار و اپ را دوباره بساز.
          </p>
        )}
        {msg && <p className="mt-2.5 text-[12px] leading-6 text-mute">{msg}</p>}
        {searching && <p className="mt-2.5 text-[12px] text-faint">در حال جست‌وجو…</p>}

        {/* لیست نتایج — هیچ انتخاب خودکاری انجام نمی‌شود */}
        {hits.length > 0 && !detail && (
          <div className="thin-scroll mt-3 flex max-h-[44vh] flex-col gap-2 overflow-y-auto pe-1">
            {hits.map((h) => (
              <button
                key={`${h.kind}-${h.id}`}
                onClick={() => void openDetails(h)}
                className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-card p-2.5 text-start transition hover:border-accent/60"
              >
                {h.posterPath ? (
                  <img src={posterUrl(tmdbPosterUrl(h.posterPath) ?? "")} alt="" className="h-[72px] w-[48px] shrink-0 rounded-lg border border-line object-cover" referrerPolicy="no-referrer" loading="lazy" />
                ) : (
                  <span className="grid h-[72px] w-[48px] shrink-0 place-items-center rounded-lg border border-line bg-panel"><FilmSlate size={15} aria-hidden className="ph" /></span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <b className="text-[13px]" dir="auto">{h.title}</b>
                    {h.exact ? (
                      <span className="rounded-full bg-success/12 px-2 py-0.5 text-[10px] font-bold text-success">تطبیق قطعی</span>
                    ) : (
                      <span className="rounded-full bg-card px-2 py-0.5 text-[10px] font-bold text-faint">نیازمند تأیید</span>
                    )}
                    <span className="rounded-full bg-card px-2 py-0.5 text-[10px] font-bold text-faint">{h.kind === "movie" ? "فیلم" : "سریال"}</span>
                  </span>
                  <span className="mt-0.5 block text-[11px] text-faint" dir="auto">
                    {h.originalTitle !== h.title ? `${h.originalTitle} · ` : ""}
                    {h.year ?? "—"} · {LANG_FA[h.lang] ?? h.lang}
                  </span>
                  {h.overview && <span className="mt-1 line-clamp-2 block text-[11.5px] leading-6 text-mute">{h.overview}</span>}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* پیش‌نمایش جزئیات فیلمِ انتخاب‌شده — همه از یک شناسهٔ TMDB */}
        {detail && (
          <div className="mt-3 rounded-2xl border border-line bg-panel p-3.5">
            <div className="flex items-start gap-3">
              {detail.posterPath ? (
                <img src={posterUrl(tmdbPosterUrl(posterPick ?? detail.posterPath) ?? "")} alt={detail.title} className="h-[110px] w-[74px] shrink-0 rounded-xl border border-line object-cover" referrerPolicy="no-referrer" />
              ) : (
                <span className="grid h-[110px] w-[74px] shrink-0 place-items-center rounded-xl border border-line bg-card text-faint"><FilmSlate size={17} aria-hidden className="ph" /></span>
              )}
              <div className="min-w-0 flex-1">
                <b className="block text-[14px] leading-7" dir="auto">{detail.title}</b>
                <span className="block text-[11.5px] text-faint" dir="auto">
                  {detail.originalTitle} · {detail.year ?? "—"} · {LANG_FA[detail.lang] ?? detail.lang} · {detail.kind === "movie" ? "فیلم" : "سریال"}
                </span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {detail.rating != null && (
                    <span className="rounded-full bg-card px-2 py-0.5 text-[10.5px] font-bold text-ink"><Star size={10} aria-hidden className="ph" /> {detail.rating}</span>
                  )}
                  {detail.genresFa.slice(0, 3).map((g) => (
                    <span key={g} className="rounded-full bg-card px-2 py-0.5 text-[10.5px] font-bold text-mute">{g}</span>
                  ))}
                  {detail.trailerUrl ? (
                    <span className="rounded-full bg-success/12 px-2 py-0.5 text-[10.5px] font-bold text-success">تریلر رسمی پیدا شد</span>
                  ) : (
                    <span className="rounded-full bg-card px-2 py-0.5 text-[10.5px] font-bold text-faint">تریلر در TMDB ثبت نشده</span>
                  )}
                </div>
              </div>
            </div>

            <p className="mt-2.5 rounded-xl bg-card px-3 py-2 text-[11.5px] leading-6 text-mute">
              <b className="text-ink">خلاصه: </b>
              {detail.overview || "در TMDB خلاصه‌ای ثبت نشده — دستی بنویس."}
              {detail.overview && <span className="ms-1 text-faint">({detail.isFa ? "ترجمهٔ فارسی TMDB" : "زبان اصلی — ترجمهٔ فارسی در TMDB نبود"})</span>}
            </p>

            {/* v6.21 — گزینه‌های پوستر «همان رکورد»: همه از تصاویر خود همین movie/tv id؛
                هیچ تصویر دیگری (سرچ عمومی/بازیگر) این‌جا راه ندارد */}
            {detail.posterOptions.length > 1 && (
              <div className="mt-2.5">
                <div className="mb-1 text-[11px] font-bold text-faint">
                  پوسترهای همین {detail.kind === "movie" ? "فیلم" : "سریال"} در TMDB — یکی را انتخاب کن:
                </div>
                <div className="thin-scroll flex gap-2 overflow-x-auto pb-1">
                  {detail.posterOptions.map((p) => (
                    <button
                      key={p.path}
                      type="button"
                      onClick={() => setPosterPick(p.path)}
                      aria-label="انتخاب این پوستر"
                      title={p.lang ? `زبان/متن پوستر: ${p.lang}` : "بدون متن"}
                      className={`h-[72px] w-[48px] shrink-0 overflow-hidden rounded-lg border-2 transition ${
                        (posterPick ?? detail.posterPath) === p.path ? "border-accent" : "border-line hover:border-accent/60"
                      }`}
                    >
                      <img src={posterUrl(tmdbPosterUrl(p.path) ?? "")} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* v6.24 — گزینه‌های تریلر «همان رکورد»: فقط Trailer/Teaser یوتیوب خودِ همین شناسه؛
                ادمین می‌بیند و انتخاب می‌کند — Clip/Interview/BTS/Review از اساس این‌جا نیستند */}
            {detail.trailerOptions.length > 0 && (
              <div className="mt-2.5">
                <div className="mb-1 text-[11px] font-bold text-faint">
                  تریلرهای همین {detail.kind === "movie" ? "فیلم" : "سریال"} در TMDB — یکی را انتخاب کن:
                </div>
                <div className="thin-scroll flex max-h-[120px] flex-col gap-1.5 overflow-y-auto pe-1">
                  {detail.trailerOptions.map((v, i) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => setTrailerPick(i)}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-1.5 text-start text-[11.5px] transition ${
                        (trailerPick ?? 0) === i ? "border-accent bg-accent/8" : "border-line bg-card hover:border-accent/60"
                      }`}
                    >
                      <span className={`size-2 shrink-0 rounded-full ${(trailerPick ?? 0) === i ? "bg-accent" : "bg-line"}`} aria-hidden />
                      <b className="shrink-0 text-faint" dir="ltr">{v.type === "Trailer" ? "Trailer" : "Teaser"}</b>
                      {v.official && <span className="shrink-0 rounded-full bg-success/12 px-1.5 py-0.5 text-[9.5px] font-bold text-success">رسمی</span>}
                      {v.lang && <span className="shrink-0 rounded-full bg-card px-1.5 py-0.5 text-[9.5px] font-bold text-faint" dir="ltr">{v.lang}</span>}
                      <span className="min-w-0 truncate text-mute" dir="auto" title={v.name}>{v.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {detail.trailerOptions.length === 0 && (
              <p className="mt-2 text-[11px] leading-6 text-faint">
                در TMDB همین رکورد هیچ Trailer/Teaser یوتیوبی ثبت نشده — تریلر خالی می‌ماند
                (جست‌وجوی عمومی اجرا نمی‌شود)؛ می‌توانی لینک را دستی بگذاری.
              </p>
            )}

            {replacedFields(detail).length > 0 && (
              <p className="mt-2 text-[11px] leading-6 text-warn">
                با تأیید، این فیلدهای پرشدهٔ فرم جایگزین می‌شوند: {replacedFields(detail).join("، ")} — اگر نمی‌خواهی، بعد از import همان فیلد را دستی برگردان.
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => confirm(detail)} disabled={loadingDetail}>واردکردن به فرم</Button>
              <Button variant="secondary" onClick={() => setDetail(null)}>بازگشت به نتایج</Button>
              <Button variant="outline" onClick={onClose}><X size={14} aria-hidden className="ph" /> بستن</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
