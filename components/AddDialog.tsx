"use client";

import { ImageSquare, MagnifyingGlass, Microphone, NotePencil, Plus, Trash, X } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useRef, useState } from "react";
import VoicePlayer from "./VoicePlayer";
import { Dialog, DialogCloseX, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/form";
import { Select, SelectAdd, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Item, Label, Store, StateKey } from "@/lib/types";
import { allGenres, allOrigins, allStates, allTypes } from "@/lib/storage";
import { uploadPosterFile } from "@/lib/db";
import { posterUrl } from "@/lib/utils"; // v6.16.5 — پیش‌نمایش تصاویر ویکی از پروکسی (شبکه‌های ایران)
import TmdbPicker, { type TmdbImport } from "./TmdbPicker"; // v6.20 — جست‌وجوی دقیق متادیتا با TMDB

export type FormResult = Omit<Item, "id">;

type PosterCand = { url: string; label: string; score?: number; exact?: boolean };
type SearchMsg = "idle" | "notfound" | "error";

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

type WikiPage = { title?: string; thumbnail?: { source?: string } };
type WikiResp = { query?: { pages?: Record<string, WikiPage> } };

const PITHUMB = 480;

/* ویکی‌پدیا به زبانِ خودِ دسته: پوستر سریال کره‌ای در ویکی کره‌ای تقریباً همیشه
   پوسترِ واقعی است، نه عکس بازیگر یا پوستر فیلمی از کشور دیگر */
const ORIGIN_WIKI: Record<string, string> = { ko: "ko", hw: "en", cn: "zh", jp: "ja" };

const hasFaScript = (s: string) => /[\u0600-\u06FF]/.test(s);

/* امتیازدهی کاندیداها برای مرتب‌سازی دقیق‌تر */
const POSTER_RE = /poster|포스터|ポスター|海报|پوستر|theatrical|release poster/i;
const BAD_IMG_RE =
  /cast|actor|actress|인물|배우|portrait|headshot|profile photo|스틸|still ?cut|press ?conference|photocall|screenshot|로고|logo|banner|icon|wallpaper|fan ?art|scan|naver|blog|site/i;

function scoreCand(label: string, q: string): number {
  const L = label.toLowerCase();
  const Q = q.toLowerCase().trim();
  let s = 0;
  if (Q && L.includes(Q)) {
    s += 8; // کل عنوان در نام مقاله/فایل — قوی‌ترین سیگنال
  } else {
    const words = Q.split(/\s+/).filter((w) => w.length > 2);
    if (words.length && words.every((w) => L.includes(w))) s += 4;
  }
  if (POSTER_RE.test(L)) s += 5; // نام فایل/مقاله می‌گوید پوستر است
  if (BAD_IMG_RE.test(L)) s -= 7; // عکس بازیگر، اسکرین‌شات، لوگو و…
  return s;
}

/* فراخوانی API ویکی‌پدیا به هر زبان (CORS با origin=*) */
async function wikiApi(lang: string, params: Record<string, string>): Promise<PosterCand[]> {
  const u = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  u.search = new URLSearchParams({
    action: "query",
    format: "json",
    origin: "*",
    prop: "pageimages",
    piprop: "thumbnail",
    pithumbsize: String(PITHUMB),
    ...params,
  }).toString();
  const AC = AbortSignal as unknown as { timeout?: (ms: number) => AbortSignal };
  const res = await fetch(u.toString(), {
    signal: AC.timeout ? AC.timeout(9000) : undefined,
  });
  if (!res.ok) throw new Error("http " + res.status);
  const j = (await res.json()) as WikiResp;
  const pages = j.query?.pages ? Object.values(j.query.pages) : [];
  return pages
    .filter((p) => p.thumbnail?.source)
    .map((p) => ({ url: p.thumbnail!.source as string, label: p.title ?? "" }));
}

type WikiFilePage = { title?: string; imageinfo?: { mime?: string; thumburl?: string; url?: string }[] };
type WikiFilesResp = { query?: { pages?: Record<string, WikiFilePage> } };

/* آثار fair-use (مثل پوستر سریال‌ها) معمولاً در pageimages نیستند؛
   فایل‌های استفاده‌شده در خود مقاله را می‌کشیم بیرون */
async function wikiPageFiles(lang: string, title: string): Promise<PosterCand[]> {
  const u = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  u.search = new URLSearchParams({
    action: "query",
    format: "json",
    origin: "*",
    generator: "images",
    titles: title,
    redirects: "1",
    prop: "imageinfo",
    iiprop: "url|mime",
    iiurlwidth: String(PITHUMB),
  }).toString();
  const AC = AbortSignal as unknown as { timeout?: (ms: number) => AbortSignal };
  const res = await fetch(u.toString(), {
    signal: AC.timeout ? AC.timeout(9000) : undefined,
  });
  if (!res.ok) throw new Error("http " + res.status);
  const j = (await res.json()) as WikiFilesResp;
  const pages = j.query?.pages ? Object.values(j.query.pages) : [];
  // آیکن‌ها/لوگوها/نمادهای قالب ویکی را کنار می‌گذاریم
  const BAD = /logo|icon|symbol|wordmark|padlock|question|edit|stub|disambig|ambox|oojs|nuvola|crystal|folder|arrow|text document|wiki(mania|pedia|source|quote|data|media)|commons-|increase|decrease|banner|dif |star( |-|full|_)/i;
  const files = pages
    .map((p) => {
      const ii = p.imageinfo?.[0];
      const url = (ii?.thumburl || ii?.url || "").split("?")[0];
      return { url, label: (p.title ?? "").replace(/^File:/, ""), mime: ii?.mime ?? "" };
    })
    .filter(
      (f) =>
        f.url &&
        /^image\/(jpeg|png|gif|webp)$/.test(f.mime) &&
        !BAD.test(f.label)
    );
  return files.map((f) => ({ url: f.url, label: f.label }));
}

type WikiSearchResp = { query?: { search?: { title?: string }[] } };

/* فقط عنوان مقاله‌های حاصل از جستجو (حتی بدون تصویر) */
async function wikiSearchTitles(lang: string, q: string): Promise<string[]> {
  const u = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  u.search = new URLSearchParams({
    action: "query",
    format: "json",
    origin: "*",
    list: "search",
    srsearch: q,
    srlimit: "6",
  }).toString();
  const AC = AbortSignal as unknown as { timeout?: (ms: number) => AbortSignal };
  const res = await fetch(u.toString(), {
    signal: AC.timeout ? AC.timeout(9000) : undefined,
  });
  if (!res.ok) throw new Error("http " + res.status);
  const j = (await res.json()) as WikiSearchResp;
  return (j.query?.search ?? [])
    .map((s) => s.title ?? "")
    .filter(Boolean);
}

type WikiLLPage = { langlinks?: { lang?: string; "*": string }[] };

/* عنوان همان مقاله در ویکیِ زبان دیگر — پل میان ویکی انگلیسی و ویکی دسته؛
   مثلاً Lovely Runner → 선재 업고 튀어 در ویکی کره‌ای (که پوسترش آنجاست) */
async function wikiLangTitle(
  lang: string,
  title: string,
  targetLang: string
): Promise<string | null> {
  const u = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  u.search = new URLSearchParams({
    action: "query",
    format: "json",
    origin: "*",
    titles: title,
    redirects: "1",
    prop: "langlinks",
    lllang: targetLang,
    lllimit: "1",
  }).toString();
  const AC = AbortSignal as unknown as { timeout?: (ms: number) => AbortSignal };
  const res = await fetch(u.toString(), {
    signal: AC.timeout ? AC.timeout(9000) : undefined,
  });
  if (!res.ok) throw new Error("http " + res.status);
  const j = (await res.json()) as { query?: { pages?: Record<string, WikiLLPage> } };
  const page = Object.values(j.query?.pages ?? {})[0];
  return page?.langlinks?.[0]?.["*"] ?? null;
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

  /* پوستر */
  const [poster, setPoster] = useState<string | null>(null);
  const [cands, setCands] = useState<PosterCand[]>([]);
  const [deadCands, setDeadCands] = useState<Record<string, true>>({});
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState<SearchMsg>("idle");
  const [lastQuery, setLastQuery] = useState("");
  const [uploadNote, setUploadNote] = useState("");
  const [tmdbOpen, setTmdbOpen] = useState(false); // v6.20 — انتخابگر TMDB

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

  const liveCands = cands.filter((c) => !deadCands[c.url]);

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
    setLastQuery("");
    setUploadNote("");
    setRecording(false);
    setRecSec(0);
    setChoiceOpen(false);
    setPendingVoice(null);
    setTranscript("");
    setTmdbOpen(false);
    stopEverything();
    setErr("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openItem]);

  const close = () => {
    stopEverything();
    onClose();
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

  /* سال را با ارقام فارسی هم قبول می‌کند */
  const normYear = (): string => {
    const digits = year
      .trim()
      .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
    const n = parseInt(digits, 10);
    return digits && !Number.isNaN(n) && n >= 1890 && n <= 2100
      ? String(n)
      : "";
  };

  /* ---------- جستجوی پوستر ---------- */
  const searchPosters = async () => {
    const title = t.trim();
    if (!title) {
      setErr("برای جستجوی پوستر، اول نام فیلم یا سریال را بنویس");
      return;
    }
    if (searching) return;
    const y = normYear();
    setSearching(true);
    setSearchMsg("idle");
    setUploadNote("");
    setErr("");
    const seen = new Set<string>();
    const out: PosterCand[] = [];
    let gotAny = false;
    // هر گام مستقل است؛ شکستِ یک درخواست بقیهٔ زنجیره را نمی‌شکند
    const deadline = Date.now() + 22000;
    const safe = async <T,>(p: Promise<T>): Promise<T | null> => {
      try {
        if (Date.now() > deadline) return null;
        const v = await p;
        // جوابِ موفقِ خالی هم یعنی شبکه سالم است (→ پیام «پیدا نشد» نه «خطا»)
        if (v !== null && v !== undefined) gotAny = true;
        return v;
      } catch {
        return null;
      }
    };

    /* اولویت با ویکیِ زبان خودِ دسته است:
       کره‌ای → ویکی کره‌ای، ژاپنی → ویکی ژاپنی، چینی → ویکی چینی، هالیوودی → انگلیسی.
       اگر عنوان فارسی نوشته شده باشد، ویکی فارسی هم بینشان اضافه می‌شود. */
    const lang0 = ORIGIN_WIKI[origin] ?? "en";
    const langs = [
      ...new Set([
        lang0,
        ...(hasFaScript(title) ? ["fa"] : []),
        ...(lang0 === "en" ? [] : ["en"]),
      ]),
    ];
    const qWithYear = y ? `${title} ${y}` : title;

    const push = (list: PosterCand[] | null, exact = false) => {
      if (!list) return;
      for (const c of list)
        if (c.url && !seen.has(c.url)) {
          seen.add(c.url);
          if (exact) c.exact = true; // از مقالهٔ دقیق هم‌عنوان آمده → قابل اعتماد
          out.push(c);
        }
    };

    /* کار ۱ — مقالهٔ دقیق هم‌عنوان در هر ویکی + پل langlinks به ویکیِ دسته */
    const taskExact = (async () => {
      for (const lang of langs) {
        if (Date.now() > deadline) break;
        const r1 = await safe(wikiApi(lang, { titles: title, redirects: "1" }));
        push(r1, true);
        const r2 = await safe(wikiPageFiles(lang, title));
        push(r2, true);
        // اگر این ویکی همان ویکیِ دسته نیست، عنوانِ محلیِ همان مقاله را بیاب
        // و آن مقاله را در ویکیِ دسته ببین (پوستر بومی معمولاً آنجاست)
        if (lang !== lang0) {
          const ll = await safe(wikiLangTitle(lang, title, lang0));
          if (ll) {
            const r3 = await safe(wikiApi(lang0, { titles: ll, redirects: "1" }));
            push(r3, true);
            const r4 = await safe(wikiPageFiles(lang0, ll));
            push(r4, true);
          }
        }
      }
    })();

    /* کار ۲ — جستجو با تصویر شاخص مقاله‌ها در هر ویکی (موازی با کار ۱) */
    const taskSearch = (async () => {
      for (const lang of langs) {
        const r = await safe(
          wikiApi(lang, {
            generator: "search",
            gsrsearch: qWithYear,
            gsrlimit: "8",
          })
        );
        push(r);
      }
    })();

    /* کار ۲٫۵ (v6.13) — پل langlinks برای «نتایج جستجو» (نه فقط مقالهٔ دقیق):
       اگر عنوان فارسی است، hitهای ویکی فارسی به ویکیِ دسته (انگلیسی/کره‌ای/ژاپنی)
       ترجمه و پوستر بومی همان‌جا گرفته می‌شود — ضعف اصلی جستجوی فارسی همین بود */
    const taskBridge = (async () => {
      for (const lang of langs) {
        if (lang === lang0) continue;
        if (Date.now() > deadline) break;
        const titles = await safe(wikiSearchTitles(lang, qWithYear));
        for (const tt of (titles ?? []).slice(0, 4)) {
          if (Date.now() > deadline) break;
          const ll = await safe(wikiLangTitle(lang, tt, lang0));
          if (!ll) continue;
          const r = await safe(wikiApi(lang0, { titles: ll, redirects: "1" }));
          push(r, true);
          const rf = await safe(wikiPageFiles(lang0, ll));
          push(rf);
        }
      }
    })();

    await Promise.allSettled([taskExact, taskSearch, taskBridge]);

    /* کار ۳ — فایل‌های مقاله‌های حاصل از جستجو؛ فقط hitهایی که عنوانِ
       جستجو در نامشان هست — تا عکس مقاله‌های بی‌ربط (بازیگرها و…) نیاید */
    if (out.length < 8 && Date.now() < deadline) {
      let hits = await safe(wikiSearchTitles(langs[0], qWithYear));
      if ((!hits || !hits.length) && langs[1])
        hits = await safe(wikiSearchTitles(langs[1], qWithYear));
      const words = title.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
      for (const hit of hits ?? []) {
        if (out.length >= 8 || Date.now() > deadline) break;
        const h = hit.toLowerCase();
        if (h === title.toLowerCase()) continue;
        if (words.length && !words.some((w) => h.includes(w))) continue;
        const r = await safe(wikiPageFiles(langs[0], hit));
        if (r) push(r);
      }
    }

    /* رتبه‌بندی دقیق: مقالهٔ دقیق + نامِ پوستر بالا، عکس بازیگر/اسکرین‌شات/لوگو ته یا حذف */
    for (const c of out) c.score = scoreCand(c.label, title) + (c.exact ? 6 : 0);
    const ranked = out.filter((c) => (c.score ?? 0) > -4);
    ranked.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    // اگر حداقل یک نتیجهٔ امتیاز مثبت داریم (تطابق واقعی با عنوان)،
    // بی‌ربط‌های امتیاز صفر (عکس بازیگر و…) را کلاً نشان نده
    const positive = ranked.filter((c) => (c.score ?? 0) > 0);
    const finalCands = positive.length ? positive : ranked;
    setCands(finalCands.slice(0, 8));
    setDeadCands({});
    setLastQuery(title);
    setSearching(false);
    // همهٔ درخواست‌ها شکست خوردند → خطا؛ ولی نتیجه‌ای نیامد → «پیدا نشد»
    if (!out.length) setSearchMsg(gotAny ? "notfound" : "error");
  };

  /* ورود نام و برداشتن فوکوس → جستجوی خودکار (فقط وقتی پوستر نداریم) */
  const onTitleBlur = () => {
    const title = t.trim();
    if (
      !openItem &&
      !poster &&
      !searching &&
      title.length >= 2 &&
      lastQuery !== title
    )
      void searchPosters();
  };

  /* v6.20 — ورود متادیتای انتخاب‌شدهٔ TMDB به فرم.
     فیلدی که در TMDB نبود دست‌نخورده می‌ماند (پاک نمی‌شود)؛ فیلدهای پرشدهٔ قبلی
     فقط با نمایش هشدار «جایگزین می‌شود» داخل انتخابگر و تأیید صریح کاربر عوض می‌شوند. */
  const applyTmdb = (imp: TmdbImport) => {
    if (imp.poster) setPoster(imp.poster);
    if (imp.summary) setSummary(imp.summary);
    if (imp.trailer) setTrailer(imp.trailer);
    if (imp.year) setYear(String(imp.year));
    if (imp.rating) setImdb(imp.rating);
    if (imp.genre) setGenre(imp.genre);
    if (imp.origin) setOrigin(imp.origin);
    if (imp.kindLabel) setType(imp.kindLabel);
    setUploadNote(
      `از TMDB وارد شد: ${imp.label} ✔${imp.replaced.length ? ` (جایگزین شد: ${imp.replaced.join("، ")})` : ""}`
    );
    setErr("");
    setTmdbOpen(false);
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
              setSearchMsg("idle");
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
          setSearchMsg("idle");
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
      <div className="mb-4 flex items-center justify-between gap-3">
        <DialogTitle>{openItem ? "ویرایش عنوان" : "افزودن عنوان جدید"}</DialogTitle>
        <DialogCloseX onClose={close} />
      </div>
      <form onSubmit={submit} noValidate>
        <div className="text-[13px] text-mute">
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
            <Button type="button" variant="secondary" className="shrink-0" onClick={() => setTmdbOpen(true)}>
              <MagnifyingGlass size={14} aria-hidden className="ph" /> TMDB
            </Button>
          </div>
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
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 min-[430px]:grid-cols-2">
          <label className="block text-[13px] text-mute">
            سال <small>(اختیاری)</small>
            <Input inputMode="numeric" maxLength={4} value={year} onChange={(e) => setYear(e.target.value)} placeholder="۲۰۲۴ یا 2024" className="mt-1.5" />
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

        <div className="mt-4 grid grid-cols-1 gap-3 min-[430px]:grid-cols-2">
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
            تاریخ تماشا <small>(اختیاری — میلادی)</small>
            <Input
              dir="ltr"
              type="date"
              value={watchedDate}
              onChange={(e) => setWatchedDate(e.target.value)}
              className="mt-1.5"
            />
          </label>
        </div>

        {/* v6.15 — لینک تریلر: خالی بماند، مودال جزئیات دکمهٔ «یافتن تریلر در یوتیوب» می‌گذارد */}
        <label className="mt-4 block text-[13px] text-mute">
          لینک تریلر <small>(اختیاری — یوتیوب یا هر سایت ویدیو)</small>
          <Input
            dir="ltr"
            type="url"
            value={trailer}
            onChange={(e) => setTrailer(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=…"
            className="mt-1.5"
          />
        </label>

        <div className="mt-4 grid grid-cols-1 gap-3 min-[430px]:grid-cols-2">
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
        </div>

        {/* خلاصهٔ داستان — در مودال جزئیات مثل صفحهٔ فیلم سایت‌های دانلود نشان داده می‌شود */}
        <label className="mt-4 block text-[13px] text-mute">
          خلاصهٔ داستان <small>(اختیاری — اگر خالی بماند، خلاصه از ویکی‌پدیا گرفته می‌شود)</small>
          <Textarea
            dir="auto"
            rows={3}
            maxLength={900}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="مثلاً: مأمور فضایی در دورهٔ چوسان گیر می‌افتد و…"
            className="mt-1.5"
          />
        </label>

        {/* گزینه‌های فیلترها: افزودن سریع از داخل هر منو با «<Plus size={15} aria-hidden className="ph" />» */}
        <p className="mt-2.5 text-[12px] leading-6 text-faint">
          🏷️ گزینهٔ تازه را از داخل خود منو با «<Plus size={15} aria-hidden className="ph" />» بساز — بلافاصله ساخته و انتخاب می‌شود.
        </p>

        {/* ---------- نظر صوتی یا متنی ---------- */}
        <div className="mt-4">
          <div className="text-[13px] text-mute">
            نظر صوتی یا متنی <small>(اختیاری)</small>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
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

          {/* راهنمای مرورگرهایی که تشخیص گفتار ندارند (مثل فایرفاکس) */}
          {!srSupported && (
            <p className="mt-2 rounded-xl border border-warn/27 bg-warn/6 px-3.5 py-2.5 text-[12px] leading-6 text-warn">
              مرورگر فعلی (مثل فایرفاکس) تبدیل گفتار به متن را پشتیبانی نمی‌کند؛ ضبط کار می‌کند و ویس ثبت
              می‌شود، ولی «متن خودکار» نخواهی داشت. برای تبدیل خودکار ویس به متن، کروم یا ادج را امتحان کن.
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
              <VoicePlayer src={voice} voiceText={voiceText} />
            </div>
          )}

          <label className="mt-3 block text-[12.5px] text-mute">
            متن نظر <small>(اختیاری — حاصل تبدیل ویس هم همین‌جا می‌نشیند)</small>
            <Textarea
              dir="auto"
              rows={2}
              maxLength={600}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="مثلاً: جذاب بود ولی کند پیش رفت"
              className="mt-1.5"
            />
          </label>
        </div>

        {/* ---------- پوستر ---------- */}
        <div className="mt-4">
          <div className="text-[13px] text-mute">
            پوستر <small>(اختیاری)</small>
          </div>
          <div className="mt-1.5 flex items-start gap-3">
            <div
              className="relative w-24 shrink-0 min-[480px]:w-28"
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
                  {searching ? "در حال جستجو…" : <><MagnifyingGlass size={14} aria-hidden className="ph" /> جستجوی پوستر</>}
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
                با نام فیلم از ویکی‌پدیا جستجو می‌شود؛ اگر پوسترِ پیدا شده دلخواهت نبود، تصویر را کپی کن و همین‌جا <b dir="ltr">Ctrl+V</b> بزن، فایل را آپلود کن یا روی کادر پوستر بکش و رها کن.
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

          {/* نتایج جستجو */}
          {searching && (
            <p className="mt-2.5 text-[12px] text-mute" role="status">
              در حال جستجوی پوستر…
            </p>
          )}
          {!searching && liveCands.length > 0 && (
            <div className="mt-2.5">
              <div className="mb-1.5 text-[12px] text-mute">
                پوسترهای پیدا شده — یکی را انتخاب کن:
              </div>
              {/* v6.13 — چیدمان شبکه‌ای پاسخ‌گو به‌جای ردیف افقی: همهٔ پوسترها دیده می‌شوند */}
              <div className="grid grid-cols-2 gap-2.5 min-[480px]:grid-cols-3 min-[760px]:grid-cols-4">
                {liveCands.map((c) => (
                  <button
                    key={c.url}
                    type="button"
                    title={c.label}
                    aria-label={`انتخاب پوستر ${c.label}`}
                    onClick={() => {
                      setPoster(c.url);
                      setUploadNote("");
                      setSearchMsg("idle");
                    }}
                    className={`anim-in aspect-2/3 w-full overflow-hidden rounded-lg border-2 transition ${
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
                        // خطای موقت (مثل ۴۲۹ ویکی‌مدیا) → یک بار دیگر تلاش کن، بعد حذف
                        const img = e.currentTarget;
                        if (!img.dataset.retried) {
                          img.dataset.retried = "1";
                          setTimeout(() => {
                            img.src = img.src.includes("?")
                              ? img.src + "&r=1"
                              : img.src + "?r=1";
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
              برای «{lastQuery}» پوستری پیدا نشد. خودت یک تصویر مناسب از فیلم پیدا کن
              (مثلاً از جستجوی گوگل)، کپی کن و <b dir="ltr">Ctrl+V</b> بزن — یا با «آپلود تصویر» اضافه‌ش کن.
            </div>
          )}
          {!searching && liveCands.length === 0 && searchMsg === "error" && (
            <div className="mt-2.5 rounded-xl border border-dashed border-danger/40 bg-danger/8 px-3.5 py-3 text-[12.5px] leading-6 text-danger-soft">
              جستجوی پوستر ممکن نشد (اتصال اینترنت را بررسی کن). می‌توانی دوباره امتحان کنی،
              یا تصویر را خودت پیدا کنی و با «آپلود تصویر» اضافه‌ش کنی.
            </div>
          )}
        </div>

        {err && <p className="mt-3 text-[13px] text-danger">{err}</p>}

        <div className="mt-6 grid grid-cols-2 gap-2.5 min-[480px]:flex min-[480px]:justify-end">
          <Button type="button" variant="outline" onClick={close}>
            انصراف
          </Button>
          <Button type="submit">ذخیره</Button>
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
