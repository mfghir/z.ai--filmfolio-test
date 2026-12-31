"use client";

/* ============================================================================
   v6.27 — بازطراحی ساختاری مودال افزودن/ویرایش: از «فرم بلند» به «فضای کاری»:
   · کرومِ مودال سه‌لایه شد: هدرِ ثابت (عنوان + نشانِ رکورد TMDB + بستن) +
     بدنهٔ مستقلِ اسکرول‌شونده + فوترِ ثابت (خطا + انصراف + ذخیره) — دیگر کل مودال
     یک اسکرول نیست و دکمهٔ ذخیره همیشه در دسترس است.
   · شش بخشِ مستقل با عنوان و نقشِ روشن:
       ۱) هویت اثر — عنوان + انتخاب TMDB + کشور/نوع/سال/ژانر؛
       ۲) اطلاعات تماشا — نظر، تاریخ تماشا، امتیاز من، IMDb در شبکهٔ ۲×۲ قابل رَد شدن؛
       ۳) داستان — نوار منبع/دریافت مجدد TMDB + خلاصهٔ بزرگ‌تر (۵ سطر)؛
       ۴) تریلر — پنل مستقلِ لینک + پاک‌کردن + یادآوریِ زنجیرهٔ نمایش؛
       ۵) نظر من — کارت بنفشِ مجزا: متن + ویس + تبدیل گفتار (تفکیک واضح از خلاصهٔ رسمی)؛
       ۶) پوستر — پیش‌نمایش + دکمه‌ها/نتایج + لینک مستقیم، با سلسله‌مراتب روشن‌تر.
   · ناوبری بخش‌ها: موبایل چیپ‌های چسبانِ افقی، دسکتاپ ریلِ عمودی با هایلایتِ بخشِ
     فعال (scroll-spy) و پرش با کلیک — همهٔ فیلدها همیشه رندر می‌شوند و هیچ چیزی
     پنهان نمی‌شود؛ ناوبری فقط «پرش» است.
   · عرض دسکتاپ ~۸۸۰px (مثل مودال جزئیات)، موبایل تک‌ستونه؛ بدنه مستقل اسکرول می‌شود.
   · هیچ منطقِ داده‌ای عوض نشده: همهٔ هندلرها، اعتبارسنجی‌ها و ذخیره‌سازی همان نسخهٔ
     قبل است (TMDB/پوستر/خلاصه/تریلر/ویس — فقط چیدمان و ساختار DOM تازه شده).
   ============================================================================ */

/* ============================================================================
   v6.23 — بازگشت جست‌وجوی پوستر داخل همین مودال (تجربهٔ v6.13 با الگوریتم بهتر):
   · پرس‌وجو از همهٔ فیلدهای فرم ساخته می‌شود: عنوان + عنوان بومیِ TMDB + سال + کشور + نوع؛
   · منبع اصلی: ویکی‌پدیا به زبانِ خودِ اثر (ko/ja/zh/fa/en) + پل langlinks — lib/posterSearch.ts؛
   · رتبه‌بندی چندسیگنالی: عکس بازیگر/اسکرین‌شات/لوگو جریمهٔ سنگین می‌خورد؛
   · انتخابِ پوستر فقط با کلیکِ کاربر — هیچ نتیجه‌ای خودکار انتخاب نمی‌شود؛
   · Google Images فقط fallback است (تب جدید) و بعدش لینک مستقیم تصویر همین‌جا
     اعتبارسنجی و ثبت می‌شود؛
   · پوستر رسمی TMDB همچنان در دسترس است (انتخابگر TMDB + گزینه‌های پوستر همان رکورد)؛
   · آپلود/پیست دستی حفظ شده و بر همهٔ نتایج جست‌وجو اولویت دارد.
   ============================================================================ */

import { BookOpen, FilmSlate, ImageSquare, MagnifyingGlass, Microphone, NotePencil, PlayCircle, Plus, Star, Trash, X } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useRef, useState, type ReactNode } from "react";
import VoicePlayer from "./VoicePlayer";
import { Dialog, DialogCloseX, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/form";
import { Select, SelectAdd, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Item, Label, MediaSrc, Store, StateKey } from "@/lib/types";
import { allGenres, allOrigins, allStates, allTypes } from "@/lib/storage";
import { uploadPosterFile } from "@/lib/db";
import { posterUrl } from "@/lib/utils";
import { fetchTmdbDetails, searchTmdb, titleSim, tmdbConfigured, tmdbErrorText } from "@/lib/tmdb"; // v6.24 — عنوان بومی + دریافت مجدد دقیق
import {
  googleImagesQuery,
  hasStrongMatch,
  openGoogleImages,
  searchPosterCandidates,
  type PosterCand,
} from "@/lib/posterSearch"; // v6.23 — جست‌وجوی ویکی‌پدیا داخل مودال
import TmdbPicker, { type TmdbImport } from "./TmdbPicker"; // v6.21 — منبع متادیتای خودکار TMDB

export type FormResult = Omit<Item, "id">;

/* وضعیت پیامِ پایان جست‌وجوی پوستر */
type SearchMsg = "idle" | "notfound" | "error";

/* سال فرم به عدد — ارقام فارسی هم قبول است؛ نامعتبر → null */
const formYear = (year: string): number | null => {
  const d = year.trim().replace(/[۰-۹]/g, (ch) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(ch)));
  return /^\d{4}$/.test(d) ? Number(d) : null;
};

/* ---------- تایپ‌های Web Speech API (تبدیل گفتار به متن) ---------- */
type SpeechRecResult = { isFinal?: boolean; [j: number]: { transcript?: string } | undefined };
type SpeechRecEvent = { resultIndex: number; results: { length: number; [i: number]: SpeechRecResult | undefined } };
type SpeechRec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecEvent) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechRecCtor = new () => SpeechRec;

const MAX_REC_SEC = 180; // سقف ضبط — تا حافظهٔ مرورگر پر نشود

/* ============================================================================
   v6.27 — زیرساخت بخش‌های فرم (ماژول‌اسکوپ؛ بدون state — با هر رندر دوباره ساخته نمی‌شود)
   ============================================================================ */

type SecKey = "a" | "b" | "c" | "d" | "e" | "f";

type SectionIcon = (props: {
  size?: number;
  className?: string;
  "aria-hidden"?: boolean | "true" | undefined;
}) => ReactNode;

/* سرصفحهٔ مشترک هر بخش: آیکن اکانتی + عنوان + توضیح یک‌خطی + (اختیاری) چیپِ منبع */
function SectionHead({
  icon: Icon,
  title,
  hint,
  extra,
}: {
  icon: SectionIcon;
  title: string;
  hint?: string;
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-accent/12 text-accent">
        <Icon size={16} aria-hidden className="ph" />
      </span>
      <div className="min-w-0">
        <h3 className="text-[14px] font-bold leading-6 text-ink">{title}</h3>
        {hint && <p className="text-[11.5px] leading-5 text-faint">{hint}</p>}
      </div>
      {extra && <div className="ms-auto flex flex-wrap items-center gap-1.5">{extra}</div>}
    </div>
  );
}

/* شش بخشِ فرم — برای ناوبری (ریل دسکتاپ/چیپ موبایل) و scroll-spy؛ ترتیب = ترتیب نمایش */
const SECTIONS: { key: SecKey; n: string; title: string; icon: SectionIcon }[] = [
  { key: "a", n: "۱", title: "هویت اثر", icon: FilmSlate },
  { key: "b", n: "۲", title: "اطلاعات تماشا", icon: Star },
  { key: "c", n: "۳", title: "داستان", icon: BookOpen },
  { key: "d", n: "۴", title: "تریلر", icon: PlayCircle },
  { key: "e", n: "۵", title: "نظر من", icon: Microphone },
  { key: "f", n: "۶", title: "پوستر", icon: ImageSquare },
];

/* v6.25 — برچسب فارسیِ منبع ثبتِ یک بخش رسانه‌ای (فقط نمایش؛ بدون منطق تازه):
   undefined/null = رکورد قدیمیِ پیش از این فیلدها → «نیازمند بررسی» */
const srcFa = (src: MediaSrc | null | undefined): string =>
  src === "tmdb"
    ? "از TMDB"
    : src === "manual"
      ? "ورود دستی"
      : src === "wiki"
        ? "ویکی‌پدیا"
        : "نیازمند بررسی";

/* چیپ کوچکِ «منبع ثبت» — سرصفحهٔ بخش‌های داستان/تریلر/پوستر (فقط رکوردِ موجود) */
function SrcChip({ label }: { label: string }) {
  return (
    <span className="rounded-full bg-card px-2.5 py-1 text-[11px] leading-4 text-faint">
      {label}
    </span>
  );
}

export default function AddDialog({
  openItem, // null → افزودن جدید
  store,
  onAddLabel, // افزودن گزینهٔ تازه به یکی از چهار مجموعه — در Watchlist ذخیره می‌شود
  onClose,
  onSubmit,
}: {
  openItem: Item | null;
  store: Store;
  onAddLabel: (
    group: "origins" | "types" | "states" | "genres",
    name: string
  ) => string | null;
  onClose: () => void;
  onSubmit: (data: FormResult, isNew: boolean) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  /* تشخیص گفتار فقط در کروم/ادج هست (Web Speech API) — فایرفاکس پشتیبانی نمی‌کند.
     در فایرفاکس: ضبط کار می‌کند، ولی متن خودکار نداریم و پرسشِ «ویس یا متن» را نشان نمی‌دهیم */
  const srSupported =
    typeof window !== "undefined" &&
    !!(
      (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );
  const [t, setT] = useState("");
  const [origin, setOrigin] = useState("ko");
  const [type, setType] = useState("Series");
  const [year, setYear] = useState("");
  const [state, setState] = useState<StateKey | "">("");
  const [genre, setGenre] = useState("");
  const [imdb, setImdb] = useState(""); // امتیاز IMDb — ورود دستی (کاتالوگ از دیتاست IMDb پر شده)
  const [summary, setSummary] = useState(""); // خلاصهٔ داستان فارسی
  const [myRating, setMyRating] = useState(""); // امتیاز شخصی ۰ تا ۱۰ — جدا از IMDb (v6.0)
  const [watchedDate, setWatchedDate] = useState(""); // تاریخ تماشا — ISO yyyy-mm-dd (v6.0)
  const [trailer, setTrailer] = useState(""); // لینک تریلر — اختیاری (v6.15)
  const [err, setErr] = useState("");

  /* پوستر — v6.23: جست‌وجوی ویکی‌پدیا داخل مودال + TMDB + آپلود/پیست دستی */
  const [poster, setPoster] = useState<string | null>(null);
  const [cands, setCands] = useState<PosterCand[]>([]); // نتایج جست‌وجوی پوستر
  const [deadCands, setDeadCands] = useState<Record<string, true>>({}); // تصاویری که لود نشدند
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState<SearchMsg>("idle");
  const [nativeTitle, setNativeTitle] = useState<string | null>(null); // عنوان بومی از TMDB — برای پرس‌وجو
  const [extraLang, setExtraLang] = useState<string | null>(null); // زبان اصلی TMDB (ko/ja/…) — ویکیِ اضافه
  const [urlDraft, setUrlDraft] = useState(""); // لینک مستقیم تصویر (fallback گوگل)
  const [urlBusy, setUrlBusy] = useState(false);
  const [urlErr, setUrlErr] = useState("");
  const [uploadNote, setUploadNote] = useState("");
  const [tmdbOpen, setTmdbOpen] = useState(false);
  const searchSeqRef = useRef(0); // جوابِ جست‌وجوی کهنه (کاربر متن را عوض کرد) دور ریخته می‌شود
  /* v6.21 — شناسهٔ رکورد TMDB که با این فرم ذخیره می‌شود (تطبیق دائمی پوستر/خلاصه/تریلر) */
  const [tmdbRef, setTmdbRef] = useState<{ id: number; kind: "movie" | "tv" } | null>(null);
  /* v6.24 — وضعیت «دریافت مجدد خلاصه/تریلر از TMDB» داخل فرم:
     فقط با شناسهٔ ذخیره‌شده؛ بازنویسی فیلد پرشده فقط با تأیید صریح ادمین */
  const [refetchBusy, setRefetchBusy] = useState(false);
  const [refetchMsg, setRefetchMsg] = useState<{ text: string; tone: "ok" | "warn" | "err" } | null>(null);
  const [refetchConfirm, setRefetchConfirm] = useState<string>(""); // نام فیلدهایی که جایگزین می‌شوند

  /* v6.27 — ناوبری بخش‌ها: بخشِ فعال با اسکرول همگام می‌شود؛ کلیک روی ریل/چیپ = پرش */
  const [activeSec, setActiveSec] = useState<SecKey>("a");
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const secRefs = useRef<Partial<Record<SecKey, HTMLElement | null>>>({});

  /* کاندیداهایی که تصویرشان واقعاً لود شده — عکس‌های مرده از شبکهٔ نتایج حذف می‌شوند */
  const liveCands = cands.filter((c) => !deadCands[c.url]);

  /* نظر صوتی یا متنی */
  const [note, setNote] = useState("");
  const [voice, setVoice] = useState<string | null>(null);
  const [voiceText, setVoiceText] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [choiceOpen, setChoiceOpen] = useState(false);
  const [pendingVoice, setPendingVoice] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const srRef = useRef<SpeechRec | null>(null);
  const srWantRef = useRef(false); // تا وقتی true است، پایان نشست SR یعنی «از نو شروع کن»
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const finalTextRef = useRef("");



  /* توقف ضبط و آزادسازی میکروفون — در هر شرایطی فراخوانی می‌شود */
  const stopEverything = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    srWantRef.current = false; // دیگر SR از نو شروع نشود
    try {
      srRef.current?.stop();
    } catch {
      /* بدون متن ادامه می‌دهیم */
    }
    srRef.current = null;
    if (recRef.current && recRef.current.state !== "inactive") {
      try {
        recRef.current.onstop = null; // بستن مودال = دور ریختن ضبط نیمه‌کاره
        recRef.current.stop();
      } catch {
        /* بی‌اهمیت */
      }
    }
    recRef.current = null;
  };

  useEffect(() => {
    if (openItem) {
      setT(openItem.t);
      setOrigin(openItem.origin);
      setType(openItem.type);
      setYear(openItem.year ? String(openItem.year) : "");
      setState(openItem.state);
      setGenre(openItem.genre ?? "");
      setImdb(openItem.imdb != null ? String(openItem.imdb) : "");
      setSummary(openItem.summary ?? "");
      setMyRating(openItem.myRating != null ? String(openItem.myRating) : "");
      setWatchedDate(openItem.watchedDate ?? "");
      setTrailer(openItem?.trailer ?? "");
      setNote(openItem.note ?? "");
      setVoice(openItem.voice ?? null);
      setVoiceText(openItem.voiceText ?? null);
    } else {
      setT("");
      setOrigin("ko");
      setType("Series");
      setYear("");
      setState("");
      setGenre("");
      setImdb("");
      setSummary("");
      setMyRating("");
      setWatchedDate("");
      setNote("");
      setVoice(null);
      setVoiceText(null);
    }
    setPoster(openItem?.poster ?? null);
    setCands([]);
    setDeadCands({});
    setSearching(false);
    setSearchMsg("idle");
    setNativeTitle(null);
    setExtraLang(null);
    setUrlDraft("");
    setUrlBusy(false);
    setUrlErr("");
    searchSeqRef.current += 1; // جست‌وجوی در جریانِ قبلی دیگر نتیجه‌اش وارد نمی‌شود
    setUploadNote("");
    setRecording(false);
    setRecSec(0);
    setChoiceOpen(false);
    setPendingVoice(null);
    setTranscript("");
    setTmdbOpen(false);
    setRefetchBusy(false);
    setRefetchMsg(null);
    setRefetchConfirm("");
    /* v6.21 — شناسهٔ TMDB رکورد فعلی حفظ می‌شود تا ویرایش‌های بعدی هم به همان منبع گره بمانند */
    setTmdbRef(
      openItem && openItem.tmdbId != null && (openItem.tmdbKind === "movie" || openItem.tmdbKind === "tv")
        ? { id: openItem.tmdbId, kind: openItem.tmdbKind }
        : null
    );
    setActiveSec("a"); // v6.27 — باز شدن/تعویض رکورد از بخشِ اول
    bodyRef.current?.scrollTo({ top: 0 });
    stopEverything();
    setErr("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openItem]);

  const close = () => {
    stopEverything();
    onClose();
  };

  /* v6.27 — پرش به یک بخش (کلیک روی ریل دسکتاپ/چیپ موبایل) + همگام‌سازی بخشِ فعال با اسکرول */
  const jumpTo = (k: SecKey) => {
    secRefs.current[k]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const onBodyScroll = () => {
    const body = bodyRef.current;
    if (!body) return;
    const line = body.getBoundingClientRect().top + 140; // خطِ دید فعلی + حاشیهٔ چیپ‌های چسبان
    let cur: SecKey = "a";
    for (const s of SECTIONS) {
      const el = secRefs.current[s.key];
      if (el && el.getBoundingClientRect().top <= line) cur = s.key;
    }
    setActiveSec((p) => (p === cur ? p : cur));
  };

  /* ---------- ضبط نظر صوتی ---------- */
  const fmtTime = (s: number) =>
    `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  /* ساخت نمونهٔ تشخیص گفتار — کروم هر نشست را پس از یک مکث می‌بندد؛
     بدون ری‌استارتِ خودکار فقط جملهٔ اول ثبت می‌شد */
  const makeSR = (): SpeechRec | null => {
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return null;
    const sr = new Ctor();
    sr.lang = "fa-IR";
    sr.continuous = true;
    sr.interimResults = true;
    sr.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const txt = r?.[0]?.transcript ?? "";
        if (!txt) continue;
        if (r?.isFinal) finalTextRef.current += txt + " ";
        else interim += txt;
      }
      setTranscript((finalTextRef.current + interim).trim());
    };
    sr.onerror = (ev) => {
      const er = (ev as { error?: string })?.error ?? "";
      // اجازهٔ میکروفون رد شد → دیگر تلاش نکن (ضبط ویس همچنان ادامه دارد)
      if (er === "not-allowed" || er === "service-not-allowed")
        srWantRef.current = false;
    };
    sr.onend = () => {
      if (!srWantRef.current) return;
      // نشست تمام شد (مکث کوتاه یا سقف زمانی کروم) → از نو شروع کن؛
      // جمله‌های قبلی در finalTextRef ماندند و متن پیوسته جمع می‌شود
      setTimeout(() => {
        if (!srWantRef.current) return;
        const s2 = makeSR();
        if (s2) {
          srRef.current = s2;
          try {
            s2.start();
          } catch {
            /* اگر start خطا داد، پایانِ نشست بعدی دوباره تلاش می‌کند */
          }
        }
      }, 350);
    };
    return sr;
  };

  const startRec = async () => {
    setErr("");
    if (
      typeof MediaRecorder === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setErr("این مرورگر ضبط صدا را پشتیبانی نمی‌کند — کروم یا ادج امتحان کن");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "";
      const rec = new MediaRecorder(
        stream,
        mime
          ? { mimeType: mime, audioBitsPerSecond: 24000 }
          : { audioBitsPerSecond: 24000 }
      );
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, {
          type: rec.mimeType || "audio/webm",
        });
        const fr = new FileReader();
        fr.onload = () => {
          if (srSupported) {
            setPendingVoice(String(fr.result));
            setChoiceOpen(true); // ← سوال: ویس ثبت بشه یا متن؟ (فقط وقتی تشخیص گفتار هست)
          } else {
            // فایرفاکس و بقیه: ویس مستقیم ثبت می‌شود — متن خودکار وجود ندارد
            setVoice(String(fr.result));
            setVoiceText(null);
          }
        };
        fr.onerror = () => setErr("ذخیرهٔ فایل صوتی ممکن نشد");
        fr.readAsDataURL(blob);
      };
      recRef.current = rec;
      rec.start();
      setRecording(true);
      setRecSec(0);
      setChoiceOpen(false);
      setPendingVoice(null);
      finalTextRef.current = "";
      setTranscript("");
      // تایمر زمان + توقف خودکار پس از سقف
      const startedAt = Date.now();
      timerRef.current = setInterval(() => {
        const el = Math.floor((Date.now() - startedAt) / 1000);
        setRecSec(el);
        if (el >= MAX_REC_SEC) stopRec();
      }, 1000);
      // تبدیل هم‌زمان گفتار به متن (کروم/ادج با اینترنت) — با ری‌استارت خودکار
      srWantRef.current = true;
      const sr0 = makeSR();
      if (sr0) {
        srRef.current = sr0;
        try {
          sr0.start();
        } catch {
          /* بدون متن ادامه می‌دهیم */
        }
      }
    } catch {
      setErr("دسترسی به میکروفون ممکن نشد — اجازهٔ میکروفون را در مرورگر بده");
    }
  };

  const stopRec = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    srWantRef.current = false;
    try {
      srRef.current?.stop();
    } catch {
      /* بی‌اهمیت */
    }
    try {
      if (recRef.current && recRef.current.state !== "inactive")
        recRef.current.stop();
    } catch {
      /* بی‌اهمیت */
    }
    setRecording(false);
  };

  /* پس از توقف: کاربر انتخاب می‌کند ویس بماند یا متن شود */
  const chooseVoice = () => {
    if (pendingVoice) setVoice(pendingVoice);
    setVoiceText(transcript.trim() || null); // متن تشخیص‌داده‌شده کنار ویس ذخیره می‌شود
    setPendingVoice(null);
    setChoiceOpen(false);
  };

  const chooseText = () => {
    const txt = transcript.trim();
    if (!txt) return;
    setNote((n) => (n.trim() ? `${n.trim()}\n${txt}` : txt));
    setVoice(null);
    setVoiceText(null);
    setPendingVoice(null);
    setChoiceOpen(false);
  };

  const discardRec = () => {
    setPendingVoice(null);
    setChoiceOpen(false);
    setTranscript("");
  };

  /* v6.20 — ورود متادیتای انتخاب‌شدهٔ TMDB به فرم.
     v6.21 — شناسهٔ رکورد انتخابی هم در فرم ذخیره می‌شود (تطبیق دائمی پوستر/خلاصه/تریلر).
     فیلدی که در TMDB نبود دست‌نخورده می‌ماند (پاک نمی‌شود)؛ فیلدهای پرشدهٔ قبلی
     فقط با نمایش هشدار «جایگزین می‌شود» داخل انتخابگر و تأیید صریح کاربر عوض می‌شوند. */
  const applyTmdb = (imp: TmdbImport) => {
    if (!t.trim()) setT(imp.label.replace(/\s\(\d{4}\)$/, "")); // عنوانِ خالی از رکورد انتخابی پر می‌شود
    if (imp.poster) setPoster(imp.poster);
    if (imp.summary) setSummary(imp.summary);
    if (imp.trailer) setTrailer(imp.trailer);
    if (imp.year) setYear(String(imp.year));
    if (imp.rating) setImdb(imp.rating);
    if (imp.genre) setGenre(imp.genre);
    if (imp.origin) setOrigin(imp.origin);
    if (imp.kindLabel) setType(imp.kindLabel);
    setTmdbRef({ id: imp.tmdbId, kind: imp.tmdbKind });
    /* v6.23 — عنوان بومی و زبان اصلی از خود انتخابگر TMDB می‌آیند؛ برای جست‌وجوی بعدی پوستر */
    if (imp.originalTitle) setNativeTitle(imp.originalTitle);
    if (imp.lang) setExtraLang(imp.lang);
    setUploadNote(
      `از TMDB وارد شد: ${imp.label} ✔${imp.replaced.length ? ` (جایگزین شد: ${imp.replaced.join("، ")})` : ""}`
    );
    setRefetchMsg(null); // پیام‌های دریافت قبلی پاک — منبع تازه جایگزین شد
    setErr("");
    setTmdbOpen(false);
  };

  /* ---------- v6.24 — دریافت مجدد خلاصه/تریلر فقط از رکورد TMDB ذخیره‌شده ----------
     · هیچ جست‌وجوی عنوانی این‌جا نیست — فقط endpoint همان شناسه.
     · فیلدهای خالی مستقیم پر می‌شوند؛ فیلد پرشده فقط با تأیید صریح ادمین بازنویسی می‌شود.
     · اگر TMDB نبود → فیلد خالی می‌ماند و پیام روشن می‌دهد (خالی بهتر از اشتباه). */
  const doRefetchFromTmdb = async (overwrite: boolean) => {
    if (!tmdbRef || refetchBusy) return;
    setRefetchBusy(true);
    setRefetchMsg(null);
    setRefetchConfirm("");
    try {
      const d = await fetchTmdbDetails(tmdbRef.kind, tmdbRef.id);
      const willReplace: string[] = [];
      if (d.overview && summary.trim()) willReplace.push("خلاصه");
      if (d.trailerOptions.length && trailer.trim()) willReplace.push("تریلر");
      if (willReplace.length && !overwrite) {
        setRefetchBusy(false);
        setRefetchConfirm(willReplace.join(" و "));
        return; // منتظر تأیید ادمین — هیچ فیلدی هنوز عوض نشده
      }
      const parts: string[] = [];
      if (d.overview) {
        setSummary(d.overview);
        parts.push(d.isFa ? `خلاصهٔ فارسی TMDB (رکورد #${d.id}) وارد شد` : "خلاصهٔ فارسی در TMDB نبود — متن زبان اصلی همان رکورد وارد شد");
      } else {
        setSummary("");
        parts.push("در TMDB همین رکورد خلاصه‌ای ثبت نشده — خلاصه خالی ماند");
      }
      const vid = d.trailerOptions[0]; // بهترین: Trailer رسمی > Teaser (قواعد سخت‌گیرانه)
      if (vid) {
        setTrailer(`https://www.youtube.com/watch?v=${vid.key}`);
        parts.push(`تریلر TMDB وارد شد (${vid.type === "Trailer" ? "Trailer" : "Teaser"}${vid.official ? " رسمی" : ""})`);
      } else {
        setTrailer("");
        parts.push("در TMDB همین رکورد تریلری ثبت نشده — تریلر خالی ماند");
      }
      setRefetchMsg({ text: parts.join(" · "), tone: "ok" });
    } catch (e) {
      setRefetchMsg({ text: tmdbErrorText(e), tone: "err" });
    } finally {
      setRefetchBusy(false);
    }
  };

  /* ---------- v6.23 — جست‌وجوی پوستر داخل مودال (ویکی‌پدیا به زبانِ خودِ اثر) ---------- */

  /* عنوان بومی/اصلی از TMDB — بدون هیچ کلید یا سرویس تازه؛ دو مسیر:
     ۱) اگر رکورد TMDB همین عنوان انتخاب شده، جزئیاتش (کش‌شده) عنوان اصلی را دارد؛
     ۲) وگرنه جست‌وجوی TMDB با عنوان فرم — فقط وقتی شباهت عنوان بالاست قبول می‌شود
        تا «عنوان اصلی فیلمِ دیگری» اشتباهی وارد جست‌وجو نشود. */
  const resolveNativeTitle = async (): Promise<string | null> => {
    const title = t.trim();
    if (!title) return null;
    if (nativeTitle) return nativeTitle;
    try {
      if (tmdbRef) {
        const d = await fetchTmdbDetails(tmdbRef.kind, tmdbRef.id);
        if (d?.originalTitle) {
          setNativeTitle(d.originalTitle);
          if (d.lang) setExtraLang(d.lang);
          return d.originalTitle;
        }
      }
      if (tmdbConfigured()) {
        const want = type === "Cinema" ? "movie" : ["Series", "Mini series", "Anime", "Teenage"].includes(type) ? "tv" : undefined;
        const hits = await searchTmdb(title, { year: formYear(year), want });
        const best = hits[0];
        if (best?.originalTitle) {
          const sim = Math.max(titleSim(best.originalTitle, title), titleSim(best.title, title));
          if (sim >= 0.75) {
            setNativeTitle(best.originalTitle);
            if (best.lang) setExtraLang(best.lang);
            return best.originalTitle;
          }
        }
      }
    } catch {
      /* عنوان بومی دستاورد جانبی است؛ شکستش جست‌وجوی پوستر را نمی‌شکند */
    }
    return null;
  };

  const searchPosters = async () => {
    const title = t.trim();
    if (!title) {
      setErr("برای جستجوی پوستر، اول نام فیلم یا سریال را بنویس");
      return;
    }
    const seq = ++searchSeqRef.current; // جست‌وجوی تازه — جواب‌های نوبت‌های قبلی دور ریخته می‌شود
    setSearching(true);
    setSearchMsg("idle");
    setUploadNote("");
    setErr("");
    const nat = await resolveNativeTitle();
    if (seq !== searchSeqRef.current) return;
    const res = await searchPosterCandidates({
      title,
      nativeTitle: nat,
      year: formYear(year),
      origin,
      type,
      extraLang,
      limit: 12,
    });
    if (seq !== searchSeqRef.current) return;
    setCands(res.candidates);
    setDeadCands({});
    setSearchMsg(res.candidates.length ? "idle" : res.status === "error" ? "error" : "notfound");
    setSearching(false);
  };

  /* ورود نام و برداشتن فوکوس → جست‌وجوی خودکار (فقط عنوانِ تازه و بدون پوستر؛
     ویرایشِ رکوردِ موجود هرگز پوسترِ فعلی‌اش را عوض نمی‌کند) */
  const onTitleBlur = () => {
    const title = t.trim();
    if (!openItem && !poster && !searching && title.length >= 2 && !cands.length) void searchPosters();
  };

  /* ---------- v6.23 — fallback گوگل: پرس‌وجو از فیلدهای فرم + عنوان بومی ---------- */
  const googleQuery = () =>
    googleImagesQuery({ t: t.trim(), year: formYear(year), origin, type }, nativeTitle);

  /* ثبت لینک مستقیم تصویر (بعد از جست‌وجوی گوگل در تب دیگر) — با اعتبارسنجی واقعی:
     لینک باید در <img> باز شود و حداقل اندازه را داشته باشد؛ URL صفحهٔ نتایج گوگل
     پذیرفته نمی‌شود و خطای گویا می‌دهد. */
  const applyPosterUrl = async () => {
    const raw = urlDraft.trim();
    setUrlErr("");
    if (!raw) return;
    let u: URL;
    try {
      u = new URL(raw);
    } catch {
      setUrlErr("لینک معتبر نیست — آدرس کامل تصویر (با https) را بگذار");
      return;
    }
    if (!/^https?:$/.test(u.protocol)) {
      setUrlErr("فقط لینک http/https تصویر قابل استفاده است");
      return;
    }
    /* URL صفحهٔ نتایج گوگل ≠ لینک مستقیم تصویر — همان اشتباه رایج بعد از سرچ گوگل */
    if (/(^|\.)google\./i.test(u.hostname) || /imgres|tbm=isch/i.test(u.search)) {
      setUrlErr("این لینک صفحهٔ نتایج گوگل است، نه لینک مستقیم تصویر — روی تصویر راست‌کلیک کن و «کپی آدرس تصویر» را بزن");
      return;
    }
    setUrlBusy(true);
    const ok = await new Promise<boolean>((resolve) => {
      const img = new Image();
      const timer = setTimeout(() => resolve(false), 12000);
      img.onload = () => {
        clearTimeout(timer);
        resolve(img.naturalWidth >= 50 && img.naturalHeight >= 50);
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve(false);
      };
      img.referrerPolicy = "no-referrer";
      img.src = posterUrl(raw); // همان مسیری که هنگام نمایش طی می‌شود (پروکسی تصاویر ویکی/TMDB)
    });
    setUrlBusy(false);
    if (!ok) {
      setUrlErr("این لینک به‌عنوان تصویر باز نشد (یا تصویر بیش‌ازحد کوچک است) — لینک مستقیم فایل تصویر را بده");
      return;
    }
    setPoster(raw);
    setUploadNote("پوستر از لینک ثبت شد ✔");
    setUrlDraft("");
    setSearchMsg("idle");
  };

  /* ---------- آپلود دستی ---------- */
  const handleFile = (file: File | undefined | null, viaPaste = false) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErr("فایل انتخاب‌شده یک تصویر نیست");
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setErr("حجم تصویر بیشتر از ۱۲ مگابایت است");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = document.createElement("img");
      img.onload = () => {
        // کوچک‌سازی تا مرز ۶۴۰px — فایل واقعی در Storage می‌رود، دیگر نگران حجم دادهٔ محلی نیستیم
        const MAX = 640;
        const scale = Math.min(
          1,
          MAX / Math.max(img.naturalWidth, img.naturalHeight)
        );
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const cv = document.createElement("canvas");
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext("2d");
        if (!ctx) {
          setErr("پردازش تصویر ممکن نشد");
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        /* v6.14 — فایل واقعی در Supabase Storage ذخیره و فقط URL عمومی‌اش در دادهٔ
           کاربر می‌ماند (دیگر data URL سنگین داخل user_data ذخیره نمی‌شود).
           مهمانِ لاگین‌نشده یا آپلودِ ناموفق → همان data URL محلی قبلی (fallback). */
        cv.toBlob(async (blob) => {
          if (blob) {
            setUploadNote("در حال ذخیرهٔ آنلاین تصویر…");
            const url = await uploadPosterFile(blob, "jpg");
            if (url) {
              setPoster(url);
              setUploadNote(
                viaPaste
                  ? "تصویر پیست و آنلاین ذخیره شد ✔"
                  : "تصویر آپلود و آنلاین ذخیره شد ✔"
              );
              setErr("");
              return;
            }
          }
          setPoster(cv.toDataURL("image/jpeg", 0.85));
          setUploadNote(
            viaPaste
              ? "تصویر پیست شد ✔ (ذخیرهٔ آنلاین ممکن نشد — محلی)"
              : "تصویر آپلود شد ✔ (ذخیرهٔ آنلاین ممکن نشد — محلی)"
          );
          setErr("");
        }, "image/jpeg", 0.85);
      };
      img.onerror = () => setErr("این فایل به‌عنوان تصویر باز نشد");
      img.src = String(reader.result);
    };
    reader.onerror = () => setErr("خواندن فایل ممکن نشد");
    reader.readAsDataURL(file);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = t.trim();
    if (!title) {
      setErr("نام عنوان را بنویس");
      return;
    }
    const digits = year.trim().replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
    let y: number | null = null;
    if (digits) {
      const n = parseInt(digits, 10);
      if (Number.isNaN(n) || n < 1890 || n > 2100) {
        setErr("سال معتبر نیست");
        return;
      }
      y = n;
    }
    /* امتیاز IMDb — ارقام فارسی و ممیز فارسی هم قبول است؛ خالی یعنی «دست نزن به مقدار قبلی» */
    let imdbV: number | null = null;
    const imdbRaw = imdb.trim().replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace("٫", ".");
    if (imdbRaw) {
      const n = parseFloat(imdbRaw);
      if (Number.isNaN(n) || n <= 0 || n > 10) {
        setErr("امتیاز IMDb باید عددی بین ۰ و ۱۰ باشد");
        return;
      }
      imdbV = Math.round(n * 10) / 10;
    }
    /* امتیاز شخصی من — اختیاری؛ ارقام فارسی و ممیز فارسی هم قبول است */
    let myRatingV: number | null = null;
    const ratingRaw = myRating.trim().replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace("٫", ".");
    if (ratingRaw) {
      const n = parseFloat(ratingRaw);
      if (Number.isNaN(n) || n < 0 || n > 10) {
        setErr("امتیاز من باید عددی بین ۰ و ۱۰ باشد");
        return;
      }
      myRatingV = Math.round(n * 10) / 10;
    }
    onSubmit(
      {
        t: title,
        origin,
        type,
        state,
        year: y,
        poster,
        note: note.trim() || null,
        voice,
        voiceText: voice ? voiceText ?? null : null,
        // لایک/دیس‌لایک دیگر در مودال ثبت نیست — رأی مال بیننده‌هاست (بازخورد)
        vote: openItem?.vote ?? 0,
        genre,
        imdb: imdbV !== null ? imdbV : openItem?.imdb,
        imdbVotes: openItem?.imdbVotes,
        summary: summary.trim() || null,
        myRating: myRatingV !== null ? myRatingV : openItem?.myRating ?? null,
        watchedDate: watchedDate || null,
        trailer: trailer.trim() || null, // v6.15
        /* v6.21 — شناسهٔ منبع TMDB: از ورود انتخابگر یا حفظ مقدار قبلی رکورد */
        tmdbId: tmdbRef?.id ?? openItem?.tmdbId ?? null,
        tmdbKind: tmdbRef?.kind ?? openItem?.tmdbKind ?? null,
      },
      !openItem
    );
    close();
  };

  const origins: Label[] = allOrigins(store);
  const types: Label[] = allTypes(store);
  const states: Label[] = allStates(store);
  const genreOptions: Label[] = allGenres(store);
  return (
    <Dialog open onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent
        wide
        aria-label={openItem ? "ویرایش عنوان" : "افزودن عنوان جدید"}
        /* v6.27 — فضای کاری: ~۸۸۰px در دسکتاپ، کرومِ سه‌لایه (هدر/بدنهٔ اسکرولی/فوتر) */
        className="max-h-[92dvh] w-[min(96vw,880px)] overflow-hidden p-0 min-[480px]:p-0"
        onPaste={(e) => {
          // پیست تصویر از کلیپ‌بورد (Ctrl+V) → مستقیم روی پوستر می‌نشیند
          const f = [...(e.clipboardData?.files ?? [])].find((x) =>
            x.type.startsWith("image/")
          );
          if (f) {
            e.preventDefault();
            handleFile(f, true);
          }
        }}
      >
      {/* ─── v6.27 · هدرِ ثابت — عنوان مودال + نشانِ رکورد TMDB + بستن؛ بدون اسکرول ─── */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3.5 min-[640px]:px-6">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <DialogTitle className="text-[16px]">{openItem ? "ویرایش عنوان" : "افزودن عنوان جدید"}</DialogTitle>
          {tmdbRef && (
            <span
              className="inline-flex items-center rounded-full bg-card px-2.5 py-1 text-[11px] font-bold text-ink"
              dir="ltr"
              title="رکورد TMDB پیوست‌شده — خلاصه و تریلر با همین شناسه واکشی می‌شود"
            >
              TMDB #{tmdbRef.id} · {tmdbRef.kind === "movie" ? "movie" : "tv"}
            </span>
          )}
        </div>
        <DialogCloseX onClose={close} />
      </div>

      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        {/* ─── بدنهٔ مستقلِ اسکرول‌شونده — همهٔ بخش‌ها همیشه رندر می‌شوند؛ ناوبری فقط «پرش» است ─── */}
        <div
          ref={bodyRef}
          onScroll={onBodyScroll}
          className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 min-[640px]:px-6"
        >
          {/* ناوبری بخش‌ها — موبایل: چیپ‌های چسبانِ افقی */}
          <nav
            aria-label="بخش‌های فرم"
            className="sticky top-0 z-10 -mx-4 mb-4 border-b border-line bg-panel px-4 py-2 min-[640px]:-mx-6 min-[640px]:px-6 lg:hidden"
          >
            <div className="thin-scroll flex gap-1.5 overflow-x-auto pb-0.5">
              {SECTIONS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => jumpTo(s.key)}
                  aria-current={activeSec === s.key ? "true" : undefined}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-[12px] transition ${
                    activeSec === s.key
                      ? "border-accent bg-accent/12 font-bold text-ink"
                      : "border-line bg-card text-mute hover:border-faint hover:text-ink"
                  }`}
                >
                  <span className="text-accent">{s.n}</span> · {s.title}
                </button>
              ))}
            </div>
          </nav>

          <div className="lg:grid lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-6">
            {/* ناوبری بخش‌ها — دسکتاپ: ریلِ عمودی با هایلایتِ بخشِ فعال */}
            <nav aria-label="بخش‌های فرم" className="hidden lg:block">
              <div className="sticky top-0 flex flex-col gap-1">
                {SECTIONS.map((s) => {
                  const Ic = s.icon;
                  return (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => jumpTo(s.key)}
                      aria-current={activeSec === s.key ? "true" : undefined}
                      title={s.title}
                      className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-[12.5px] transition ${
                        activeSec === s.key
                          ? "border-accent/50 bg-card text-ink"
                          : "border-transparent text-mute hover:bg-card/60 hover:text-ink"
                      }`}
                    >
                      <span
                        className={`grid size-5 shrink-0 place-items-center rounded-md text-[10.5px] font-bold ${
                          activeSec === s.key ? "bg-accent text-accent-ink" : "bg-accent/12 text-accent"
                        }`}
                      >
                        {s.n}
                      </span>
                      <Ic size={14} aria-hidden className="ph shrink-0" />
                      <span className="min-w-0 truncate">{s.title}</span>
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* ─── شش بخشِ فرم ─── */}
            <div className="flex min-w-0 flex-col divide-y divide-line">

              {/* ═══ ۱ · هویت اثر — عنوان و مشخصات اصلی + انتخاب رکورد TMDB ═══ */}
              <section ref={(el) => { secRefs.current.a = el; }} className="scroll-mt-16 pb-6 lg:scroll-mt-2">
                <SectionHead
                  icon={FilmSlate}
                  title="هویت اثر"
                  hint="عنوان و مشخصات اصلی — همراه با انتخاب رکورد TMDB"
                />
                <div className="mt-3.5 text-[13px] text-mute">
                  نام فیلم یا سریال
                  <div className="mt-1.5 flex items-center gap-2">
                    <Input
                      dir="auto"
                      maxLength={140}
                      value={t}
                      onChange={(e) => setT(e.target.value)}
                      onBlur={onTitleBlur}
                      placeholder="مثلاً: Lovely Runner"
                      className="min-w-0 flex-1"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      className="shrink-0"
                      onClick={() => setTmdbOpen(true)}
                      title="انتخاب رکورد TMDB — فیلدها از یک منبع رسمی پر می‌شوند"
                    >
                      <MagnifyingGlass size={14} aria-hidden className="ph" /> TMDB
                    </Button>
                  </div>
                  <p className="mt-1.5 text-[11.5px] leading-5 text-faint">
                    با دکمهٔ TMDB رکورد رسمی اثر را انتخاب کن؛ عنوان، سال، ژانر، پوستر، خلاصه و تریلر همه از همان رکورد
                    وارد می‌شوند و شناسه‌اش برای واکشی‌های بعدی ذخیره می‌شود.
                  </p>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-3 min-[430px]:grid-cols-2">
                  <div className="text-[13px] text-mute">
                    کشور (دستهٔ اصلی)
                    <div className="mt-1.5">
                      <Select value={origin} onValueChange={(v) => setOrigin(v)}>
                        <SelectTrigger aria-label="کشور یا دستهٔ اصلی">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {origins.map((o) => (
                            <SelectItem key={o.key} value={o.key}>{o.fa}</SelectItem>
                          ))}
                          <SelectAdd onAdd={(n) => onAddLabel("origins", n)} placeholder="کشور یا دستهٔ جدید…" />
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="text-[13px] text-mute">
                    نوع (فرمت)
                    <div className="mt-1.5">
                      <Select value={type} onValueChange={(v) => setType(v)}>
                        <SelectTrigger aria-label="نوع">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {types.map((o) => (
                            <SelectItem key={o.key} value={o.key}>{o.fa}</SelectItem>
                          ))}
                          <SelectAdd onAdd={(n) => onAddLabel("types", n)} placeholder="نوع جدید…" />
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <label className="block text-[13px] text-mute">
                    سال <small>(اختیاری)</small>
                    <Input inputMode="numeric" maxLength={4} value={year} onChange={(e) => setYear(e.target.value)} placeholder="۲۰۲۴ یا 2024" className="mt-1.5" />
                  </label>

                  <div className="text-[13px] text-mute">
                    ژانر
                    <div className="mt-1.5">
                      <Select value={genre || "__none__"} onValueChange={(v) => setGenre(v === "__none__" ? "" : v)}>
                        <SelectTrigger aria-label="ژانر">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">— بدون ژانر —</SelectItem>
                          {genreOptions.map((g) => (
                            <SelectItem key={g.key} value={g.key}>{g.fa}</SelectItem>
                          ))}
                          <SelectAdd onAdd={(n) => onAddLabel("genres", n)} placeholder="ژانر جدید…" />
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                {/* گزینه‌های فیلترها: افزودن سریع از داخل هر منو با «+» — همهٔ منوها (کشور/نوع/ژانر/نظر) */}
                <p className="mt-3 text-[12px] leading-6 text-faint">
                  🏷️ گزینهٔ تازه را از داخل خود منو با «<Plus size={15} aria-hidden className="ph" />» بساز — بلافاصله ساخته و انتخاب می‌شود.
                </p>
              </section>

              {/* ═══ ۲ · اطلاعات تماشا — وضعیت، تاریخ و امتیازها در یک نگاه ═══ */}
              <section ref={(el) => { secRefs.current.b = el; }} className="scroll-mt-16 py-6 lg:scroll-mt-2">
                <SectionHead
                  icon={Star}
                  title="اطلاعات تماشا"
                  hint="وضعیت، تاریخ تماشا و امتیازها — شبکهٔ ۲×۲ برای مرورِ سریع"
                />
                <div className="mt-3.5 grid grid-cols-1 gap-3 min-[430px]:grid-cols-2">
                  <div className="text-[13px] text-mute">
                    نظر شخصی
                    <div className="mt-1.5">
                      <Select value={state || "__none__"} onValueChange={(v) => setState(v === "__none__" ? "" : (v as StateKey))}>
                        <SelectTrigger aria-label="نظر شخصی">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">— هنوز نظر ندادم —</SelectItem>
                          {states.map((s) => (
                            <SelectItem key={s.key} value={s.key}>{s.fa}</SelectItem>
                          ))}
                          <SelectAdd onAdd={(n) => onAddLabel("states", n)} placeholder="نظر جدید…" />
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <label className="block text-[13px] text-mute">
                    تاریخ تماشا <small>(اختیاری — میلادی)</small>
                    <Input
                      dir="ltr"
                      type="date"
                      value={watchedDate}
                      onChange={(e) => setWatchedDate(e.target.value)}
                      className="mt-1.5"
                    />
                  </label>

                  <label className="block text-[13px] text-mute">
                    امتیاز من <small>(اختیاری — ۰ تا ۱۰، جدا از IMDb)</small>
                    <Input
                      dir="ltr"
                      inputMode="decimal"
                      maxLength={4}
                      value={myRating}
                      onChange={(e) => setMyRating(e.target.value)}
                      placeholder="9 یا ۹٫۵"
                      className="mt-1.5"
                    />
                  </label>

                  <label className="block text-[13px] text-mute">
                    امتیاز IMDb <small>(اختیاری — بین ۰ تا ۱۰)</small>
                    <Input
                      dir="ltr"
                      inputMode="decimal"
                      maxLength={4}
                      value={imdb}
                      onChange={(e) => setImdb(e.target.value)}
                      placeholder="8.4 یا ۸٫۴"
                      className="mt-1.5"
                    />
                  </label>
                </div>
              </section>

              {/* ═══ ۳ · داستان — خلاصهٔ رسمی + منبع/دریافت مجدد TMDB ═══ */}
              <section ref={(el) => { secRefs.current.c = el; }} className="scroll-mt-16 py-6 lg:scroll-mt-2">
                <SectionHead
                  icon={BookOpen}
                  title="داستان"
                  hint="خلاصهٔ رسمی اثر — از رکورد TMDB ذخیره‌شده یا ورود دستی"
                  extra={openItem?.summary ? <SrcChip label={`منبع خلاصه: ${srcFa(openItem.summarySrc)}`} /> : null}
                />
                {/* v6.24 — نوار وضعیت منبع متادیتا: شناسهٔ TMDB ذخیره‌شده + دریافت مجدد با تأیید + پاک‌کردن */}
                <div className="mt-3 rounded-xl border border-line bg-card/50 px-3.5 py-2.5">
                  {tmdbRef ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-card px-2.5 py-0.5 text-[11px] font-bold text-ink" dir="ltr">
                        TMDB #{tmdbRef.id} · {tmdbRef.kind === "movie" ? "movie" : "tv"}
                      </span>
                      <span className="min-w-0 flex-1 text-[11.5px] leading-5 text-faint">
                        منبع خلاصه/تریلر: همین رکورد TMDB — واکشی فقط با همین شناسه، بدون جست‌وجوی عنوانی.
                      </span>
                      <Button
                        type="button"
                        variant="secondary"
                        className="shrink-0 px-3 py-1.5 text-[12px]"
                        onClick={() => void doRefetchFromTmdb(false)}
                        disabled={refetchBusy}
                      >
                        {refetchBusy ? "در حال دریافت…" : "دریافت مجدد خلاصه و تریلر"}
                      </Button>
                    </div>
                  ) : openItem ? (
                    <p className="text-[11.5px] leading-6 text-warn">
                      این رکورد شناسهٔ TMDB ندارد — خلاصه/تریلر خودکار از منبع نامطمئن (جست‌وجوی عنوانی) انجام نمی‌شود.
                      با دکمهٔ TMDB در بخش «هویت اثر» رکورد درست را پیدا و انتخاب کن تا شناسه ذخیره شود؛ نتایج جست‌وجو فقط پیشنهادند و انتخابِ نهایی با توست.
                    </p>
                  ) : null}
                  {refetchConfirm && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-warn/8 px-2.5 py-2 text-[11.5px] leading-5 text-warn">
                      <span>با دریافت مجدد، «{refetchConfirm}» فعلیِ فرم جایگزین می‌شود — تأیید؟</span>
                      <Button type="button" variant="secondary" className="shrink-0 px-3 py-1 text-[12px]" onClick={() => void doRefetchFromTmdb(true)}>
                        بله، جایگزین کن
                      </Button>
                      <button type="button" className="cursor-pointer text-[11.5px] text-faint hover:text-mute" onClick={() => setRefetchConfirm("")}>
                        انصراف
                      </button>
                    </div>
                  )}
                  {refetchMsg && (
                    <p className={`mt-1.5 text-[11.5px] leading-5 ${refetchMsg.tone === "err" ? "text-danger-soft" : refetchMsg.tone === "warn" ? "text-warn" : "text-success"}`}>
                      {refetchMsg.tone === "err" ? "⚠ " : "✔ "}{refetchMsg.text}
                    </p>
                  )}
                  {!tmdbConfigured() && (
                    <p className="mt-1.5 text-[11px] leading-5 text-faint">کلید TMDB تنظیم نشده — دریافت خودکار فعلاً غیرفعال است؛ ورود دستی همچنان کار می‌کند.</p>
                  )}
                </div>
                <label className="mt-3 block text-[13px] text-mute">
                  <span className="flex flex-wrap items-center gap-2">
                    خلاصهٔ داستان
                    <small>(اختیاری — دستی یا از رکورد TMDB ذخیره‌شده؛ بدون شناسه، هیچ خلاصهٔ عنوانیِ خودکار نمی‌آید)</small>
                    {summary.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          setSummary("");
                          setRefetchMsg({ text: "خلاصه پاک شد — با ثبت فرم از رکورد حذف می‌شود؛ بعداً می‌توانی از TMDB یا دستی دوباره بگذاری", tone: "warn" });
                        }}
                        className="ms-auto cursor-pointer text-[11px] text-faint transition hover:text-danger"
                      >
                        <Trash size={12} aria-hidden className="ph" /> پاک‌کردن خلاصه
                      </button>
                    )}
                  </span>
                  <Textarea
                    dir="auto"
                    rows={5}
                    maxLength={900}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="مثلاً: مأمور فضایی در دورهٔ چوسان گیر می‌افتد و…"
                    className="mt-1.5"
                  />
                </label>
              </section>

              {/* ═══ ۴ · تریلر — پنل مستقلِ لینک ═══ */}
              <section ref={(el) => { secRefs.current.d = el; }} className="scroll-mt-16 py-6 lg:scroll-mt-2">
                <SectionHead
                  icon={PlayCircle}
                  title="تریلر"
                  hint="لینک ویدیو — در مودال جزئیات نمایش داده می‌شود"
                  extra={openItem?.trailer ? <SrcChip label={`منبع تریلر: ${srcFa(openItem.trailerSrc)}`} /> : null}
                />
                <div className="mt-3 rounded-xl border border-line bg-card/50 px-3.5 py-3">
                  <label className="block text-[13px] text-mute">
                    <span className="flex flex-wrap items-center gap-2">
                      لینک تریلر <small>(اختیاری — یوتیوب یا هر سایت ویدیو)</small>
                      {trailer.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            setTrailer("");
                            setRefetchMsg({ text: "تریلر پاک شد — با ثبت فرم از رکورد حذف می‌شود؛ بعداً می‌توانی از TMDB یا دستی دوباره بگذاری", tone: "warn" });
                          }}
                          className="ms-auto cursor-pointer text-[11px] text-faint transition hover:text-danger"
                        >
                          <Trash size={12} aria-hidden className="ph" /> پاک‌کردن تریلر
                        </button>
                      )}
                    </span>
                    <Input
                      dir="ltr"
                      type="url"
                      value={trailer}
                      onChange={(e) => setTrailer(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=…"
                      className="mt-1.5"
                    />
                  </label>
                  <p className="mt-2 text-[11px] leading-5 text-faint">
                    اولویت نمایش در مودال جزئیات: همین لینک دستی ← رکورد TMDB ذخیره‌شده ← نقشهٔ ثابت کاتالوگ.
                  </p>
                </div>
              </section>

              {/* ═══ ۵ · نظر من — متن یا ویسِ شخصی؛ کارت بنفشِ مجزا تا با خلاصهٔ رسمی اشتباه نشود ═══ */}
              <section ref={(el) => { secRefs.current.e = el; }} className="scroll-mt-16 py-6 lg:scroll-mt-2">
                <SectionHead
                  icon={Microphone}
                  title="نظر من"
                  hint="نوشته یا ویس شخصی تو — جدا از خلاصهٔ رسمی داستان"
                />
                <div className="mt-3 rounded-xl border border-accent/25 bg-accent/6 px-3.5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {!recording && !choiceOpen && (
                      <Button type="button" variant="secondary" onClick={startRec}>
                        <Microphone size={15} aria-hidden className="ph" /> ضبط نظر
                      </Button>
                    )}
                    {recording && (
                      <>
                        <span className="flex items-center gap-2 rounded-xl border border-danger/33 bg-danger/8 px-3.5 py-2 text-[13px] text-danger-soft">
                          <span className="size-2.5 animate-pulse rounded-full bg-danger" />
                          در حال ضبط… {fmtTime(recSec)}
                        </span>
                        <Button type="button" variant="secondary" onClick={stopRec}>
                          ⏹ توقف
                        </Button>
                      </>
                    )}
                  </div>

                  {/* راهنمای مرورگرهایی که تشخیص گفتار مرورگری ندارند (مثل فایرفاکس و سافاری) */}
                  {!srSupported && (
                    <p className="mt-2 rounded-xl border border-warn/27 bg-warn/6 px-3.5 py-2.5 text-[12px] leading-6 text-warn">
                      مرورگر فعلی «متن خودکارِ هم‌زمان» را پشتیبانی نمی‌کند (فقط کروم/ادج دارند)؛ اما ضبط در همهٔ مرورگرها کار می‌کند
                      و پس از ثبت، از دکمهٔ «تبدیل به متن» روی همان ویس استفاده کن — تبدیل این بار با سرویس سروری انجام می‌شود و به مرورگر وابسته نیست.
                    </p>
                  )}

                  {/* سوال بعد از ضبط: ویس یا متن؟ */}
                  {choiceOpen && (
                    <div className="mt-2.5 rounded-xl border border-accent/33 bg-accent/6 px-3.5 py-3.5">
                      <div className="text-[13.5px] font-bold text-accent">
                        نظر ضبط شد — چطور ثبت بشه؟
                      </div>
                      <div className="mt-2.5 grid grid-cols-1 gap-2 min-[430px]:grid-cols-2">
                        <button
                          type="button"
                          onClick={chooseVoice}
                          className="rounded-xl bg-accent px-3.5 py-2.5 text-[13px] font-bold text-accent-ink"
                        >
                          <Microphone size={15} aria-hidden className="ph" /> به‌صورت ویس ثبت بشه
                        </button>
                        <button
                          type="button"
                          onClick={chooseText}
                          disabled={!transcript.trim()}
                          title={
                            transcript.trim()
                              ? "متن تشخیص‌داده‌شده در کادر «متن نظر» می‌نشیند"
                              : "تشخیص گفتار در این مرورگر ممکن نشد"
                          }
                          className="rounded-xl border border-line bg-card px-3.5 py-2.5 text-[13px] hover:border-accent disabled:opacity-50"
                        >
                          <NotePencil size={15} aria-hidden className="ph" /> تبدیل به متن و ثبت
                        </button>
                      </div>
                      {transcript.trim() && (
                        <p
                          className="mt-2.5 rounded-lg bg-card px-3 py-2 text-[12.5px] leading-6 text-mute"
                          dir="auto"
                        >
                          متن تشخیص‌داده‌شده: «{transcript.trim()}»
                        </p>
                      )}
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={discardRec}
                          className="text-[12px] text-faint hover:text-danger"
                        >
                          <Trash size={15} aria-hidden className="ph" /> حذف ضبط
                        </button>
                        {!transcript.trim() && (
                          <span className="text-[11.5px] leading-5 text-warn">
                            تبدیل به متن اینجا ممکن نشد (مثلاً مرورگر پشتیبانی نمی‌کند یا اجازه ندادی)؛
                            می‌توانی ویس را ثبت کنی یا متن را خودت بنویسی.
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {voice && (
                    <div className="mt-2.5">
                      {!recording && !choiceOpen && (
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="text-[12px] text-faint"><Microphone size={15} aria-hidden className="ph" /> نظر صوتی ثبت‌شده</span>
                          <button
                            type="button"
                            onClick={() => {
                              setVoice(null);
                              setVoiceText(null);
                            }}
                            aria-label="حذف نظر صوتی"
                            title="حذف نظر صوتی از این عنوان"
                            className="rounded-lg border border-danger/33 bg-danger/8 px-3 py-1.5 text-[12px] text-danger-soft transition hover:bg-danger/15"
                          >
                            <Trash size={15} aria-hidden className="ph" /> حذف ویس
                          </button>
                        </div>
                      )}
                      <VoicePlayer src={voice} voiceText={voiceText} onSaveText={(t) => setVoiceText(t)} />
                    </div>
                  )}

                  <label className="mt-3 block text-[12.5px] text-mute">
                    متن نظر <small>(اختیاری — حاصل تبدیل ویس هم همین‌جا می‌نشیند)</small>
                    <Textarea
                      dir="auto"
                      rows={3}
                      maxLength={600}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="مثلاً: جذاب بود ولی کند پیش رفت"
                      className="mt-1.5"
                    />
                  </label>
                </div>
              </section>

              {/* ═══ ۶ · پوستر — پیش‌نمایش + جست‌وجو/آپلود/لینک مستقیم ═══ */}
              <section ref={(el) => { secRefs.current.f = el; }} className="scroll-mt-16 pt-6 lg:scroll-mt-2">
                <SectionHead
                  icon={ImageSquare}
                  title="پوستر"
                  hint="پیش‌نمایش، جست‌وجو و جایگزینی دستی"
                  extra={openItem?.poster ? <SrcChip label={`منبع پوستر: ${srcFa(openItem.posterSrc)}`} /> : null}
                />
                <div className="mt-3.5 flex items-start gap-3.5">
                  <div
                    className="relative w-28 shrink-0 min-[480px]:w-32"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFile(e.dataTransfer.files?.[0]);
                    }}
                  >
                    {poster ? (
                      <>
                        <img
                          src={posterUrl(poster)}
                          alt="پوستر انتخاب‌شده"
                          referrerPolicy="no-referrer"
                          className="aspect-2/3 w-full rounded-xl border-2 border-accent object-cover"
                          onError={() => setPoster(null)}
                        />
                        <button
                          type="button"
                          onClick={() => setPoster(null)}
                          title="حذف پوستر"
                          aria-label="حذف پوستر"
                          className="absolute -top-2 -left-2 grid size-6 place-items-center rounded-full border border-line bg-panel text-[11px] leading-none hover:text-danger"
                        >
                          <X size={17} aria-hidden className="ph" />
                        </button>
                      </>
                    ) : (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => fileRef.current?.click()}
                        onKeyDown={(e) => { if (e.key === "Enter") fileRef.current?.click(); }}
                        title="آپلود تصویر"
                        className="grid aspect-2/3 w-full cursor-pointer place-items-center rounded-xl border border-dashed border-line text-faint hover:border-accent hover:text-mute"
                      >
                        <span className="text-xl"><ImageSquare size={17} aria-hidden className="ph" /></span>
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={searchPosters}
                        disabled={searching}
                        className="rounded-xl border border-line bg-card px-3.5 py-2 text-[13px] hover:border-accent disabled:opacity-50"
                      >
                        {searching ? (
                          "در حال جستجو…"
                        ) : (
                          <>
                            <MagnifyingGlass size={14} aria-hidden className="ph" /> جستجوی پوستر
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTmdbOpen(true)}
                        className="rounded-xl border border-line bg-card px-3.5 py-2 text-[13px] hover:border-accent"
                      >
                        <MagnifyingGlass size={14} aria-hidden className="ph" /> جستجوی پوستر از TMDB
                      </button>
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="rounded-xl border border-line bg-card px-3.5 py-2 text-[13px] hover:border-accent"
                      >
                        ⬆️ آپلود تصویر
                      </button>
                    </div>
                    <p className="mt-1.5 text-[11.5px] leading-5 text-faint">
                      با نام و سال از ویکی‌پدیا به زبانِ خودِ اثر جست‌وجو می‌شود (کره‌ای/ژاپنی/چینی/فارسی/انگلیسی) و عکس بازیگر و اسکرین‌شات‌ها فیلتر می‌شوند.
                      پوستر دلخواهت نبود؟ از «گزینه‌های پوستر» داخل پنجرهٔ TMDB یکی دیگر را انتخاب کن، یا تصویر را کپی کن و همین‌جا <b dir="ltr">Ctrl+V</b> بزن، فایل را آپلود کن یا روی کادر پوستر بکش و رها کن — انتخاب دستیِ تو حفظ می‌شود.
                    </p>
                    {uploadNote && <p className="mt-1 text-[12px] text-success">{uploadNote}</p>}
                  </div>
                </div>

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />

                {/* ---------- نتایج جست‌وجوی پوستر (انتخاب فقط با کلیک کاربر) ---------- */}
                {searching && (
                  <p className="mt-2.5 text-[12px] text-mute" role="status">
                    در حال جستجوی پوستر در ویکی‌پدیا…
                  </p>
                )}
                {!searching && nativeTitle && nativeTitle.trim() !== t.trim() && (
                  <p className="mt-2 text-[11.5px] leading-5 text-faint" dir="auto">
                    عنوان اصلی برای جست‌وجو: «<span dir="auto">{nativeTitle}</span>» (از TMDB)
                  </p>
                )}
                {!searching && liveCands.length > 0 && (
                  <div className="mt-2.5">
                    <div className="mb-1.5 text-[12px] text-mute">
                      پوسترهای پیدا شده — یکی را انتخاب کن:
                    </div>
                    {/* چیدمان شبکه‌ای پاسخ‌گو — پوستر انتخابی با حاشیهٔ رنگی متمایز می‌شود */}
                    <div className="grid grid-cols-3 gap-2.5 min-[520px]:grid-cols-4 min-[760px]:grid-cols-5">
                      {liveCands.map((c) => (
                        <button
                          key={c.url}
                          type="button"
                          title={c.label}
                          aria-label={`انتخاب پوستر ${c.label}`}
                          aria-pressed={poster === c.url}
                          onClick={() => {
                            setPoster(c.url);
                            setUploadNote("");
                            setErr("");
                          }}
                          className={`anim-in relative aspect-2/3 w-full overflow-hidden rounded-lg border-2 transition ${
                            poster === c.url ? "border-accent" : "border-transparent hover:border-accent"
                          }`}
                        >
                          <img
                            src={posterUrl(c.url)}
                            alt={c.label || "پوستر"}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              // خطای موقت (مثل ۴۲۹ ویکی‌مدیا) → یک بار دیگر تلاش کن، بعد حذف از لیست
                              const img = e.currentTarget;
                              if (!img.dataset.retried) {
                                img.dataset.retried = "1";
                                setTimeout(() => {
                                  img.src = img.src.includes("?") ? img.src + "&r=1" : img.src + "?r=1";
                                }, 1500);
                                return;
                              }
                              setDeadCands((f) => ({ ...f, [c.url]: true }));
                            }}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {!searching && cands.length > 0 && liveCands.length === 0 && (
                  <div className="mt-2.5 rounded-xl border border-dashed border-accent/40 bg-accent/8 px-3.5 py-3 text-[12.5px] leading-6 text-warn">
                    نتایجی پیدا شد ولی تصاویرشان بارگذاری نشد (محدودیت موقت سرور تصاویر ویکی‌مدیا).
                    چند لحظه بعد دوباره «جستجوی پوستر» را بزن، یا تصویر را خودت آپلود کن.
                  </div>
                )}
                {!searching && liveCands.length === 0 && searchMsg === "notfound" && (
                  <div className="mt-2.5 rounded-xl border border-dashed border-accent/40 bg-accent/8 px-3.5 py-3 text-[12.5px] leading-6 text-warn">
                    برای «{t.trim()}» پوستری پیدا نشد. با دکمهٔ زیر در Google Images جست‌وجو کن، لینک مستقیم تصویر را کپی کن
                    و در کادر «لینک تصویر» پایین بگذار — یا تصویر را کپی و <b dir="ltr">Ctrl+V</b> بزن.
                  </div>
                )}
                {!searching && liveCands.length === 0 && searchMsg === "error" && (
                  <div className="mt-2.5 rounded-xl border border-dashed border-danger/40 bg-danger/8 px-3.5 py-3 text-[12.5px] leading-6 text-danger-soft">
                    جستجوی پوستر ممکن نشد (اتصال اینترنت را بررسی کن). می‌توانی دوباره امتحان کنی،
                    یا با جست‌وجوی گوگل لینک مستقیم تصویر را بیاوری.
                  </div>
                )}

                {/* ---------- fallback گوگل — وقتی نتیجهٔ مطمئنی نیست یا کاربر نتیجه را دوست ندارد ---------- */}
                {!searching && (searchMsg !== "idle" || (cands.length > 0 && !hasStrongMatch(cands))) && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openGoogleImages(googleQuery())}
                      className="rounded-xl border border-line bg-card px-3.5 py-2 text-[13px] hover:border-accent"
                    >
                      🔍 جست‌وجو در Google Images
                    </button>
                    <span className="text-[11px] leading-4 text-faint">
                      نتایج در تب جدید باز می‌شود؛ لینک مستقیم تصویر را کپی کن و در کادر زیر بگذار
                    </span>
                  </div>
                )}

                {/* ---------- لینک مستقیم تصویر (بعد از جست‌وجوی گوگل) — با اعتبارسنجی ---------- */}
                <div className="mt-2.5 flex flex-wrap items-start gap-2">
                  <Input
                    dir="ltr"
                    type="url"
                    value={urlDraft}
                    onChange={(e) => setUrlDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void applyPosterUrl();
                      }
                    }}
                    placeholder="https://…/poster.jpg"
                    className="min-w-0 flex-1 basis-64"
                    aria-label="لینک مستقیم تصویر پوستر"
                  />
                  <button
                    type="button"
                    onClick={() => void applyPosterUrl()}
                    disabled={urlBusy || !urlDraft.trim()}
                    className="rounded-xl border border-line bg-card px-3.5 py-2 text-[13px] hover:border-accent disabled:opacity-50"
                  >
                    {urlBusy ? "بررسی تصویر…" : "ثبت لینک"}
                  </button>
                </div>
                {urlErr && <p className="mt-1.5 text-[12px] text-danger">{urlErr}</p>}
              </section>
            </div>
          </div>
        </div>

        {/* ─── v6.27 · فوترِ ثابت — خطا و دکمه‌ها همیشه در دسترس، بدون اسکرول ─── */}
        <div className="shrink-0 border-t border-line bg-panel px-4 py-3 min-[640px]:px-6 min-[640px]:py-3.5">
          {err && <p className="mb-2.5 text-[13px] text-danger" role="alert">{err}</p>}
          <div className="grid grid-cols-2 gap-2.5 min-[480px]:flex min-[480px]:justify-end">
            <Button type="button" variant="outline" onClick={close}>
              انصراف
            </Button>
            <Button type="submit">ذخیره</Button>
          </div>
        </div>
      </form>

      {/* v6.20 — انتخابگر TMDB: لیست نتایج → انتخاب صریح → ورود همهٔ فیلدها از یک شناسه */}
      {tmdbOpen && (
        <TmdbPicker
          current={{ t, year, origin, genre, summary, poster, trailer, rating: imdb, type }}
          onClose={() => setTmdbOpen(false)}
          onPick={applyTmdb}
        />
      )}
      </DialogContent>
    </Dialog>
  );
}
