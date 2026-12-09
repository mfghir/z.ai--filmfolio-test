"use client";

import { useEffect, useRef, useState } from "react";
import type { Item, Label, Store, StateKey } from "@/lib/types";
import { STATES } from "@/lib/constants";
import { allOrigins, allTypes } from "@/lib/storage";

export type FormResult = Omit<Item, "id">;

type PosterCand = { url: string; label: string };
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

/* فراخوانی API ویکی‌پدیا (CORS با origin=*) */
async function wikiApi(params: Record<string, string>): Promise<PosterCand[]> {
  const u = new URL("https://en.wikipedia.org/w/api.php");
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
async function wikiPageFiles(title: string): Promise<PosterCand[]> {
  const u = new URL("https://en.wikipedia.org/w/api.php");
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
  // فایل‌هایی که در نامشان Poster است اولویت دارند
  files.sort((a, b) =>
    Number(/poster|پوستر/i.test(b.label)) - Number(/poster|پوستر/i.test(a.label))
  );
  return files.slice(0, 4).map((f) => ({ url: f.url, label: f.label }));
}

type WikiSearchResp = { query?: { search?: { title?: string }[] } };

/* فقط عنوان مقاله‌های حاصل از جستجو (حتی بدون تصویر) */
async function wikiSearchTitles(q: string): Promise<string[]> {
  const u = new URL("https://en.wikipedia.org/w/api.php");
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

export default function AddDialog({
  openItem, // null → افزودن جدید
  store,
  onAddOrigin,
  onAddType,
  onClose,
  onSubmit,
}: {
  openItem: Item | null;
  store: Store;
  onAddOrigin: (fa: string) => string; // کلید جدید را برمی‌گرداند
  onAddType: (fa: string) => string;
  onClose: () => void;
  onSubmit: (data: FormResult, isNew: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [t, setT] = useState("");
  const [origin, setOrigin] = useState("ko");
  const [type, setType] = useState("Series");
  const [year, setYear] = useState("");
  const [state, setState] = useState<StateKey | "">("");
  const [newOrigin, setNewOrigin] = useState("");
  const [originNewOpen, setOriginNewOpen] = useState(false);
  const [newType, setNewType] = useState("");
  const [typeNewOpen, setTypeNewOpen] = useState(false);
  const [err, setErr] = useState("");

  /* پوستر */
  const [poster, setPoster] = useState<string | null>(null);
  const [cands, setCands] = useState<PosterCand[]>([]);
  const [deadCands, setDeadCands] = useState<Record<string, true>>({});
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState<SearchMsg>("idle");
  const [lastQuery, setLastQuery] = useState("");
  const [uploadNote, setUploadNote] = useState("");

  /* نظر صوتی یا متنی */
  const [note, setNote] = useState("");
  const [voice, setVoice] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [choiceOpen, setChoiceOpen] = useState(false);
  const [pendingVoice, setPendingVoice] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const srRef = useRef<SpeechRec | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const finalTextRef = useRef("");

  const liveCands = cands.filter((c) => !deadCands[c.url]);

  /* توقف ضبط و آزادسازی میکروفون — در هر شرایطی فراخوانی می‌شود */
  const stopEverything = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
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
    const d = ref.current;
    if (!d) return;
    if (openItem) {
      setT(openItem.t);
      setOrigin(openItem.origin);
      setType(openItem.type);
      setYear(openItem.year ? String(openItem.year) : "");
      setState(openItem.state);
      setNote(openItem.note ?? "");
      setVoice(openItem.voice ?? null);
    } else {
      setT("");
      setOrigin("ko");
      setType("Series");
      setYear("");
      setState("");
      setNote("");
      setVoice(null);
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
    stopEverything();
    setNewOrigin("");
    setOriginNewOpen(false);
    setNewType("");
    setTypeNewOpen(false);
    setErr("");
    if (!d.open) d.showModal();
  }, [openItem]);

  const close = () => {
    stopEverything();
    ref.current?.close();
    onClose();
  };

  /* ---------- ضبط نظر صوتی ---------- */
  const fmtTime = (s: number) =>
    `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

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
          setPendingVoice(String(fr.result));
          setChoiceOpen(true); // ← سوال: ویس ثبت بشه یا متن؟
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
      // تبدیل هم‌زمان گفتار به متن (کروم/ادج با اینترنت)
      const w = window as unknown as {
        SpeechRecognition?: SpeechRecCtor;
        webkitSpeechRecognition?: SpeechRecCtor;
      };
      const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
      if (Ctor) {
        try {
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
          sr.onerror = () => {
            /* بدون متن ادامه می‌دهیم — ویس همچنان ضبط می‌شود */
          };
          srRef.current = sr;
          sr.start();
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
    setPendingVoice(null);
    setChoiceOpen(false);
  };

  const chooseText = () => {
    const txt = transcript.trim();
    if (!txt) return;
    setNote((n) => (n.trim() ? `${n.trim()}\n${txt}` : txt));
    setVoice(null);
    setPendingVoice(null);
    setChoiceOpen(false);
  };

  const discardRec = () => {
    setPendingVoice(null);
    setChoiceOpen(false);
    setTranscript("");
  };

  const addOriginInline = () => {
    const fa = newOrigin.trim();
    if (!fa) return;
    setOrigin(onAddOrigin(fa));
    setNewOrigin("");
    setOriginNewOpen(false);
  };

  const addTypeInline = () => {
    const fa = newType.trim();
    if (!fa) return;
    setType(onAddType(fa));
    setNewType("");
    setTypeNewOpen(false);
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
    const push = (list: PosterCand[]) => {
      for (const c of list)
        if (c.url && !seen.has(c.url)) {
          seen.add(c.url);
          out.push(c);
        }
    };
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
    const r1 = await safe(wikiApi({ titles: title, redirects: "1" }));
    if (r1) push(r1);
    // فایل‌های داخل مقالهٔ هم‌عنوان (پوسترهای fair-use سریال‌ها)
    const r2 = await safe(wikiPageFiles(title));
    if (r2) push(r2);
    // فایل‌های مقاله‌های حاصل از جستجو — تا عناوین مبهم
    // (مثل Goblin ← Guardian: The Lonely and Great God) هم پوشش داده شوند
    let hits = await safe(wikiSearchTitles(y ? `${title} ${y}` : title));
    if (!hits) hits = await safe(wikiSearchTitles(y ? `${title} ${y}` : title));
    const r3 = await safe(
      wikiApi({
        generator: "search",
        gsrsearch: y ? `${title} ${y}` : title,
        gsrlimit: "6",
      })
    );
    if (r3) push(r3);
    if (hits)
      for (const hit of hits) {
        if (Date.now() > deadline || out.length >= 8) break;
        if (hit.toLowerCase() === title.toLowerCase()) continue;
        const r = await safe(wikiPageFiles(hit));
        if (r) push(r);
      }
    const r4 = await safe(
      wikiApi({ generator: "search", gsrsearch: `${title} film`, gsrlimit: "6" })
    );
    if (r4) push(r4);
    // فایل‌هایی با نام Poster بالاتر نشان داده می‌شوند
    out.sort(
      (a, b) =>
        Number(/poster/i.test(b.label)) - Number(/poster/i.test(a.label))
    );
    setCands(out.slice(0, 8));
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

  /* ---------- آپلود دستی ---------- */
  const handleFile = (file: File | undefined | null) => {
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
        // کوچک‌سازی تا مرز ۴۸۰px تا localStorage را پر نکند
        const MAX = 480;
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
        setPoster(cv.toDataURL("image/jpeg", 0.85));
        setUploadNote("تصویر آپلود شد ✔");
        setSearchMsg("idle");
        setErr("");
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
      },
      !openItem
    );
    close();
  };

  const origins: Label[] = allOrigins(store);
  const types: Label[] = allTypes(store);
  const inputCls =
    "mt-1.5 block w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-accent";

  return (
    <dialog
      ref={ref}
      onClick={(e) => {
        // کلیک روی پس‌زمینه (backdrop) → بستن
        if (e.target === ref.current) close();
      }}
      onClose={() => {
        stopEverything();
        onClose();
      }}
      className="fixed inset-0 m-auto h-fit max-h-[88dvh] w-[min(94vw,640px)] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-panel p-5 text-ink min-[480px]:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{openItem ? "ویرایش عنوان" : "افزودن عنوان جدید"}</h2>
        <button
          type="button"
          onClick={close}
          aria-label="بستن"
          className="grid size-8 shrink-0 place-items-center rounded-lg border border-line text-mute hover:border-[#39415a] hover:text-ink"
        >
          ✕
        </button>
      </div>
      <form onSubmit={submit} noValidate>
        <label className="block text-[13px] text-mute">
          نام فیلم یا سریال
          <input
            dir="auto"
            maxLength={140}
            value={t}
            onChange={(e) => setT(e.target.value)}
            onBlur={onTitleBlur}
            placeholder="مثلاً: Lovely Runner"
            className={inputCls}
          />
        </label>

        <div className="mt-4 grid grid-cols-1 gap-3 min-[430px]:grid-cols-2">
          <label className="block text-[13px] text-mute">
            دستهٔ اصلی
            <div className="mt-1.5 flex gap-1.5">
              <select value={origin} onChange={(e) => setOrigin(e.target.value)} className="w-full flex-1 rounded-xl border border-line bg-card px-3 py-2.5 text-[14px] text-ink outline-none focus:border-accent">
                {origins.map((o) => (
                  <option key={o.key} value={o.key}>{o.fa}</option>
                ))}
              </select>
            </div>
            {originNewOpen ? (
              <div className="mt-1.5 flex gap-1.5">
                <input autoFocus value={newOrigin} onChange={(e) => setNewOrigin(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOriginInline(); } }} placeholder="مثلاً: تایلندی" maxLength={24} className="w-full flex-1 rounded-xl border border-line bg-card px-3 py-2 text-[13px] outline-none focus:border-accent" />
                <button type="button" onClick={addOriginInline} className="rounded-xl bg-accent px-3 py-2 text-[13px] font-bold text-accent-ink">ثبت</button>
              </div>
            ) : (
              <button type="button" onClick={() => setOriginNewOpen(true)} className="mt-1.5 text-[12px] text-accent hover:underline">
                ＋ دستهٔ جدید
              </button>
            )}
          </label>

          <label className="block text-[13px] text-mute">
            نوع (فرمت)
            <div className="mt-1.5 flex gap-1.5">
              <select value={type} onChange={(e) => setType(e.target.value)} className="w-full flex-1 rounded-xl border border-line bg-card px-3 py-2.5 text-[14px] text-ink outline-none focus:border-accent">
                {types.map((o) => (
                  <option key={o.key} value={o.key}>{o.fa}</option>
                ))}
              </select>
            </div>
            {typeNewOpen ? (
              <div className="mt-1.5 flex gap-1.5">
                <input autoFocus value={newType} onChange={(e) => setNewType(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTypeInline(); } }} placeholder="مثلاً: ریالیتی‌شو" maxLength={24} className="w-full flex-1 rounded-xl border border-line bg-card px-3 py-2 text-[13px] outline-none focus:border-accent" />
                <button type="button" onClick={addTypeInline} className="rounded-xl bg-accent px-3 py-2 text-[13px] font-bold text-accent-ink">ثبت</button>
              </div>
            ) : (
              <button type="button" onClick={() => setTypeNewOpen(true)} className="mt-1.5 text-[12px] text-accent hover:underline">
                ＋ نوع جدید
              </button>
            )}
          </label>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 min-[430px]:grid-cols-2">
          <label className="block text-[13px] text-mute">
            سال <small>(اختیاری)</small>
            <input inputMode="numeric" maxLength={4} value={year} onChange={(e) => setYear(e.target.value)} placeholder="۲۰۲۴ یا 2024" className={inputCls} />
          </label>
          <label className="block text-[13px] text-mute">
            نظر شخصی
            <select value={state} onChange={(e) => setState(e.target.value as StateKey | "")} className={inputCls}>
              <option value="">— هنوز نظر ندادم —</option>
              {STATES.map((s) => (
                <option key={s.key} value={s.key}>{s.key} · {s.fa}</option>
              ))}
            </select>
          </label>
        </div>

        {/* ---------- نظر صوتی یا متنی ---------- */}
        <div className="mt-4">
          <div className="text-[13px] text-mute">
            نظر صوتی یا متنی <small>(اختیاری)</small>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {!recording && !choiceOpen && (
              <button
                type="button"
                onClick={startRec}
                className="rounded-xl border border-line bg-card px-3.5 py-2 text-[13px] hover:border-accent"
              >
                🎙 ضبط نظر
              </button>
            )}
            {recording && (
              <>
                <span className="flex items-center gap-2 rounded-xl border border-[#f8717155] bg-[#f8717114] px-3.5 py-2 text-[13px] text-[#f8a1a1]">
                  <span className="size-2.5 animate-pulse rounded-full bg-[#f87171]" />
                  در حال ضبط… {fmtTime(recSec)}
                </span>
                <button
                  type="button"
                  onClick={stopRec}
                  className="rounded-xl border border-line bg-card px-3.5 py-2 text-[13px] hover:border-accent"
                >
                  ⏹ توقف
                </button>
              </>
            )}
            {voice && !recording && !choiceOpen && (
              <span className="flex items-center gap-2 rounded-xl border border-[#34d39955] bg-[#34d39914] px-3 py-1.5 text-[12.5px] text-[#34d399]">
                🎙 نظر صوتی آمادهٔ ثبت
                <button
                  type="button"
                  onClick={() => setVoice(null)}
                  aria-label="حذف نظر صوتی"
                  title="حذف نظر صوتی"
                  className="text-faint hover:text-[#f87171]"
                >
                  ✕
                </button>
              </span>
            )}
          </div>

          {/* سوال بعد از ضبط: ویس یا متن؟ */}
          {choiceOpen && (
            <div className="mt-2.5 rounded-xl border border-[#f2b53b55] bg-[#f2b53b0f] px-3.5 py-3.5">
              <div className="text-[13.5px] font-bold text-accent">
                نظر ضبط شد — چطور ثبت بشه؟
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2 min-[430px]:grid-cols-2">
                <button
                  type="button"
                  onClick={chooseVoice}
                  className="rounded-xl bg-accent px-3.5 py-2.5 text-[13px] font-bold text-accent-ink"
                >
                  🎙 به‌صورت ویس ثبت بشه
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
                  📝 تبدیل به متن و ثبت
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
                  className="text-[12px] text-faint hover:text-[#f87171]"
                >
                  🗑 حذف ضبط
                </button>
                {!transcript.trim() && (
                  <span className="text-[11.5px] leading-5 text-[#f6c27c]">
                    تبدیل به متن اینجا ممکن نشد (مثلاً مرورگر پشتیبانی نمی‌کند یا اجازه ندادی)؛
                    می‌توانی ویس را ثبت کنی یا متن را خودت بنویسی.
                  </span>
                )}
              </div>
            </div>
          )}

          {voice && (
            <div className="mt-2.5 rounded-xl border border-line bg-card px-3.5 py-3">
              <div className="mb-2 text-[12px] text-mute">پیش‌نمایش نظر صوتی:</div>
              {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
              <audio controls preload="metadata" src={voice} className="h-10 w-full" />
            </div>
          )}

          <label className="mt-3 block text-[12.5px] text-mute">
            متن نظر <small>(اختیاری — حاصل تبدیل ویس هم همین‌جا می‌نشیند)</small>
            <textarea
              dir="auto"
              rows={2}
              maxLength={600}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="مثلاً: جذاب بود ولی کند پیش رفت"
              className={`${inputCls} resize-y leading-7`}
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
                    src={poster}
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
                    className="absolute -top-2 -left-2 grid size-6 place-items-center rounded-full border border-line bg-panel text-[11px] leading-none hover:text-[#f87171]"
                  >
                    ✕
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
                  <span className="text-xl">🖼️</span>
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
                  {searching ? "در حال جستجو…" : "🔍 جستجوی پوستر"}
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
                با نام فیلم از ویکی‌پدیا جستجو می‌شود؛ اگر پوسترِ پیدا شده دلخواهت نبود، تصویر خودت را آپلود کن (یا روی کادر پوستر بکش و رها کن).
              </p>
              {uploadNote && <p className="mt-1 text-[12px] text-[#34d399]">{uploadNote}</p>}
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
              <div className="thin-scroll flex gap-2.5 overflow-x-auto pb-1.5">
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
                    className={`w-24 shrink-0 overflow-hidden rounded-lg border-2 transition min-[480px]:w-28 ${
                      poster === c.url ? "border-accent" : "border-transparent hover:border-[#39415a]"
                    }`}
                  >
                    <img
                      src={c.url}
                      alt={c.label || "پوستر"}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="aspect-2/3 w-full object-cover"
                      onError={() => setDeadCands((f) => ({ ...f, [c.url]: true }))}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
          {!searching && cands.length > 0 && liveCands.length === 0 && (
            <div className="mt-2.5 rounded-xl border border-dashed border-[#f6a12c66] bg-[#f6a12c14] px-3.5 py-3 text-[12.5px] leading-6 text-[#f6c27c]">
              نتایجی پیدا شد ولی تصاویرشان بارگذاری نشد (محدودیت موقت سرور تصاویر ویکی‌مدیا).
              چند لحظه بعد دوباره «جستجوی پوستر» را بزن، یا تصویر را خودت آپلود کن.
            </div>
          )}
          {!searching && liveCands.length === 0 && searchMsg === "notfound" && (
            <div className="mt-2.5 rounded-xl border border-dashed border-[#f6a12c66] bg-[#f6a12c14] px-3.5 py-3 text-[12.5px] leading-6 text-[#f6c27c]">
              برای «{lastQuery}» پوستری پیدا نشد. خودت یک تصویر مناسب از فیلم پیدا کن
              (مثلاً از جستجوی گوگل) و با دکمهٔ «آپلود تصویر» اضافه‌ش کن — یا فایل را روی کادر پوستر بکش و رها کن.
            </div>
          )}
          {!searching && liveCands.length === 0 && searchMsg === "error" && (
            <div className="mt-2.5 rounded-xl border border-dashed border-[#f8717166] bg-[#f8717114] px-3.5 py-3 text-[12.5px] leading-6 text-[#f8a1a1]">
              جستجوی پوستر ممکن نشد (اتصال اینترنت را بررسی کن). می‌توانی دوباره امتحان کنی،
              یا تصویر را خودت پیدا کنی و با «آپلود تصویر» اضافه‌ش کنی.
            </div>
          )}
        </div>

        {err && <p className="mt-3 text-[13px] text-[#f87171]">{err}</p>}

        <div className="mt-6 grid grid-cols-2 gap-2.5 min-[480px]:flex min-[480px]:justify-end">
          <button type="button" onClick={close} className="rounded-xl border border-line px-4 py-2.5 text-[14px] hover:border-[#39415a]">
            انصراف
          </button>
          <button type="submit" className="rounded-xl bg-accent px-5 py-2.5 text-[14px] font-bold text-accent-ink">
            ذخیره
          </button>
        </div>
      </form>
    </dialog>
  );
}
